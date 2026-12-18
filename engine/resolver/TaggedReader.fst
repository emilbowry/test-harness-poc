module TaggedReader
open FStarC.Effect
open FStar.List.Tot
open Text
open Runtime
open Host
open Ears
open Vocabulary
open Tagged
open Generate
module M = FStarC.List
module L = FStar.List.Tot
module S = FStar.String

let draft = "../forge/docs/analysis/requirements-grammar-and-algebra/"
let trial_path = draft ^ "experiment/requirements.md"
let short_path = draft ^ "submission.md"

let guard_of form arg : ML (modifier string string string string) =
  match form with
  | "When" -> When arg | "While" -> While arg | "If" -> If arg | "Where" -> Where arg
  | "Basic" -> Basic | _ -> failwith "Unknown form"

let resolve_with (defs:list (string & definition)) (source:string) : ML (list sentence) =
  let nodes = L.map (fun n -> n.key,n) (parse_document source) in
  let row (earlier:list (string & sentence)) (id,n) =
    demand (lookup id defs=None) ("Competing declaration " ^ id);
    let ctx = match L.rev n.ancestors with | [] -> [] | h::_ -> (find h earlier).site.arguments in
    let owner = match L.rev n.refs with | _::o::_ -> o | _ -> failwith "Missing subject" in
    let role_names = (if n.form="Basic" then [] else [find n.form roles]) @ ["object";"action"] in
    let slot (args,links,phrases) k role =
      let d = find k defs in
      let at = id ^ " / " ^ k ^ ": " in
      demand (d.role=role) (at ^ "expected " ^ role);
      demand (d.owners=[] || mem owner d.owners) (at ^ "cannot act on " ^ owner);
      M.iter (fun a -> demand (Some? (lookup a args)) (at ^ "missing binding " ^ a)) d.needs;
      let args = M.fold_left (fun acc a ->
        demand (lookup a acc=None) (at ^ "ambiguous binding " ^ a);
        (a,id)::acc) args d.binds in
      let links = M.fold_left (fun acc (target,law) ->
        let provider = find target nodes in
        let found = if (find law defs).role="action" then last provider.refs
          else if provider.form="Basic" then "" else first provider.refs in
        demand (found=law) (at ^ "expected " ^ target ^ " to export " ^ law);
        (k,target)::acc) links d.uses in
      args,links,d.phrase::phrases in
    let args,links,phrases = M.fold_left2 slot (ctx,[],[]) n.refs role_names in
    let prefix = if n.form="Basic" then "The" else n.form ^ " " ^ last phrases ^ ", the" in
    let expected = match phrases with
      | v::obj::_ -> prefix ^ " " ^ obj ^ " shall " ^ v ^ "."
      | _ -> failwith "Missing predicate" in
    demand (n.sentence=expected) (id ^ " wording requires review. Expected " ^ expected);
    let site = {uid=id;parents=n.ancestors;guard=guard_of n.form (first n.refs);owner;
      arguments=L.sortWith (fun (a,_) (b,_) -> S.compare a b) args; links=L.rev links} in
    let act = last n.refs in
    (id,{site;verb=act;bound=(find act defs).bound})::earlier in
  let rows = M.fold_left row [] nodes in
  let rec visit (path:list string) (done_:list string) (id:string) : ML (list string) =
    demand (not (mem id path)) ("Cyclic definition " ^ id);
    if mem id done_ then done_ else
    let item = find id rows in
    let descend seen (variable,target) =
      let other = find target rows in
      let provider = other.site in
      if other.verb="alphabet" then
        demand (provider.parents=[] && provider.guard=Basic) "Draft domain must be unconditional"
      else if other.verb="strip" then (
        demand (provider.guard=Basic && provider.owner="form") "Expected the spelling of an edit";
        match lookup "edit" provider.arguments with
        | Some edit ->
          if variable="gate" then
            demand (lookup "edit" item.site.arguments=Some edit) "Unrelated edit"
          else ()
        | None ->
          if variable="gate" then failwith "Missing edit binding for gate" else ())
      else ();
      visit (id::path) seen target in
    id::M.fold_left descend done_ item.site.links in
  let _ = M.fold_left (visit []) [] (L.map fst rows) in
  L.map snd (L.sortWith (fun (a,_) (b,_) -> S.compare a b) rows)

let resolve (trial:bool) (source:string) : ML (list sentence) =
  resolve_with (names trial) source

let data name (rows:list sentence) =
  let pairs xs = literal (L.map (fun (k,v) -> "(" ^ quoted k ^ "," ^ quoted v ^ ")") xs) in
  let write_row (r:sentence) =
    let c = r.site in
    let g = match c.guard with
      | Basic -> "Basic" | When k -> "When " ^ quoted k | While k -> "While " ^ quoted k
      | If k -> "If " ^ quoted k | Where k -> "Where " ^ quoted k in
    let b = match r.bound with | None -> "None" | Some k -> "Some " ^ show k in
    "{site={uid=" ^ quoted c.uid ^ ";parents=" ^ strings c.parents ^ ";guard=" ^ g ^
    ";owner=" ^ quoted c.owner ^ ";arguments=" ^ pairs c.arguments ^ ";links=" ^ pairs c.links ^
    "};verb=" ^ quoted r.verb ^ ";bound=" ^ b ^ "}" in
  "module " ^ name ^ "\nopen Generate\nopen Tagged\nlet clauses : list sentence = [\n" ^
  join ";\n" (L.map write_row rows) ^ "\n]\n"
