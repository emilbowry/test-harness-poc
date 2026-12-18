module Login
open Conformance
open FStar.List.Tot
module L = FStar.List.Tot

type reply = | Pending | Refusal : string -> reply | NewSecret : string -> reply | Unsupported : string -> reply
type action = | Email : string -> action | Password : string -> action | Submit : reply -> action
type attempt = list action
type form = { button:string; address:string; secret:string; visible:bool; hint:bool;
              pending:bool; message:string; request:list string }
type state = { address:string; secret:string; visible:bool; session:option (string * string);
               pending:bool; error:string; request:list string }
let initial : state = {address="";secret="";visible=false;session=None;pending=false;error="";request=[]}
let step (s:state) (a:action) : state =
  match a with
  | Email v -> {s with address=v;error=""}
  | Password v -> {s with secret=v;error=""}
  | Submit r ->
    if not s.visible then {s with visible=true}
    else let credentials = match s.session with
      | None -> [s.address;s.secret]
      | Some (user,id) -> [user;id;s.secret] in
    let active = {s with request=credentials;error=""} in
    match r with
    | Pending -> {active with pending=true}
    | Refusal msg -> {active with error=msg}
    | NewSecret id -> {active with session=Some (s.address,id);secret=""}
    | Unsupported name -> {active with error="Sign-in challenge " ^ name ^ " is not supported by this app."}
let run (i:attempt) = L.fold_left step initial i
let busy (i:attempt) = (run i).pending
let challenged (i:attempt) = (run i).session <> None
let submitted (i:attempt) = L.length (run i).request = 2
let valid (i:attempt) (o:form) =
  let s = run i in
  o.visible = s.visible && o.hint = challenged i && o.pending = busy i &&
  o.button = (if o.pending then "Signing In" else if o.hint then "Set Password"
              else if o.visible then "Log In" else "Next") &&
  o.address = s.address && o.secret = s.secret && o.message = s.error && o.request = s.request
let answer (i:attempt) : o:form{valid i o} =
  let s = run i in
  {button=if s.pending then "Signing In" else if s.session <> None then "Set Password"
          else if s.visible then "Log In" else "Next";
   address=s.address;secret=s.secret;visible=s.visible;hint=s.session <> None;
   pending=s.pending;message=s.error;request=s.request}
let one (i:attempt) (a b:form) : Lemma (requires (valid i a /\ valid i b)) (ensures (a == b)) = ()

let next = [Email "ada@example.invalid";Submit Pending]
let credentials = next @ [Password "Wrong-7"]
let denied = credentials @ [Submit (Refusal "Check your password.")]
let challenge = credentials @ [Submit (NewSecret "C-17")]
let edit = Email "ben@example.invalid"
let replace = Password "NewTrial9"
let retry = denied @ [Submit Pending]
let respond = challenge @ [edit;replace;Submit Pending]
let encode (a:action) =
  let kind,value = match a with
    | Email v -> "email",v | Password v -> "password",v | Submit Pending -> "submit",""
    | Submit (Refusal msg) -> "reject",msg | Submit (NewSecret id) -> "challenge",id
    | Submit (Unsupported name) -> "unsupported",name in
  JObj [("kind",JStr kind);("value",JStr value)]
let spec : specification attempt form = {
  title="login";extent="Form edits and submissions with independent service responses and held requests";
  input={shape=record_of [("actions",array_of (record_of [("kind",text.shape);("value",text.shape)] []))] [];
         encode=(fun xs -> JObj [("actions",arr encode xs)])};
  output={shape=record_of [("button",text.shape);("email",text.shape);("password",text.shape);
             ("showPassword",boolean.shape);("replacementHint",boolean.shape);("pending",boolean.shape);
             ("message",text.shape);("request",array_of text.shape)] [];
          encode=(fun (x:form) -> JObj [("button",JStr x.button);("email",JStr x.address);("password",JStr x.secret);
             ("showPassword",JBool x.visible);("replacementHint",JBool x.hint);("pending",JBool x.pending);
             ("message",JStr x.message);("request",arr JStr x.request)])};
  valid=valid;answer=answer;unique=one;
  controls=[
    ("cannot submit at Next",(answer next).request = []);
    ("denial retains secret",(answer denied).secret = "Wrong-7");
    ("retry removes error",(answer retry).message = "");
    ("challenge remains bound",(answer respond).request = ["ada@example.invalid";"C-17";"NewTrial9"])];
  fixtures=[
    ("email",[]);("empty-next",[Submit Pending]);("next",next);
    ("verbatim",[Email " ADA@example.invalid ";Submit Pending;Password " Trial 8! ";Submit Pending]);
    ("refusal",denied);("empty-refusal",credentials @ [Submit (Refusal "")]);
    ("edit-email",denied @ [edit]);("edit-password",denied @ [replace]);
    ("resubmit",retry);("challenge",challenge);
    ("edit-email-before-replacement",respond);("unsupported",credentials @ [Submit (Unsupported "SMS_MFA")])]
}

(* Classify the active error channel by the actions, independently of the
   text returned by the provider. Input edits and retries both clear it. *)
