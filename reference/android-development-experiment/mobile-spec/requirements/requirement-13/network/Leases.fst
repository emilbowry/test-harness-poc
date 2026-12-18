module Leases
open Conformance
open FStar.List.Tot
module T = FStar.Tactics
module L = FStar.List.Tot

(* Stream access is exercised under a supplied monotonic clock. Renewal
   and scheduled disclosure are separate authority decisions. *)
type access = {
  subject:string;project:string;connect:bool;renew_at:option nat;renew:bool;
  tick_at:nat;authorised:bool;renew_access:bool
}
type access_observation = {opened:list int;checks:list int;denied:list string;emissions:list int}
let auth_until0 (q:access) : nat = 60000 + (match q.renew_at with Some t -> if q.renew then t else 0 | None -> 0)
let due (q:access) = q.connect && q.tick_at >= auth_until0 q
let revoked (q:access) = due q && not q.authorised
let auth_until1 (q:access) : nat = if due q && q.authorised then q.tick_at + 60000 else auth_until0 q
let due_second (q:access) = q.connect && q.renew_access && q.tick_at + 1 >= auth_until1 q
let checks_on_tick (q:access) : list int =
  (if due q then [q.tick_at] else []) @ (if due_second q then [q.tick_at + 1] else [])
let emissions_on_tick (q:access) : list int =
  if revoked q && q.renew_access then [q.tick_at + 1]
  else if q.connect && not (revoked q) then [q.tick_at]
  else []
let setup (q:access) : list int = match q.renew_at with None -> [0] | Some t -> [0;t]
let rejected (q:access) : list string =
  (if q.connect then [] else ["connect"]) @
  (if Some? q.renew_at && not q.renew then ["renew"] else []) @
  (if revoked q then ["tick"] else [])
let access_valid (q:access) (o:access_observation) =
  o.opened = setup q && o.denied = rejected q && o.checks = checks_on_tick q &&
  o.emissions = emissions_on_tick q
let access_witness (q:access) : o:access_observation{access_valid q o} =
  {opened=setup q;denied=rejected q;checks=checks_on_tick q;emissions=emissions_on_tick q}
let access_unique (q:access) (a b:access_observation) :
  Lemma (requires (access_valid q a /\ access_valid q b)) (ensures (a == b)) = ()
