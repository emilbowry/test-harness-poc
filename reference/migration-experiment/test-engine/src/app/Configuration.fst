module Configuration
open FStarC.Effect
open FStar.List.Tot
open FStarC.Json
open Model
open Text
open OperatingSystem
open Runtime
module L = FStar.List.Tot
module M = FStarC.List
module P = FStarC.Filepath

type node = { folder:string; rid:string; parent:string; description:string; special:list nat }
type loaded = { metadata:node; spec:json; item:requirement }
type catalog = { base:string; config:json; nodes:list loaded; tree:forest }

let number_part (s:string) =
  match decimal s with | None -> false | Some n -> n > 0 && show n = s

let id_of (parent name:string) : ML string =
  let id = drop 12 name in
  let required = if parent = "" then "" else parent ^ "." in
  demand (starts required id && number_part (drop (FStar.String.length required) id))
    ("Incorrect requirement nesting: " ^ name);
  id

let prose (folder id:string) : ML string =
  let raw = read (path folder "REQUIREMENT.md") in
  let _,after = expect ("No requirements block for " ^ id) (split_once "<requirements>" raw) in
  let line,_ = expect ("Unclosed requirements block for " ^ id) (split_once "</requirements>" after) in
  let lead = "- " ^ id ^ ". " in
  let line = trim line in
  demand (starts lead line && not (has "\n- " line)) ("Expected one EARS requirement for " ^ id);
  trim (drop (FStar.String.length lead) line)

let special_ids (folder:string) : ML (list nat) =
  let dir = path folder "specialisations" in
  if P.is_directory dir then (
    L.sortWith (fun (x y:nat) -> x - y)
      (M.map (fun n ->
        demand (starts "SPECIALISATION-" n && ends ".md" n && nonempty (trim n)) ("Invalid specialisation " ^ n);
        let t = drop 15 n in let k = FStar.String.length t in
        let i = natural (take (if k >= 3 then k - 3 else 0) t) in
        let body = read (path dir n) in
        demand (nonempty body && n = "SPECIALISATION-" ^ show i ^ ".md") ("Invalid specialisation " ^ n);
        i) (L.filter (fun n -> not (starts "." n)) (names dir)))
  ) else []

let rec discover (dir parent:string) : ML (list node) =
  let ids = M.map (id_of parent) (L.filter (starts "requirement-") (names dir)) in
  let suffix = if parent = "" then 0 else FStar.String.length parent + 1 in
  let order = fun (s:string) -> or_else 0 (decimal (drop suffix s)) in
  M.concatMap (fun id ->
    let folder = path dir ("requirement-" ^ id) in
    let text = prose folder id in
    let specials = special_ids folder in
    {folder;rid=id;parent;description=text;special=specials} :: discover folder id)
    (L.sortWith (fun a b -> order a - order b) ids)

let route (j:json) : ML binding =
  { applies={target=label j "target";implementation=label j "scope"}; test=index j "test" }

let test_path (node:node) (test:json) : ML string =
  let runner = label test "runner" in
  demand (nonempty runner && not (has "/" runner)) "Invalid test extension";
  path node.folder ("tests/test-" ^ show (index test "number") ^ "." ^ runner)

let load_node (root:json) (pair:node & json) : ML loaded =
  let n,j = pair in
  demand (label j "id" = n.rid) ("Mismatched Pkl id " ^ n.rid);
  let tests = array j "tests" in
  let links = M.map route (array j "bindings") in
  M.iter (fun (b:binding) -> let _ = field (field root "targets") b.applies.target in ()) links;
  let ids = M.map (fun t ->
    let _ = field (field root "runners") (label t "runner") in index t "number") tests in
  let r = {id=n.rid;prose=n.description;specialisations=n.special;
           tests=L.sortWith (fun (x y:nat) -> x-y) ids;bindings=links} in
  demand (TreeCheck.valid_item r) ("Invalid tests or scope bindings for " ^ n.rid);
  let dir = path n.folder "tests" in
  if P.is_directory dir then (
    let files = M.map (test_path n) tests in
    M.iter (fun entry ->
      if starts "test-" entry then demand (contains (path dir entry) files) ("Undeclared test in " ^ dir ^ ": " ^ entry))
      (names dir)
  );
  {metadata=n;spec=j;item=r}

let rec as_tree (all:list loaded) (siblings:list loaded) : ML forest =
  match siblings with
  | [] -> Empty
  | h::t ->
    let children = L.filter (fun x -> x.metadata.parent = h.metadata.rid) all in
    Branch h.item (as_tree all children) (as_tree all t)

let load (base:string) : ML catalog =
  let root = P.normalize_file_path base in
  let ns = discover (path root "requirements") "" in
  // Pkl groups an output file by sorted module URI, even for explicit input paths.
  let sorted = L.sortWith (fun a b -> FStar.String.compare a.folder b.folder) ns in
  let configs = "CONFIG.pkl" :: L.map (fun n -> path n.folder "CONFIG.pkl") sorted in
  match evaluate root configs with
  | [] -> failwith "Empty configuration"
  | config::rest ->
    let loaded = M.map (load_node config) (M.zip sorted rest) in
    let nodes = M.map (fun (n:node) ->
      expect "Missing configuration" (L.find (fun x -> x.metadata.rid = n.rid) loaded)) ns in
    let tree = as_tree nodes (L.filter (fun x -> x.metadata.parent = "") nodes) in
    demand (TreeCheck.valid tree && size (TreeCheck.ids tree) = size nodes) "Invalid requirement tree";
    {base=root;config;nodes;tree}

let rec one (#a:Type0) (f:a -> ML bool) (xs:list a) : ML a =
  match xs with [] -> failwith "Invalid binding lookup"
  | h::t -> if f h then h else one f t

type job = { file:string; command:list string; production:json; adapter:string }
let prepare (c:catalog) (s:selection) : ML job =
  let req = one (fun x -> x.metadata.rid = s.identity.requirement_id) c.nodes in
  let test = one (fun j -> index j "number" = s.test_id) (array req.spec "tests") in
  let binding = one (fun j -> (route j).applies = s.identity.at_scope) (array req.spec "bindings") in
  let command = M.map str (items (field (field c.config "runners") (label test "runner"))) in
  demand (command <> []) "Empty runner command";
  let file = test_path req.metadata test in
  let production = or_else JsonNull (get "production" (fields binding)) in
  if not (regular file) then {file;command;production;adapter=""} else (
    demand (production <> JsonNull) ("Missing production binding for " ^ s.identity.requirement_id);
    let adapter = label production "adapter" in
    demand (safe_relative adapter) ("Unsafe adapter " ^ adapter);
    let ops = fields (field production "operations") in
    demand (ops <> []) "A declared binding must identify production operations";
    M.iter (fun (key,op) ->
      let src = label op "source" in
      let symbol = label op "export" in
      demand (nonempty key && safe_relative src && nonempty symbol) ("Invalid production operation " ^ key)) ops;
    {file;command;production;adapter})
