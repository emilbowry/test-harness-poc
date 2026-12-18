module Editor
module L = FStar.List.Tot
module C = LocalCatalogue

(* Evidence and catalogue selections, including the root history, are input
   values. Storage order and presentation order are independent. *)
type evidence = { id:string; note:string; photos:list int }
type record_entry = {
  root:bool; value:evidence; author:string; minute:nat;
  submitted_delta:option int; witnessed:bool; verdict:option string
}
type form = {
  context:C.context; chosen:list string; severity:string; create:bool; count:pos;
  members:list string; actor:string; position:int;
  entries:list record_entry; edits:option (list int)
}
type field = { options:list string; selected:string }
type view = {
  catalogue:list field;
  show_severity:bool; change_severity:bool; severities:list string; fixed_severity:string;
  show_quantity:bool; change_quantity:bool; quantity:int; read_only:bool;
  editable:list evidence; raw_submissions:list evidence; submitted:list evidence;
  allowance:int; remaining:int; add_photo:bool; draft:list int
}

let creating (q:form) = q.create
let items (q:form) = if q.create then [] else L.filter (fun r -> not r.root) q.entries
let private_row (r:record_entry) = not r.witnessed && r.submitted_delta = None
let private_items (q:form) = L.filter private_row (items q)
let prior (q:form) = L.filter (fun r -> not (private_row r)) (items q)
let private_draft (q:form) = private_items q <> [] && prior q = []
let severity_enabled (q:form) = C.enabled q.context
let openings (q:form) = L.filter (fun r -> r.root && r.witnessed && r.submitted_delta <> None) q.entries
let available (q:form) =
  let stage = L.fold_left (fun n r -> match r.submitted_delta with None -> n | Some d -> n+d) 0 (openings q) in
  openings q <> [] && stage = q.position && Policy.active {pin=q.context.policy;position=q.position}
let revise (q:form) = available q && (creating q || private_draft q)
let selected (opts:list C.choice) (key:string) =
  match L.find (fun c -> c.C.key = key) opts with Some c -> C.title c | None -> ""
let levels (q:form) =
  if not (revise q) then [] else
  let options = C.options q.context in
  let roots = L.map (fun b -> b.C.parent) options in
  let choices = L.map C.title roots in
  match q.chosen with
  | [] -> [{options=choices;selected=""}]
  | branch::rest ->
    let first = {options=choices;selected=selected roots branch} in
    match L.find (fun b -> b.C.parent.key = branch) options with
    | None -> [first]
    | Some b ->
      let label = match rest with [] -> "" | child::_ -> selected b.children child in
      [first;{options=L.map C.title b.children;selected=label}]

let rec insert (r:record_entry) (rs:list record_entry) : Tot (list record_entry) (decreases rs) =
  match rs with [] -> [r] | h::t ->
    if r.minute >= h.minute then r::rs else h::insert r t
let newest (rs:list record_entry) = L.fold_right insert rs []
let values (rs:list record_entry) = L.map (fun r -> r.value) rs
let review (q:form) = values (newest (prior q))
let changes (q:form) = match q.edits with None -> [] | Some photos -> photos
let charged (q:form) =
  let start = L.fold_left (fun n r -> if r.minute > n then r.minute else n) 0 (openings q) in
  let retained = L.filter (fun r -> r.author = q.actor && r.minute >= start &&
     (q.edits = None || not (private_row r))) (items q) in
  L.length (changes q) + L.fold_left (fun n r -> n + L.length r.value.photos) 0 retained

let allowed (q:form) (o:view) =
  o.catalogue = levels q &&
  o.show_severity = severity_enabled q &&
  o.change_severity = (revise q && severity_enabled q) &&
  o.severities = (if severity_enabled q then ["low";"medium";"high"] else []) &&
  o.fixed_severity = (if severity_enabled q then q.severity else "") &&
  o.show_quantity = severity_enabled q &&
  o.change_quantity = (creating q && revise q && severity_enabled q) &&
  o.quantity = (if private_draft q then q.count else 1) &&
  o.read_only = not (available q) &&
  o.editable = (if available q then values (private_items q) else []) &&
  o.raw_submissions = values (if available q then prior q else items q) &&
  o.submitted = review q &&
  o.allowance = q.context.cap && o.remaining + charged q = o.allowance &&
  o.add_photo = (o.remaining > 0 && available q) &&
  o.draft = changes q

let present (q:form) : o:view{allowed q o} =
  let visible = severity_enabled q in
  let editable = visible && revise q in
  let remaining = q.context.cap - charged q in
  {catalogue=levels q;show_severity=visible;change_severity=editable;
   severities=(if visible then ["low";"medium";"high"] else []);
   fixed_severity=(if visible then q.severity else "");
   show_quantity=visible;change_quantity=(editable && q.create);
   quantity=(if private_draft q then q.count else 1);
   read_only=not (available q);
   editable=(if available q then values (private_items q) else []);
   raw_submissions=values (if available q then prior q else items q);
   submitted=review q; allowance=q.context.cap;remaining=remaining;
   add_photo=(available q && remaining > 0);draft=changes q}
let unique (q:form) (v w:view)
  : Lemma (requires (allowed q v /\ allowed q w)) (ensures (v == w)) = ()
