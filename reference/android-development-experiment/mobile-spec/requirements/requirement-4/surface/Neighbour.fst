module Neighbour
open Conformance
module L = FStar.List.Tot
module C = LocalCatalogue
module T = FStar.Tactics

(* A local sibling may be closed, open at a particular phase, or unknown
   locally. The latter has no advertised facts or published cache here. *)
type facts = | Unknown | Closed | Open : delta:nat -> facts
type visit = {
  context:C.context; vehicle:string; actor:string; role:int; destination:facts;
  members:list string; signed:bool; online:bool; confirmations:nat
}
type state = {
  selected:string; readonly:bool; awaiting:bool; join:option string;
  before:list string; after:list string; status:string
}
let active (q:visit) =
  q.destination <> Unknown && q.destination <> Closed && not q.signed
let eligible (q:visit) = active q && Policy.active {pin=q.context.policy;position=q.role} &&
  (match q.destination with Open d -> d=q.role | _ -> false)
let member (q:visit) = L.mem q.actor q.members
let interested (q:visit) = eligible q && not (member q)
let submitted (q:visit) = interested q && q.confirmations>0
let join_state (q:visit) =
  if q.destination=Unknown then "pending"
  else if not (eligible q) then "unavailable"
  else if member q then "joined" else "pending"
let correct (q:visit) (o:state) =
  o.selected=q.vehicle && o.readonly=not (eligible q) && o.awaiting=(q.destination=Unknown) &&
  o.join=(if interested q then Some q.vehicle else None) &&
  o.before=[] && o.after=(if submitted q then [q.vehicle] else []) &&
  o.status=join_state q
let select (q:visit) : o:state{correct q o} = {
  selected=q.vehicle;readonly=not (eligible q);awaiting=q.destination=Unknown;
  join=(if interested q then Some q.vehicle else None);before=[];
  after=(if submitted q then [q.vehicle] else []);status=join_state q}
let unique (q:visit) (a b:state)
  : Lemma (requires (correct q a /\ correct q b)) (ensures (a == b)) = ()
let idempotent (q:visit) (a b:pos)
  : Lemma (ensures ((select {q with confirmations=a}).after ==
                     (select {q with confirmations=b}).after)) = ()
let words = vector text
let nullable = one_of [text.shape;JStr "null"]
let datum = record_of [("id",text.shape);("createdAt",text.shape);("createdBy",text.shape);
  ("note",nullable);("photos",array_of words.shape);("witness",text.shape);("delta",integer.shape)] ["delta"]
let root (id time:string) (d:facts) =
  let result = [("id",JStr id);("createdAt",JStr time);("createdBy",JStr "peer");
     ("witness",JStr "peer@example.invalid");("note",JNull);("photos",JArr [])] in
  match d with
  | Unknown -> JNull
  | Closed -> JObj result
  | Open n -> JObj (("delta",JInt n)::result)
let input : codec visit = {
  shape=record_of [("context",C.catalogue.shape);("actor",text.shape);("roleIndex",integer.shape);
    ("vehicleId",text.shape);("isOnline",boolean.shape);("members",words.shape);
    ("signOff",boolean.shape);("confirmations",integer.shape);("origin",datum);
    ("opening",one_of [datum;JStr "null"])] [];
  encode=(fun q -> JObj [
    ("context",C.catalogue.encode q.context);("actor",JStr q.actor);("roleIndex",JInt q.role);
    ("vehicleId",JStr q.vehicle);("isOnline",JBool q.online);("members",words.encode q.members);
    ("signOff",JBool q.signed);("confirmations",JInt q.confirmations);
    ("origin",root "origin" "2026-02-02T00:00:00.000Z" (Open 0));
    ("opening",root "neighbour" "2026-02-01T00:00:00.000Z" q.destination)])
}
let output : codec state = {
  shape=record_of [("selected",text.shape);("readOnly",boolean.shape);("awaiting",boolean.shape);
    ("join",nullable);("before",words.shape);("after",words.shape);("status",text.shape)] [];
  encode=(fun o -> JObj [("selected",JStr o.selected);("readOnly",JBool o.readonly);
    ("awaiting",JBool o.awaiting);("join",(match o.join with Some j -> JStr j | _ -> JNull));
    ("before",words.encode o.before);("after",words.encode o.after);("status",JStr o.status)])
}
let joined : visit = {
  context=C.base;vehicle="vehicle-b";actor="worker";role=0;destination=Open 0;
  members=["worker"];signed=false;online=false;confirmations=0}
let guest = {joined with members=["peer"]}
let unknown = {guest with vehicle="unseen";destination=Unknown}
let spec : specification visit state = {
  title="neighbour";extent="Local neighbouring vehicle selection, sign-off, confirmation, retry and preview without a cache";
  input=input;output=output;valid=correct;answer=select;unique=unique;
  fixtures=[("member",joined);("browse",guest);("confirm",{guest with confirmations=1});
    ("retry",{guest with confirmations=2});("online-local",{guest with online=true;confirmations=3});
    ("signed",{joined with signed=true});("closed",{guest with destination=Closed});
    ("wrong-role",{joined with role=1});("next-role",{guest with role=1;destination=Open 1;confirmations=1});
    ("uncached",unknown);("uncached-later",{unknown with role=1});
    ("alternate-policy",{guest with context={C.base with policy=C.extended};confirmations=2})];
  controls=[
    ("navigation does not request membership",(select guest).after=[]);
    ("two confirmations retain one request",(select {guest with confirmations=2}).after=[guest.vehicle])]
}
let availability (r:rule) (p:visit -> Tot bool) : clause visit state = {
  requirement=r;enabled=p;holds=(fun q o -> o.readonly=not (eligible q));
  violate=(fun _ o -> {o with readonly=not o.readonly})}
let always (_:visit)=true
let laws : list (clause visit state) = [
  {requirement=Ears.r_4_4_2;enabled=always;
    holds=(fun q o -> o.selected=q.vehicle && o.awaiting=(q.destination=Unknown));
    violate=(fun _ o -> {o with awaiting=not o.awaiting})};
  availability Ears.r_4_4_3 (fun q -> not (active q) && q.destination<>Unknown);
  availability Ears.r_4_4_4 (fun q -> active q && not (eligible q));
  availability Ears.r_4_4_5 eligible;
  availability Ears.r_4_4_10 (fun q -> q.destination=Unknown);
  {requirement=Ears.r_4_4_6;enabled=always;
    holds=(fun q o -> o.before=[] && o.join=(if interested q then Some q.vehicle else None));
    violate=(fun q o -> {o with before=[q.vehicle]})};
  {requirement=Ears.r_4_4_17;enabled=always;
    holds=(fun q o -> o.after=(if submitted q then [q.vehicle] else []));
    violate=(fun q o -> {o with after=q.vehicle::o.after})};
  {requirement=Ears.r_4_4_18;enabled=always;holds=(fun q o -> o.status=join_state q);
    violate=(fun _ o -> {o with status="unknown"})}]
let complete (q:visit) (o:state)
  : Lemma (requires (clauses_hold laws q o)) (ensures (correct q o)) =
  expand_tests laws q o;
  assert (each_test laws q o ==> correct q o) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test;`%availability;`%always;
      `%eligible;`%active;`%correct]];T.smt ())
let consistent (q:visit) : Lemma (ensures (clauses_hold laws q (select q))) =
  expand_tests laws q (select q);
  assert (each_test laws q (select q)) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test;`%availability;`%always;
      `%eligible;`%active;`%select]];T.smt ())
let operation = distinguish spec laws complete consistent
