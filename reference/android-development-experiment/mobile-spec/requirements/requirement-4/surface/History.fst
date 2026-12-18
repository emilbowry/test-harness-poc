module History
module L = FStar.List.Tot
module C = LocalCatalogue

(* Every entry is an independent contribution. The stored sequence may be
   reversed without changing the order of the worker's displayed history. *)
type contribution = {
  identity:string; author:string; minute:nat; note:string; images:list int;
  delta:option int; witness:option string; hours:option nat
}
type visit = {context:C.context; actor:string; entries:list contribution}
let private_row (r:contribution) = r.witness = None && r.delta = None
let saved (q:visit) = L.existsb private_row q.entries
let pending (r:contribution) = r.witness = None && r.delta <> None
let due (q:visit) = L.existsb pending q.entries
let entries (q:visit) = L.filter (fun r -> not (private_row r)) q.entries
let rec insert (r:contribution) (rs:list contribution) : Tot (list contribution) (decreases rs) =
  match rs with
  | [] -> [r]
  | h::t -> if r.minute >= h.minute then r::rs else h::insert r t
let newest (rs:list contribution) = L.fold_right insert rs []
let latest (q:visit) = match newest q.entries with [] -> "" | h::_ -> h.note
let status_of (q:visit) = if saved q then "Saved" else if due q then "Pending Sync" else "Completed"
let visible (q:visit) = newest (entries q)
let label (q:visit) = (Policy.present {pin=q.context.policy;position=0}).label
let drafts (q:visit) = L.filter private_row q.entries
let identities (rs:list contribution) = L.map (fun r -> r.identity) rs
let images (rs:list contribution) = L.concatMap (fun r -> r.images) rs
let spent (q:visit) = L.length (images (L.filter (fun r -> r.author = q.actor) q.entries))

type display = {
  status:string;
  preview:string;
  draft:list int;
  editable:list string;
  submitted:list string;
  remaining:int;
  cap:int;
  add_photo:bool;
  targets:list string;
  reports:list string;
  minutes:list nat;
  phases:list string;
  authors:list (option string);
  notes:list string;
  photos:list (list int);
  views:list string;
  lineages:list (list string);
  locations:list string;
  severities:list (list string);
}
let depicts (q:visit) (o:display) =
  o.status = (status_of q) &&
  o.preview = (latest q) &&
  o.draft = (images (drafts q)) &&
  o.editable = (identities (drafts q)) &&
  o.submitted = (identities (entries q)) &&
  o.remaining = (q.context.cap - spent q) &&
  o.cap = (q.context.cap) &&
  o.add_photo = (spent q < q.context.cap) &&
  o.targets = (identities (visible q)) &&
  o.reports = (identities (visible q)) &&
  o.minutes = (L.map (fun r -> r.minute) (visible q)) &&
  o.phases = (L.map (fun _ -> label q) (visible q)) &&
  o.authors = (L.map (fun r -> r.witness) (visible q)) &&
  o.notes = (L.map (fun r -> r.note) (visible q)) &&
  o.photos = (L.map (fun r -> r.images) (visible q)) &&
  o.views = (L.map (fun _ -> q.context.selected) (visible q)) &&
  o.lineages = (L.map (fun _ -> ["Door";"Crack"]) (visible q)) &&
  o.locations = (L.map (fun _ -> "Grid 1") (visible q)) &&
  o.severities = (L.map (fun _ -> if C.enabled q.context then ["Low"] else []) (visible q))
let show (q:visit) : o:display{depicts q o} = {
  status=status_of q;
  preview=latest q;
  draft=images (drafts q);
  editable=identities (drafts q);
  submitted=identities (entries q);
  remaining=q.context.cap - spent q;
  cap=q.context.cap;
  add_photo=spent q < q.context.cap;
  targets=identities (visible q);
  reports=identities (visible q);
  minutes=L.map (fun r -> r.minute) (visible q);
  phases=L.map (fun _ -> label q) (visible q);
  authors=L.map (fun r -> r.witness) (visible q);
  notes=L.map (fun r -> r.note) (visible q);
  photos=L.map (fun r -> r.images) (visible q);
  views=L.map (fun _ -> q.context.selected) (visible q);
  lineages=L.map (fun _ -> ["Door";"Crack"]) (visible q);
  locations=L.map (fun _ -> "Grid 1") (visible q);
  severities=L.map (fun _ -> if C.enabled q.context then ["Low"] else []) (visible q);
}
let unique (q:visit) (a b:display)
    : Lemma (requires (depicts q a /\ depicts q b)) (ensures (a == b)) = ()
let order_independent (a b:contribution) (q:visit)
  : Lemma (requires (a.minute <> b.minute))
    (ensures (visible {q with entries=[a;b]} == visible {q with entries=[b;a]})) =
  if private_row a then () else if private_row b then () else
    assert_norm (newest [a;b] == (if a.minute >= b.minute then [a;b] else [b;a]))
