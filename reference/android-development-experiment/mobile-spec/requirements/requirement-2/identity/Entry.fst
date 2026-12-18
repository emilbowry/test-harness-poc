module Entry
open Conformance
open FStar.List.Tot
module L = FStar.List.Tot

type credential = | Absent | Unreadable | Unconfigured | Stored
type workspace = | Available | Offline | Admin | Unsupported
type action = | Wait | Retry | Leave | Activate | Login | SignOut
type history = { credential:credential; workspace:workspace; expired:bool;
                 activations:nat; action:action; departure_error:bool }
let normal = {credential=Stored;workspace=Available;expired=false;activations=0;action=Wait;departure_error=false}
let absent = {normal with credential=Absent}
let offline = {normal with workspace=Offline}
let corrupt = {normal with credential=Unreadable}
let config = {normal with credential=Unconfigured}
let retry_known = {offline with action=Retry}
let leave_unknown = {config with action=Leave}
let cases = [
  ("held",{absent with activations=2});("missing",absent);("corrupt",corrupt);("badConfig",config);
  ("expired",{normal with expired=true});("unavailable",offline);("administrator",{normal with workspace=Admin});
  ("maintainer",{normal with workspace=Unsupported});("retryKnown",retry_known);("retryUnknown",{corrupt with action=Retry});
  ("leaveKnown",{offline with action=Leave});("leaveUnknown",leave_unknown);("leaveFailed",{offline with action=Leave;departure_error=true});
  ("foreground",{normal with action=Activate});("loginInterrupted",{absent with action=Login});
  ("signOut",{normal with action=SignOut});("signOutFailed",{normal with action=SignOut;departure_error=true})]
type route = { launch:string; activations_seen:list string; requested:list string; screens:list string; message:string; departed:string }
let expiry = "Your 48-hour session has expired. Sign in again."
let administrator = "This version of Visaris Inspect requires a worker account. Use the web app for Administrator access."
let recovery (h:history) =
  h.credential = Unreadable || h.credential = Unconfigured || h.action = Login ||
  (h.credential = Stored && (h.workspace = Offline || h.workspace = Unsupported))
let rec progress (n:nat) : Tot (list string) =
  if n = 0 then [] else "progress" :: progress (n-1)
let initial (h:history) =
  if recovery h then "recovery"
  else if h.credential = Absent || h.expired || h.workspace = Admin then "email" else "work"
let screens (h:history) =
  [initial h] @ (match h.action with
    | Retry -> ["work"] | Leave | Activate | SignOut -> ["email"] | Wait | Login -> [])
let leaving (h:history) = h.action = SignOut || (h.action = Leave && h.credential = Stored)
let requests (h:history) =
  (if h.action = Login || (h.credential = Stored && not h.expired) then ["ada-7"] else []) @
  (if h.action = Retry then ["ada-7"] else [])
let valid (h:history) (o:route) =
  o.launch = "progress" && o.activations_seen = progress h.activations && o.requested = requests h &&
  o.screens = screens h &&
  o.message = (if h.expired || h.action = Activate then expiry
               else if h.workspace = Admin then administrator
               else if h.departure_error then "Unable to sign out." else "") &&
  o.departed = (if leaving h then "ada-7" else "")
let answer (h:history) : o:route{valid h o} =
  {launch="progress";activations_seen=progress h.activations;requested=requests h;
   screens=screens h;message=if h.expired || h.action = Activate then expiry
    else if h.workspace = Admin then administrator else if h.departure_error then "Unable to sign out." else "";
   departed=if leaving h then "ada-7" else ""}
let one (h:history) (a b:route) : Lemma (requires (valid h a /\ valid h b)) (ensures (a == b)) = ()
let spec : specification history route = {
  title="access";extent="Restoration, credential and account failures, recovery actions and foreground expiry";
  input={shape=record_of [("credential",text.shape);("workspace",text.shape);("expired",boolean.shape);
       ("activations",integer.shape);("action",text.shape);("departureError",boolean.shape)] [];
    encode=(fun h -> JObj [
       ("credential",JStr (match h.credential with Absent -> "absent" | Unreadable -> "unreadable" | Unconfigured -> "unconfigured" | Stored -> "stored"));
       ("workspace",JStr (match h.workspace with Available -> "available" | Offline -> "offline" | Admin -> "admin" | Unsupported -> "unsupported"));
       ("expired",JBool h.expired);("activations",JInt h.activations);
       ("action",JStr (match h.action with Wait -> "wait" | Retry -> "retry" | Leave -> "leave" | Activate -> "activate" | Login -> "login" | SignOut -> "signOut"));
       ("departureError",JBool h.departure_error)])};
  output={shape=record_of [("launch",text.shape);("activations",array_of text.shape);
      ("requested",array_of text.shape);("screens",array_of text.shape);("message",text.shape);("signedOut",text.shape)] [];
    encode=(fun r -> JObj [("launch",JStr r.launch);("activations",arr JStr r.activations_seen);
       ("requested",arr JStr r.requested);("screens",arr JStr r.screens);("message",JStr r.message);("signedOut",JStr r.departed)])};
  valid=valid;answer=answer;unique=one;
  controls=[
    ("no password after retry",(answer retry_known).screens = ["recovery";"work"]);
    ("expired before access",not (L.mem "work" (answer {normal with expired=true}).screens));
    ("no fabricated account",(answer leave_unknown).departed = "")];
  fixtures=cases
}

