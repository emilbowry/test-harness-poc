module Notifications
open Conformance

type outcome = | Same | Changed | Failed
type cancellation = | Full | First | Second
type trial = { active:bool; stored:bool; registered:bool; issuer:string; subject:string;
  installation:string; sequence:int; read_error:bool; cancel:cancellation; blue:outcome; green:outcome }
type delivery = { result:string; fetched:list string; applied:list Defaults.receipt }
let installation = "00000000-0000-4000-8000-000000000041"
let changeset (blue green:outcome) = {active=true;stored=true;registered=true;issuer="one.invalid";subject="inez";
  installation;sequence=41;read_error=false;cancel=Full;blue;green}
let base = changeset Changed Changed
let authorised (x:trial) = x.active && x.stored && x.registered && not x.read_error &&
  x.issuer = base.issuer && x.subject = base.subject && x.installation = base.installation && x.sequence = base.sequence
let matching (x:trial) = authorised x && x.cancel = Full
let stopped (x:trial) = authorised x && x.cancel <> Full
let unreadable (x:trial) = x.active && x.read_error
let ignored (x:trial) = not (authorised x) && not (unreadable x)
let receipt (root:string) : Defaults.receipt = {target=Defaults.account root;entry=root;publication="P7"}
let changes (x:trial) =
  (if x.blue = Changed && x.cancel <> First then [receipt "Blue"] else []) @
  (if x.green = Changed && x.cancel = Full then [receipt "Green"] else [])
let roots (x:trial) =
  if not (authorised x) then [] else if x.cancel = First then ["Blue"] else ["Blue";"Green"]
let changed (x:trial) = authorised x && changes x <> []
let unchanged (x:trial) = matching x && x.blue = Same && x.green = Same
let problem (x:trial) = unreadable x || (matching x && changes x = [] && (x.blue = Failed || x.green = Failed))
let cancelled (x:trial) = stopped x && changes x = []
let observations (x:trial) (o:delivery) =
  o.fetched = roots x && o.applied = (if authorised x then changes x else [])
let allowed (x:trial) (o:delivery) =
  observations x o &&
  o.result = (if changed x then "newData" else if problem x then "failed" else "noData")
let deliver (x:trial) : o:delivery{allowed x o} =
  let applied = if authorised x then changes x else [] in
  let result = if applied <> [] then "newData" else if problem x then "failed" else "noData" in
  {result;fetched=roots x;applied}
let unique (x:trial) (y z:delivery)
  : Lemma (requires (allowed x y /\ allowed x z)) (ensures y == z) = ()

let name = function Same -> "same" | Changed -> "changed" | Failed -> "failed"
let samples = [Same;Changed;Failed]
let foreign = {base with issuer="two.invalid"}
let spec : specification trial delivery = {
  title="notification";extent="Acknowledged installation and two authorised roots with independent results, stale identities, read failure and cancellation during either download";
  input={shape=record_of [("active",boolean.shape);("stored",boolean.shape);("registered",boolean.shape);
      ("issuer",text.shape);("subject",text.shape);("installation",text.shape);("sequence",integer.shape);
      ("readError",boolean.shape);("cancelAt",text.shape);("blue",text.shape);("green",text.shape)] [];
    encode=(fun x -> JObj [("active",JBool x.active);("stored",JBool x.stored);
      ("registered",JBool x.registered);("issuer",JStr x.issuer);("subject",JStr x.subject);
      ("installation",JStr x.installation);("sequence",JInt x.sequence);
      ("readError",JBool x.read_error);("cancelAt",JStr (match x.cancel with Full -> "" | First -> "Blue" | Second -> "Green"));("blue",JStr (name x.blue));("green",JStr (name x.green))])};
  output={shape=record_of [("result",text.shape);("fetched",array_of text.shape);("applied",array_of Defaults.receipt_shape)] [];
    encode=(fun o -> JObj [("result",JStr o.result);("fetched",arr JStr o.fetched);("applied",arr Defaults.encode_receipt o.applied)])};
  valid=allowed; answer=deliver; unique=unique;
  fixtures=FStar.List.Tot.concatMap (fun b -> FStar.List.Tot.map (fun g ->
    (name b ^ "/" ^ name g,changeset b g)) samples) samples @
    [("inactive",{base with active=false});("missing",{base with stored=false});
     ("unconfirmed",{base with registered=false});
     ("otherId",{base with installation="00000000-0000-4000-8000-000000000042"});
     ("oldSequence",{base with sequence=40});("otherOwner",{base with subject="sam"});
     ("otherIssuer",foreign);("readError",{base with read_error=true});("cancel",{base with cancel=First});
     ("cancel-after-change",{base with cancel=Second});
     ("cancel-after-same",{base with blue=Same;cancel=Second})];
  controls=[
    ("a change survives a failed sibling",not (allowed (changeset Failed Changed)
       {result="failed";fetched=["Blue";"Green"];applied=[receipt "Green"]}));
    ("a different issuer cannot obtain the same subject's publications",
      not (allowed foreign (deliver (changeset Same Same))));
    ("no unauthorised root may be fetched",not (allowed (changeset Same Same)
      {result="noData"; fetched=["Blue";"Gold";"Green"];applied=[]}))
  ]
}
let retry_probe (_:trial) (o:delivery) = {o with result="failed"}
let laws : list (clause trial delivery) = [
  {requirement=Ears.r_9_4_8;enabled=ignored;
   holds=(fun x o -> observations x o && o.result = "noData");violate=(fun _ o -> {o with fetched=["Blue"]})};
  {requirement=Ears.r_9_4_9;enabled=authorised;holds=observations;
   violate=(fun _ o -> {o with fetched="Gold"::o.fetched})};
  {requirement=Ears.r_9_4_10;enabled=changed;holds=(fun _ o -> o.result = "newData");violate=retry_probe};
  {requirement=Ears.r_9_4_11;enabled=unchanged;holds=(fun _ o -> o.result = "noData");violate=retry_probe};
  {requirement=Ears.r_9_4_12;enabled=problem;
   holds=(fun x o -> o.result = "failed" && (not (unreadable x) || observations x o));
   violate=(fun _ o -> {o with result="noData"})};
  {requirement=Ears.r_9_4_13;enabled=cancelled;holds=(fun _ o -> o.result = "noData");violate=retry_probe}]
module T = FStar.Tactics
let complete (x:trial) (v:delivery) : Lemma (requires (clauses_hold laws x v)) (ensures (allowed x v)) =
  expand_tests laws x v;
  assert (each_test laws x v ==> allowed x v) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test;`%allowed;`%changed;`%problem;`%unchanged;`%matching;`%stopped;`%cancelled;`%ignored]];
     T.smt ()); ()
let consistent (x:trial) : Lemma (ensures (clauses_hold laws x (deliver x))) =
  expand_tests laws x (deliver x);
  assert (each_test laws x (deliver x)) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test;`%allowed;`%changed;`%problem;`%unchanged;`%matching;`%stopped;`%cancelled;`%ignored]];
     T.smt ())
let operation = distinguish spec laws complete consistent