let who = {subject="alice";project="north";connect=true;renew_at=None;renew=true;tick_at=60000;authorised=true;renew_access=false}
let access_laws : list (clause access access_observation) = [
  {requirement=Ears.r_13_6_1;enabled=(fun _ -> true);
   holds=(fun q o -> o.opened = setup q && o.denied = rejected q &&
     (if q.connect then true else o.checks = [] && o.emissions = []));
   violate=(fun _ o -> {o with opened=[]})};
  {requirement=Ears.r_13_6_4;enabled=(fun q -> q.connect);
   holds=(fun q o -> o.checks = checks_on_tick q && (if revoked q then true else o.emissions = emissions_on_tick q));
   violate=(fun q o -> {o with checks=q.tick_at::q.tick_at::o.checks})};
  {requirement=Ears.r_13_6_5;enabled=revoked;holds=(fun q o -> o.emissions = emissions_on_tick q);
   violate=(fun q o -> {o with emissions=q.tick_at::o.emissions})}
]
let access_spec : specification access access_observation = {
  title="leaseAccess";extent="Connect, renew and the authority deadline before scheduled delivery.";
  input={shape=record_of [("subject",text.shape);("project",text.shape);("connect",boolean.shape);
    ("renewAt",one_of [integer.shape;JStr "null"]);("renew",boolean.shape);
    ("tickAt",integer.shape);("authorised",boolean.shape);("renewAccess",boolean.shape)] [];
    encode=(fun q -> JObj [("subject",JStr q.subject);("project",JStr q.project);("connect",JBool q.connect);
      ("renewAt",(match q.renew_at with None -> JNull | Some n -> JInt n));("renew",JBool q.renew);
      ("tickAt",JInt q.tick_at);("authorised",JBool q.authorised);("renewAccess",JBool q.renew_access)])};
  output={shape=record_of [("opened",array_of integer.shape);("checks",array_of integer.shape);
    ("denied",array_of text.shape);("emissions",array_of integer.shape)] [];
    encode=(fun o -> JObj [("opened",arr JInt o.opened);("checks",arr JInt o.checks);
      ("denied",arr JStr o.denied);("emissions",arr JInt o.emissions)])};
  valid=access_valid;answer=access_witness;unique=access_unique;
  controls=[
    ("validity ends at equality",due who && not (due {who with tick_at=59999}));
    ("second tick after pre-expiry tick triggers reauthorisation at boundary",
      (let o = access_witness {who with tick_at=59999;renew_access=true} in
       o.checks = [60000] && o.emissions = [59999]))];
  fixtures=[("refuse-connect",{who with connect=false});
    ("refuse-renew",{who with renew_at=Some 100;renew=false;tick_at=200});
    ("failed-renew-does-not-extend",{who with renew_at=Some 20000;renew=false;authorised=false});
    ("tick-before-expiry",{who with tick_at=59999;authorised=false});
    ("tick-before-then-at-expiry",{who with tick_at=59999;renew_access=true});
    ("tick-at-expiry",who);("revoke-at-expiry",{who with authorised=false});
    ("resumes-after-authority-restored",{who with authorised=false;renew_access=true});
    ("renew-extends-access",{who with renew_at=Some 20000;tick_at=79999;authorised=false});
    ("revoke-after-renew",{who with renew_at=Some 20000;tick_at=80000;authorised=false})]
}
let access_complete (q:access) (o:access_observation) :
  Lemma (requires (clauses_hold access_laws q o)) (ensures (access_valid q o)) =
  assert (clauses_hold access_laws q o ==> access_valid q o) by
    (T.norm [iota;zeta;delta_only [`%access_laws;`%access_valid;`%due;`%revoked;`%due_second;`%checks_on_tick;`%emissions_on_tick;`%clauses_hold;`%enabled_test;`%clause_tests;`%L.for_all;`%L.map]];T.smt ())
let access_consistent (q:access) :
  Lemma (ensures (clauses_hold access_laws q (access_witness q))) =
  expand_tests access_laws q (access_witness q)

type address = {user:string;tenant:string}
type cohort = {first:address;second:address}
type responses = {left:list string;right:list string}
let channel : codec address = {
  shape=record_of [("subject",text.shape);("project",text.shape)] [];
  encode=(fun a -> JObj [("subject",JStr a.user);("project",JStr a.tenant)])
}
let isolated (q:cohort) (o:responses) =
  o.left = (if q.first = q.second then [] else ["one"]) &&
  o.right = (if q.first = q.second then ["one";"two"] else ["two"])
let routes (q:cohort) : o:responses{isolated q o} =
  if q.first = q.second then {left=[];right=["one";"two"]} else {left=["one"];right=["two"]}
let channel_laws : list (clause cohort responses) = [
  {requirement=Ears.r_13_6_2;enabled=(fun _ -> true);holds=isolated;
   violate=(fun _ o -> {o with left="two"::o.left})}
]
let alice = {user="alice";tenant="north"}
let channels : specification cohort responses = {
  title="leaseIsolation";extent="Same lease identifier and independently addressed contribution notifications.";
  input={shape=record_of [("first",channel.shape);("second",channel.shape)] [];
    encode=(fun q -> JObj [("first",channel.encode q.first);("second",channel.encode q.second)])};
  output={shape=record_of [("left",array_of text.shape);("right",array_of text.shape)] [];
    encode=(fun o -> JObj [("left",arr JStr o.left);("right",arr JStr o.right)])};
  valid=isolated;answer=routes;unique=(fun _ _ _ -> ());
  controls=[("replacement disconnects the older emitter",(routes {first=alice;second=alice}).left = [])];
  fixtures=[("other-subject",{first=alice;second={alice with user="bob"}});
    ("other-project",{first=alice;second={alice with tenant="south"}});
    ("replace-connection",{first=alice;second=alice})]
}

