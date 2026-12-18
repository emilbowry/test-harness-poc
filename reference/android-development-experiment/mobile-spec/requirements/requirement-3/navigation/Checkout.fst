module Checkout
open Conformance
open FStar.List.Tot
module L = FStar.List.Tot

(* A small independent catalogue with two final alternatives. Checkout uses
   the actual wizard target, including its retained acquisition and request. *)
type booking = {path:list Browse.choice;vehicles:list Browse.choice;vehicle:Browse.choice;
                view:Browse.choice;policy:Policy.pinned}
let key (k label:string) : Browse.choice = {Browse.key=k;label}
let grant (k:string) (p:bool) : Policy.stage = {key=k;grants={commit=true;propagate=p}}
let first = key "vehicle-a" "Left"
let second = key "vehicle-b" "Right"
let configured : booking = {
  path=[key "group" "Depot";key "unit" "Set A"];vehicles=[first;second];vehicle=first;
  view=key "routine" "Routine";policy={identity="publication-A";stages=[grant "opening" true;grant "service" false]}}
let another = {configured with vehicle=second;
  policy={identity="publication-B";stages=[grant "Intake" true;grant "Service" false;grant "Approval" true;grant "Release" true]}}
let role_shape = record_of [("key",text.shape);("commit",boolean.shape);("propagate",boolean.shape)] []
let role_wire (s:Policy.stage) = JObj [("key",JStr s.key);("commit",JBool s.grants.commit);("propagate",JBool s.grants.propagate)]
let catalogue : codec booking = {
  shape=record_of [("path",array_of Browse.item.shape);("vehicles",array_of Browse.item.shape);
    ("vehicle",Browse.item.shape);("view",Browse.item.shape);("roles",array_of role_shape);("publication",text.shape)] [];
  encode=(fun (b:booking) -> JObj [("path",arr Browse.item.encode b.path);("vehicles",arr Browse.item.encode b.vehicles);
    ("vehicle",Browse.item.encode b.vehicle);("view",Browse.item.encode b.view);("roles",arr role_wire b.policy.stages);
    ("publication",JStr b.policy.identity)])
}

type action = | Appear | Online | Offline | Retry
type request = {offer:booking;online:bool;events:list action}
type state = {connected:bool;attempts:nat;opened:bool}
let attempt (s:state) = {s with attempts=s.attempts+1;opened=s.connected}
let move (s:state) (a:action) = match a with
  | Online -> {s with connected=true} | Offline -> {s with connected=false}
  | Appear -> if s.attempts = 0 then attempt s else s
  | Retry -> if s.attempts > 0 && not s.opened then attempt s else s
let final (r:request) = L.fold_left move {connected=r.online;attempts=0;opened=false} r.events
let visible (r:request) = (final r).opened
let explanation (r:request) =
  if not (visible r) && (final r).attempts > 0 then "Connect to initialise this inspection, then retry." else ""
let retained (r:request) = if visible r then [r.offer.vehicle.key] else []
type outcome = {navigator:string;ready:bool;issue:string;results:nat;
  local:list string;requests:list string;sign_off:list bool;decisions:list string}
let valid (r:request) (o:outcome) =
  o.navigator = r.offer.vehicle.key && o.ready = visible r && o.issue = explanation r &&
  o.results = (final r).attempts && o.local = retained r && o.requests = retained r &&
  o.sign_off = (if visible r then [false;true] else []) && o.decisions = []
let answer (r:request) : o:outcome{valid r o} =
  {navigator=r.offer.vehicle.key;ready=visible r;issue=explanation r;results=(final r).attempts;
   local=retained r;requests=retained r;sign_off=(if visible r then [false;true] else []);decisions=[]}
let unique (r:request) (x y:outcome) : Lemma (requires valid r x /\ valid r y) (ensures x == y) = ()
let command (a:action) = match a with
  | Appear -> "appear" | Online -> "online" | Offline -> "offline" | Retry -> "retry"
