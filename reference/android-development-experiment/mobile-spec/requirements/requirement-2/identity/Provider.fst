module Provider
open Conformance

(* A response is either complete or has one independently varied fault.
   These are provider and local claim-reader boundaries, without storage. *)
type token = | Id | Access | Refresh
type sample = | Omit : token -> sample | NoSubject | EmptySubject | NoExpiry | TextExpiry
let missing (x:sample) = match x with Omit _ -> true | _ -> false
let invalid (x:sample) = not (missing x)
let key (t:token) = match t with Id -> "IdToken" | Access -> "AccessToken" | Refresh -> "RefreshToken"
let healthy = "{\"sub\":\"ada-7\",\"exp\":1794992400}"
let claims (x:sample) = match x with
  | NoSubject -> "{\"exp\":1794992400}"
  | EmptySubject -> "{\"sub\":\"\",\"exp\":1794992400}"
  | NoExpiry -> "{\"sub\":\"ada-7\"}"
  | TextExpiry -> "{\"sub\":\"ada-7\",\"exp\":\"1794992400\"}"
  | _ -> healthy

(* Pair a healthy response with each single-fault input so a decoder that
   unconditionally rejects responses cannot satisfy the test. *)
type result = {subject:string;expiry:int;error:string}
let valid (x:sample) (o:result) =
  o.subject = "ada-7" &&
  o.expiry = 1794992400 &&
  o.error = (match x with
    | Omit Id -> "InitiateAuth response omitted IdToken."
    | Omit Access -> "InitiateAuth response omitted AccessToken."
    | Omit Refresh -> "InitiateAuth response omitted RefreshToken."
    | NoSubject | EmptySubject -> "The identity token carries no subject claim."
    | NoExpiry | TextExpiry -> "The identity token carries no expiry claim.")

let paired (message:string) = {subject="ada-7";expiry=1794992400;error=message}
let decide (x:sample) : o:result{valid x o} =
  match x with
  | Omit Id -> paired "InitiateAuth response omitted IdToken."
  | Omit Access -> paired "InitiateAuth response omitted AccessToken."
  | Omit Refresh -> paired "InitiateAuth response omitted RefreshToken."
  | NoSubject | EmptySubject -> paired "The identity token carries no subject claim."
  | NoExpiry | TextExpiry -> paired "The identity token carries no expiry claim."
let one (x:sample) (v w:result) : Lemma (requires (valid x v /\ valid x w)) (ensures (v == w)) = ()

let spec : specification sample result = {
  title="provider";extent="Cognito authentication response and local token claim decoding, using synthetic payloads";
  input={shape=record_of [("omit",text.shape);("claims",text.shape);("healthy",text.shape)] [];
         encode=(fun x -> JObj [("omit",JStr (match x with Omit t -> key t | _ -> ""));("claims",JStr (claims x));("healthy",JStr healthy)])};
  output={shape=record_of [("healthySubject",text.shape);("healthyExpiry",integer.shape);("error",text.shape)] [];
          encode=(fun o -> JObj [("healthySubject",JStr o.subject);("healthyExpiry",JInt o.expiry);("error",JStr o.error)])};
  valid=valid;answer=decide;unique=one;
  controls=[
    ("subject cannot be blank",not (valid EmptySubject (paired "")));
    ("reject text expiry",not (valid TextExpiry (paired "")));
    ("access token mandatory",not (valid (Omit Access) (paired "")))];
  fixtures=[("missing-identity",Omit Id);("missing-access",Omit Access);
            ("missing-refresh",Omit Refresh);("missing-subject",NoSubject);("empty-subject",EmptySubject);
            ("missing-expiry",NoExpiry);("text-expiry",TextExpiry)]
}

let omit (_:sample) (o:result) = {o with error=""}
let laws : list (clause sample result) = [
  {requirement=Ears.r_2_3_5;enabled=missing;holds=valid;violate=omit};
  {requirement=Ears.r_2_3_6;enabled=invalid;holds=valid;violate=omit}]
module T = FStar.Tactics
let complete (x:sample) (o:result) : Lemma (requires (clauses_hold laws x o)) (ensures (valid x o)) =
  expand_tests laws x o;
  assert (each_test laws x o ==> valid x o) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test;`%invalid]];T.smt ()); ()
let consistent (x:sample) : Lemma (ensures (clauses_hold laws x (decide x))) =
  expand_tests laws x (decide x);
  assert (each_test laws x (decide x)) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test;`%invalid]];T.smt ())
let operation = distinguish spec laws complete consistent