type closure = {workflow:string;configuration:string;completed_at:string}
type resume = {elapsed:nat;first_close:closure;subsequent:option closure}
type deliveries = {initial:list (list closure);resumed:list (list closure)}
let closure_codec : codec closure = {
  shape=record_of [("workflowId",text.shape);("configurationId",text.shape);("completedAt",text.shape)] [];
  encode=(fun c -> JObj [("workflowId",JStr c.workflow);("configurationId",JStr c.configuration);
                       ("completedAt",JStr c.completed_at)])
}
let past = {workflow="visit";configuration="earlier";completed_at="2026-03-01T00:01:00.000Z"}
let later = {past with configuration="later";completed_at="2026-03-01T00:04:00.000Z"}
let expired (q:resume) = q.elapsed >= 600000
let on_resume (q:resume) : list (list closure) =
  if expired q then [[]] else
  match q.subsequent with
  | Some c -> [[c]]
  | None -> if q.elapsed < 60000 then [] else [[q.first_close]]
let resumed_valid (q:resume) (o:deliveries) =
  o.initial = [[q.first_close]] && o.resumed = on_resume q
let resumed_witness (q:resume) : o:deliveries{resumed_valid q o} =
  {initial=[[q.first_close]];resumed=on_resume q}
let bad_resumption (_:resume) (o:deliveries) = {o with resumed=[]::o.resumed}
let resume_laws : list (clause resume deliveries) = [
  {requirement=Ears.r_13_6_3;enabled=expired;holds=(fun _ o -> o.resumed=[[]]);violate=bad_resumption};
  {requirement=Ears.r_13_6_12;enabled=(fun q -> not (expired q));holds=(fun q o -> o.resumed=on_resume q);violate=bad_resumption};
  {requirement=Ears.r_13_6_13;enabled=(fun _ -> true);holds=(fun q o -> o.initial=[[q.first_close]]);
   violate=(fun _ o -> {o with initial=[[]]})}
]
let reconnect : specification resume deliveries = {
  title="leaseResume";extent="Retention of prior offers and local closure interests across disconnected expiry checks.";
  input={shape=record_of [("elapsed",integer.shape);("first",closure_codec.shape);("subsequent",one_of [closure_codec.shape;JStr "null"])] [];
    encode=(fun q -> JObj [("elapsed",JInt q.elapsed);("first",closure_codec.encode q.first_close);
      ("subsequent",(match q.subsequent with None -> JNull | Some c -> closure_codec.encode c))])};
  output={shape=record_of [("initial",array_of (array_of closure_codec.shape));("resumed",array_of (array_of closure_codec.shape))] [];
    encode=(fun o -> JObj [("initial",arr (arr closure_codec.encode) o.initial);("resumed",arr (arr closure_codec.encode) o.resumed)])};
  valid=resumed_valid;answer=resumed_witness;unique=(fun _ _ _ -> ());
  controls=[("interest expires at exactly 600 seconds",expired {elapsed=600000;first_close=past;subsequent=None})];
  fixtures=[("retain-offer",{elapsed=1;first_close=past;subsequent=None});
    ("retry-older-offer",{elapsed=65000;first_close=past;subsequent=None});
    ("still-interested",{elapsed=599999;first_close=past;subsequent=Some later});
    ("expired-at-boundary",{elapsed=600000;first_close=past;subsequent=Some later});
    ("expired-after-boundary",{elapsed=600001;first_close=past;subsequent=Some later})]
}
let resume_complete (q:resume) (o:deliveries) :
  Lemma (requires (clauses_hold resume_laws q o)) (ensures (resumed_valid q o)) =
  assert (clauses_hold resume_laws q o ==> resumed_valid q o) by
    (T.norm [iota;zeta;delta_only [`%resume_laws;`%resumed_valid;`%on_resume;`%clauses_hold;`%enabled_test;`%clause_tests;`%L.for_all;`%L.map]];T.smt ())
let resume_consistent (q:resume) :
  Lemma (ensures (clauses_hold resume_laws q (resumed_witness q))) =
  expand_tests resume_laws q (resumed_witness q)
let channel_consistent (q:cohort) :
  Lemma (ensures (clauses_hold channel_laws q (routes q))) =
  expand_tests channel_laws q (routes q)
let operations = [
  distinguish access_spec access_laws access_complete access_consistent;
  distinguish channels channel_laws (fun _ _ -> ()) channel_consistent;
  distinguish reconnect resume_laws resume_complete resume_consistent
]