let input : codec request = {
  shape=record_of [("offer",catalogue.shape);("online",boolean.shape);("events",array_of text.shape)] [];
  encode=(fun r -> JObj [("offer",catalogue.encode r.offer);("online",JBool r.online);("events",arr (fun a -> JStr (command a)) r.events)])
}
let output : codec outcome = {
  shape=record_of [("navigator",text.shape);("ready",boolean.shape);("issue",text.shape);("results",integer.shape);
    ("local",array_of text.shape);("requests",array_of text.shape);("signOff",array_of boolean.shape);("decisions",array_of text.shape)] [];
  encode=(fun o -> JObj [("navigator",JStr o.navigator);("ready",JBool o.ready);("issue",JStr o.issue);("results",JInt o.results);
    ("local",arr JStr o.local);("requests",arr JStr o.requests);("signOff",arr JBool o.sign_off);("decisions",arr JStr o.decisions)])
}
let first_open = {offer=configured;online=false;events=[Appear]}
let revisit = {first_open with events=[Appear;Online;Appear]}
let retry = {revisit with events=[Appear;Online;Retry]}
let cases = [
  ("offline",first_open);("offline-again",{first_open with events=[Appear;Retry]});
  ("reconnected-revisit",revisit);("explicit-retry",retry);
  ("connected",{first_open with offer=another;online=true});
  ("return-after-success",{first_open with online=true;events=[Appear;Offline;Appear]})]
let spec : specification request outcome = {
  title="initialCheckout";extent="Fresh wizard target, offline admission block, reappearance and explicit retry on a private SQLCipher volume. No remote session.";input=input;output=output;
  valid=valid;answer=answer;unique=unique;
  controls=[
    ("reconnect alone cannot open",(answer revisit).local=[] && (answer revisit).results=1);
    ("retry keeps the same address",(answer retry).local=[first.key] && (answer retry).requests=[first.key] && (answer retry).results=2)];
  fixtures=cases
}
let retried (r:request) = L.mem Retry r.events
let revisited (r:request) = L.length (L.filter (fun a -> a=Appear) r.events) > 1
let laws : list (clause request outcome) = [
  {requirement=Ears.r_3_11_3;enabled=(fun r -> not (retried r || revisited r));
   holds=(fun r o -> o.results = (final r).attempts);violate=(fun _ o -> {o with results=o.results+1})};
  {requirement=Ears.r_3_11_4;enabled=(fun r -> not (visible r));
   holds=(fun r o -> o.issue = explanation r && o.navigator = r.offer.vehicle.key && not o.ready);
   violate=(fun _ o -> {o with issue=""})};
  {requirement=Ears.r_3_11_5;enabled=retried;
   holds=(fun r o -> o.results = (final r).attempts);violate=(fun _ o -> {o with results=0})};
  {requirement=Ears.r_3_11_6;enabled=(fun r -> revisited r && not (retried r));
   holds=(fun r o -> o.results = (final r).attempts);violate=(fun _ o -> {o with results=o.results+1})};
  {requirement=Ears.r_3_12_3;enabled=(fun r -> not (visible r));
   holds=(fun _ o -> o.local=[] && o.requests=[] && o.sign_off=[] && o.decisions=[]);
   violate=(fun r o -> {o with local=[r.offer.vehicle.key]})};
  {requirement=Ears.r_3_12_4;enabled=visible;
   holds=(fun r o -> o.local=retained r && o.requests=retained r && o.navigator=r.offer.vehicle.key && o.ready && o.issue="");
   violate=(fun _ o -> {o with requests=[]})};
  {requirement=Ears.r_3_12_5;enabled=visible;
   holds=(fun _ o -> o.sign_off=[false;true] && o.decisions=[]);violate=(fun _ o -> {o with decisions=["pass"]})}
]
module T = FStar.Tactics
let complete (r:request) (o:outcome) : Lemma (requires clauses_hold laws r o) (ensures valid r o) =
  expand_tests laws r o;
  assert (each_test laws r o ==> valid r o) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test]]; T.smt ())
let consistent (r:request) : Lemma (ensures clauses_hold laws r (answer r)) =
  expand_tests laws r (answer r);
  assert (each_test laws r (answer r)) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test;`%answer]]; T.smt ())
let projection = distinguish spec laws complete consistent