type channel = | Ordinary | Editing | Retrying | UnsupportedReply
let rec channel_of (history:attempt) (refused:bool) (latest:channel) : Tot channel (decreases history) =
  match history with
  | [] -> latest
  | Submit (Refusal _)::rest -> channel_of rest true Ordinary
  | Submit (Unsupported _)::rest -> channel_of rest true UnsupportedReply
  | Submit _::rest -> channel_of rest false (if refused then Retrying else Ordinary)
  | _::rest -> channel_of rest refused (if refused then Editing else Ordinary)
let channel_now (x:attempt) = channel_of x false Ordinary
let sent (x:attempt) = (run x).visible && (run x).request <> []
let retrying (x:attempt) = channel_now x = Retrying && not (challenged x)
let replacement (x:attempt) = challenged x && busy x
let credentials_sent (x:attempt) (o:form) =
  o.request = (run x).request && (channel_now x <> Ordinary || (run x).error <> "" || o.message = "")
let message (x:attempt) (o:form) = o.message = (run x).error
let caption (o:form) = o.button = (if o.pending then "Signing In" else if o.hint then "Set Password"
                                   else if o.visible then "Log In" else "Next")
let edits (x:attempt) (o:form) =
  o.visible = (run x).visible && o.address = (run x).address && o.secret = (run x).secret
let stationary (x:attempt) (o:form) = edits x o && not o.pending && o.hint = challenged x && caption o
let unsubmitted (x:attempt) (o:form) =
  edits x o && o.pending = busy x && o.hint = challenged x && caption o && message x o && credentials_sent x o
let disturb (_:attempt) (o:form) = {o with message="!" ^ o.message}
let omit (_:attempt) (o:form) : form = {o with request=[]}
let laws : list (clause attempt form) = [
  {requirement=Ears.r_2_2_1;enabled=(fun x -> not (run x).visible);holds=unsubmitted;
   violate=(fun _ (o:form) -> {o with visible=true})};
  {requirement=Ears.r_2_2_2;enabled=(fun x -> (run x).visible && not (sent x));holds=unsubmitted;
   violate=(fun _ (o:form) -> {o with request=["premature"]})};
  {requirement=Ears.r_2_2_3;enabled=(fun x -> sent x && not (retrying x || replacement x));
   holds=credentials_sent;violate=omit};
  {requirement=Ears.r_2_2_4;enabled=(fun x -> sent x && busy x);holds=(fun _ (o:form) -> o.pending);
   violate=(fun _ (o:form) -> {o with pending=false})};
  {requirement=Ears.r_2_2_5;enabled=(fun x -> sent x && not (busy x || challenged x));
   holds=stationary;violate=(fun _ (o:form) -> {o with address="!" ^ o.address})};
  {requirement=Ears.r_2_2_6;enabled=(fun x -> sent x && channel_now x = Ordinary && (run x).error <> "");
   holds=message;violate=disturb};
  {requirement=Ears.r_2_2_7;enabled=(fun x -> sent x && channel_now x = Editing);holds=message;violate=disturb};
  {requirement=Ears.r_2_2_8;enabled=(fun x -> sent x && channel_now x = Retrying);holds=message;violate=disturb};
  {requirement=Ears.r_2_2_9;enabled=(fun x -> sent x && retrying x);holds=credentials_sent;violate=omit};
  {requirement=Ears.r_2_2_10;enabled=(fun x -> sent x && challenged x);holds=(fun _ (o:form) -> o.hint);
   violate=(fun _ (o:form) -> {o with hint=false})};
  {requirement=Ears.r_2_2_11;enabled=(fun x -> sent x && busy x);
   holds=(fun x (o:form) -> o.button = "Signing In" && edits x o && (challenged x || not o.hint));
   violate=(fun _ (o:form) -> {o with button="Log In"})};
  {requirement=Ears.r_2_3_2;enabled=(fun x -> sent x && challenged x && not (busy x));
   holds=(fun x (o:form) -> edits x o && not o.pending && o.button = "Set Password");
   violate=(fun _ (o:form) -> {o with secret="outdated" ^ o.secret})};
  {requirement=Ears.r_2_3_3;enabled=(fun x -> sent x && replacement x);holds=credentials_sent;violate=omit};
  {requirement=Ears.r_2_3_4;enabled=(fun x -> sent x && channel_now x = UnsupportedReply);
   holds=message;violate=disturb}]
module T = FStar.Tactics
let complete (x:attempt) (o:form) : Lemma (requires (clauses_hold laws x o)) (ensures (valid x o)) =
  expand_tests laws x o;
  assert (each_test laws x o ==> valid x o) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test;`%valid;`%sent;`%unsubmitted;
       `%edits;`%message;`%caption;`%stationary;`%replacement;`%retrying;`%credentials_sent]];T.smt ()); ()
let consistent (x:attempt) : Lemma (ensures (clauses_hold laws x (answer x))) =
  expand_tests laws x (answer x);
  assert (each_test laws x (answer x)) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test;`%valid;`%sent;`%unsubmitted;
       `%edits;`%message;`%caption;`%stationary;`%replacement;`%retrying;`%credentials_sent]];T.smt ())
let operation = distinguish spec laws complete consistent
