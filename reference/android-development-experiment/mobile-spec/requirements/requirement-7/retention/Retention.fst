module Retention
open FStar.List.Tot

(* P supplies both finding paths, D the single witnessed contribution,
   H its two placements. A different vehicle's local copy may be removed
   between frames two and three. All histories restart at that boundary. *)
type frame = | Paths | Datum | Holdings
type order = | PDH | PHD | DPH | DHP | HPD | HDP
type removal = | Keep | Older | Terminal
type cycle = | Current | Historical
type history = { delivery:order; action:removal; visit:cycle }
type placement = | Left | Right
type request = | MissingDatum | MissingHoldings | MissingNode : placement -> request
type picture = | Panel
type evidence = {
  placement_at:placement;
  when_closed:bool;
  same_identity:bool;
  read_only:bool;
  note:string;
  created_at:string;
  created_by:string;
  witness:string;
  delta:option int;
  photos:list picture
}
type result = {
  trace:list (list request);
  separate:bool;
  archived:int;
  active:bool;
  retained:bool;
  joining:bool;
  original:bool;
  isolated:bool;
  copies:list evidence;
  outstanding:list request;
  uploads:list bool;
  stable:bool
}

let initial = function
  | PDH -> (Paths,Datum)
  | PHD -> (Paths,Holdings)
  | DPH -> (Datum,Paths)
  | DHP -> (Datum,Holdings)
  | HPD -> (Holdings,Paths)
  | HDP -> (Holdings,Datum)

(* Requests can name only known identities. A holding names both its
   absent contribution and its absent finding. A standalone datum can
   identify its missing placements, without knowing either node yet. *)
let needed (first:frame) (second:option frame) : list request =
  let known f = (first = f || second = Some f) in
  if known Holdings then
    (if known Datum then [] else [MissingDatum]) @
    (if known Paths then [] else [MissingNode Left; MissingNode Right])
  else if known Datum then [MissingHoldings] else []

let partial_law (x:history) (r:result) =
  let a,b = initial x.delivery in
  r.separate && r.trace = [needed a None; needed a (Some b)]

let local_law (x:history) (r:result) =
  r.original && not r.joining && r.active = r.retained &&
  (match x.action with
  | Keep -> r.archived = 1 && r.active
  | Older -> r.archived = 0 && r.active
  | Terminal -> r.archived = 0 && not r.retained)

(* The peer's contribution is assigned to the supplied visit, with exactly
   one copy and its photograph at each placement. The unrelated submission
   must still be the one offered for delivery. Replaying just the last
   frame must preserve this result, including outstanding work. *)
let panel (c:cycle) (p:placement) : evidence =
  {placement_at=p; when_closed=c = Historical; same_identity=true; read_only=true;
   note="Panel edge"; created_by="peer"; witness="peer@example.invalid";
   created_at=(if c = Historical then "2026-11-18T07:06:00.000Z" else "2026-11-18T08:06:00.000Z");
   delta=(if c = Historical then None else Some 1); photos=[Panel]}

let complete_law (x:history) (r:result) =
  r.copies = [panel x.visit Left;panel x.visit Right] &&
  r.isolated && r.outstanding = [] && r.uploads = [true] && r.stable

let valid (x:history) (r:result) =
  partial_law x r && local_law x r && complete_law x r

let repairs (o:order) =
  let nodes = [MissingNode Left;MissingNode Right] in
  if o = PDH then [[];[MissingHoldings]]
  else if o = PHD then [[];[MissingDatum]]
  else if o = DPH then [[MissingHoldings];[MissingHoldings]]
  else if o = DHP then [[MissingHoldings];nodes]
  else if o = HPD then [MissingDatum::nodes;[MissingDatum]]
  else [MissingDatum::nodes;nodes]

let outcome (x:history) : result =
  {trace=repairs x.delivery; separate=true;
   archived=(if x.action = Keep then 1 else 0); active=x.action <> Terminal;
   retained=x.action <> Terminal; joining=false; original=true; isolated=true;
   copies=[panel x.visit Left; panel x.visit Right];
   outstanding=[]; uploads=[true]; stable=true}

let answer (x:history) : r:result{valid x r} =
  match x.delivery with PDH | PHD | DPH | DHP | HPD | HDP -> outcome x

let unique (x:history) (r s:result)
  : Lemma (requires (valid x r /\ valid x s)) (ensures (r == s)) =
  match x.action with Keep | Older | Terminal -> ()
