module Access
module P = Policy
module H = Phase
module L = FStar.List.Tot

(* A root may have several live observations. A single finding can have
   several private, pending and witnessed contributions at the same time.
   Local sign-off affects delivery and visibility, never decision authority. *)
type opening = | Missing | Provisional | Archived | Live : delta:int -> opening
type age = | Earlier | AtOpening | Later
type item = | Draft | Submitted | Witnessed : age -> delta:int -> item
type context = {
  role:P.query; member:bool; root:opening; prior_roots:list int;
  held:list item; markers:list (string * string)
}
type decision = | NoneOffered | Complete | PassFail | FailPass
type observation = { create_edit:bool; controls:decision }

let grants (q:P.query) : P.capability =
  if P.active q then (P.current q).grants else {commit=false; propagate=false}
let rec identities (#a:Type0) (name:string) (values:list a) : Tot (list (string * a)) =
  match values with
  | [] -> []
  | h::t -> (name ^ string_of_int (L.length t),h)::identities name t
let phase_total (node:string) (weights:list int) =
  H.phase (L.map (fun (id,d) -> {H.node=node;datum=id;change=H.Amount d}) (identities node weights))
let saving (s:context) =
  P.active s.role && (match s.root with
    | Live d -> phase_total "root" (d::s.prior_roots) = s.role.position
    | _ -> false)
let propagates (s:context) = (grants s.role).propagate

let no_saving (s:context) (o:observation) = saving s || not o.create_edit
let no_propagation (s:context) (o:observation) =
  not (saving s) || propagates s || not o.create_edit
let allow_create (s:context) (o:observation) =
  not (saving s && propagates s) || o.create_edit

let witnessed (s:context) = L.concatMap (function Witnessed t d -> [(t,d)] | _ -> []) s.held
let selected_phase (s:context) = phase_total "item" (L.map snd (witnessed s))
let has_status (s:context) =
  s.held <> [] && (L.mem Draft s.held || L.mem Submitted s.held ||
    L.existsb (fun (t,_) -> t = Later) (witnessed s) ||
    not (saving s) || selected_phase s >= s.role.position)
let inherited (s:context) =
  witnessed s <> [] && L.for_all (fun (t,_) -> t = Earlier) (witnessed s) &&
  selected_phase s = s.role.position
let verdict (s:context) = saving s && s.member && inherited s && propagates s
let completion (s:context) =
  saving s && s.member && not (verdict s) && (grants s.role).commit

let canonical (o:observation) =
  if o.controls = FailPass then {o with controls=PassFail} else o

let no_status (s:context) (o:observation) = has_status s || o.controls = NoneOffered
let pass_fail (s:context) (o:observation) =
  not (has_status s && verdict s) || (canonical o).controls = PassFail
let complete (s:context) (o:observation) =
  not (has_status s && completion s) || o.controls = Complete
let no_action (s:context) (o:observation) =
  not (has_status s) || verdict s || completion s || o.controls = NoneOffered

let disabled = {create_edit=false; controls=NoneOffered}
let witness (s:context) : observation =
  if not (saving s) then disabled else
  let c = grants s.role in
  let action =
    if not s.member || not (has_status s) then NoneOffered
    else if c.propagate && inherited s then PassFail
    else if c.commit then Complete else NoneOffered in
  {create_edit=c.propagate; controls=action}

let permitted (s:context) (o:observation) =
  no_saving s o && no_propagation s o && allow_create s o &&
  no_status s o && pass_fail s o && complete s o && no_action s o
