module Session.Test

open Conformance
open Session.Law
module L = FStar.List.Tot

let moments : list (string * int) = [
  ("before", -window - 1); ("start", -window); ("inside", -window + 1);
  ("midway", -86400000); ("last", -1); ("deadline", 0); ("after", 1)
]

let clocks : list (string * record_times) = [
  ("explicit-token-earlier", {session=Some 1800000000125; token=1799827200125});
  ("explicit-token-later", {session=Some 1700000000750; token=1700086400750});
  ("fallback", {session=None; token=1800000000125});
  ("epoch-ulp", {session=Some 2052220824005; token=2052220824005});
  ("fallback-other", {session=None; token=1700000000750})
]

type reading = record_times * int
let cases : list (string * reading) =
  L.concatMap (fun (label, r) ->
    L.map (fun (moment, delta) -> (label ^ "/" ^ moment, (r, deadline r + delta))) moments) clocks
let correct (x:reading) (o:observation) =
  let (r,now) = x in conforms r now o
let verified (x:reading) : o:observation{correct x o} =
  let (r,now) = x in lemma_case r now; witness r now
let unique_result (x:reading) (v w:observation)
  : Lemma (requires (correct x v /\ correct x w)) (ensures (v == w)) =
  Session.Law.unique_result (fst x) (snd x) v w
let spec : specification reading observation = {
  title="session"; extent="Integer milliseconds at each boundary, including a non-dyadic 2035 2^30 reference-epoch crossing";
  input={shape=record_of [("session",one_of [integer.shape;JStr "null"]);("token",integer.shape);("now",integer.shape)] [];
    encode=(fun (r,now) -> JObj [("session",(match r.session with Some d -> JInt d | None -> JNull));
                               ("token",JInt r.token);("now",JInt now)])};
  output={shape=record_of [("effective",integer.shape);("expired",boolean.shape)] [];
    encode=(fun o -> JObj [("effective",JInt o.effective); ("expired",JBool o.expired)])};
  controls=[("fixed 48 hours",not (witness {session=None;token=172800000} 0).expired &&
             (witness {session=None;token=172800000} (-1)).expired)];
  valid=correct; answer=verified; unique=unique_result; fixtures=cases
}

let deadline_probe (_:reading) (o:observation) = {o with effective=o.effective+1}
let expiry_probe (_:reading) (o:observation) = {o with expired=not o.expired}
let laws : list (clause reading observation) = [
  {requirement=Ears.r_1_2_1;enabled=(fun (r,_) -> Some? r.session);
   holds=(fun (r,_) o -> Some o.effective = r.session);violate=deadline_probe};
  {requirement=Ears.r_1_2_2;enabled=(fun (r,_) -> None? r.session);
   holds=(fun (r,_) o -> o.effective = r.token);violate=deadline_probe};
  {requirement=Ears.r_1_2_3;enabled=(fun (r,t) -> t < deadline r - window);
   holds=(fun _ o -> o.expired);violate=expiry_probe};
  {requirement=Ears.r_1_2_4;enabled=(fun (r,t) -> t >= deadline r - window && t < deadline r);
   holds=(fun _ o -> not o.expired);violate=expiry_probe};
  {requirement=Ears.r_1_2_5;enabled=(fun (r,t) -> t >= deadline r);
   holds=(fun _ o -> o.expired);violate=expiry_probe}]

module T = FStar.Tactics
let complete (x:reading) (v:observation) : Lemma (requires (clauses_hold laws x v)) (ensures (correct x v)) =
  assert (clauses_hold laws x v ==> correct x v) by
    (T.norm [iota;zeta;delta_only [`%laws;`%clauses_hold;`%enabled_test;`%clause_tests;`%L.for_all;`%L.map]];
     T.smt ()); ()
let consistent (x:reading) : Lemma (ensures (clauses_hold laws x (verified x))) =
  assert (clauses_hold laws x (verified x)) by
    (T.norm [iota;zeta;delta_only [`%laws;`%clauses_hold;`%enabled_test;`%clause_tests;`%L.for_all;`%L.map]];
     T.smt ())
let operation = distinguish spec laws complete consistent