(* The initial progress frame, repeated activations, acquisition requests,
   resolved routes, inline explanation and sign-out port are independent. *)
type path = | Ready | Empty | Corrupt | BadConfig | Interrupted | Administrator | Maintainer
          | RetryKnown | RetryUnknown | LeaveUnknown | Exit | Expired | Foreground
let path_of (h:history) =
  match h.action with
  | Retry -> if h.credential = Stored then RetryKnown else RetryUnknown
  | SignOut -> Exit
  | Leave -> if leaving h then Exit else LeaveUnknown
  | Activate -> Foreground
  | Login -> Interrupted
  | Wait ->
    if h.expired then Expired
    else match h.credential with
      | Absent -> Empty | Unreadable -> Corrupt | Unconfigured -> BadConfig
      | Stored -> match h.workspace with
        | Offline -> Interrupted | Admin -> Administrator | Unsupported -> Maintainer | Available -> Ready
let at (p:path) (h:history) = path_of h = p
let notice (h:history) =
  if h.expired || h.action = Activate then expiry else if h.workspace = Admin then administrator
  else if h.departure_error then "Unable to sign out." else ""
let failure (h:history) = h.departure_error && not (at Expired h || at Foreground h)
let leave (h:history) = h.action = Leave && leaving h
let resolved (h:history) (o:route) =
  o.screens = screens h &&
  (at Expired h || o.requested = requests h) &&
  (leave h || o.departed = (if leaving h then "ada-7" else "")) &&
  (at Expired h || at Foreground h || failure h || o.message = notice h)
let route_law (r:rule) (p:path) : clause history route =
  {requirement=r;enabled=at p;holds=resolved;violate=(fun _ o -> {o with screens=["unexpected"]})}
let explanation (r:rule) (condition:history -> Tot bool) : clause history route =
  {requirement=r;enabled=condition;holds=(fun h o -> o.message = notice h);
   violate=(fun _ o -> {o with message="!" ^ o.message})}
let laws : list (clause history route) = [
  {requirement=Ears.r_2_1_1;enabled=(fun _ -> true);
   holds=(fun h o -> o.launch = "progress" && (h.activations <> 0 || o.activations_seen = []) &&
                     (not (at Ready h) || resolved h o));
   violate=(fun _ o -> {o with launch="email"})};
  {requirement=Ears.r_2_1_2;enabled=(fun h -> h.activations > 0);
   holds=(fun h o -> o.activations_seen = progress h.activations);violate=(fun _ o -> {o with activations_seen=[]})};
  route_law Ears.r_2_1_3 Empty;route_law Ears.r_2_1_8 Corrupt;route_law Ears.r_2_1_9 BadConfig;
  {requirement=Ears.r_2_4_1;enabled=at Expired;holds=(fun h o -> o.requested = requests h);
   violate=(fun _ o -> {o with requested=["expired"]})};
  route_law Ears.r_2_4_8 Interrupted;route_law Ears.r_2_4_10 Administrator;route_law Ears.r_2_4_11 Maintainer;
  explanation Ears.r_2_4_12 (at Expired);
  route_law Ears.r_2_5_2 RetryKnown;route_law Ears.r_2_5_3 RetryUnknown;
  {requirement=Ears.r_2_5_4;enabled=leave;holds=(fun _ o -> o.departed = "ada-7");
   violate=(fun _ o -> {o with departed=""})};
  route_law Ears.r_2_5_5 LeaveUnknown;
  route_law Ears.r_2_10_1 Expired;route_law Ears.r_2_10_3 Foreground;
  explanation Ears.r_2_10_5 (at Foreground);
  route_law Ears.r_2_12_6 Exit;explanation Ears.r_2_12_7 failure]
module T = FStar.Tactics
let complete (h:history) (o:route) : Lemma (requires (clauses_hold laws h o)) (ensures (valid h o)) =
  expand_tests laws h o;
  assert (progress 0 == []);
  assert (each_test laws h o ==> valid h o) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test;`%valid;`%resolved;`%at;
                                  `%notice;`%leave;`%explanation;`%route_law]];T.smt ()); ()
let consistent (h:history) : Lemma (ensures (clauses_hold laws h (answer h))) =
  expand_tests laws h (answer h);
  assert (progress 0 == []);
  assert (each_test laws h (answer h)) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test;`%valid;`%resolved;`%at;
                                  `%notice;`%leave;`%explanation;`%route_law]];T.smt ())
let operation = distinguish spec laws complete consistent
