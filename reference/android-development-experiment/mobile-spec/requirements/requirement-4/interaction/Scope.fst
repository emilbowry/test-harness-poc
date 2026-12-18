module Scope
open Conformance

type key = { issuer:string; subject:string; tenant:string; role:nat }
type transfer = { from_key:key; to_key:key; note:string }
type evidence = { during:list string; returned:list string }
let same_issuer (x:transfer) = x.from_key.issuer = x.to_key.issuer
let same_worker (x:transfer) = x.from_key.subject = x.to_key.subject
let same_tenant (x:transfer) = x.from_key.tenant = x.to_key.tenant
let shares (x:transfer) = same_issuer x && same_worker x && same_tenant x
let valid (x:transfer) (o:evidence) =
  o.during = (if shares x then [x.note] else []) && o.returned = [x.note]
let retained (x:transfer) : o:evidence{valid x o} =
  {during=if same_tenant x && same_worker x && same_issuer x then [x.note] else [];
   returned=[x.note]}
let unique (x:transfer) (o p:evidence) : Lemma (requires (valid x o /\ valid x p)) (ensures (o == p)) = ()
let shape = record_of [("issuer",text.shape);("subject",text.shape);("tenant",text.shape);("role",integer.shape)] []
let encode (k:key) = JObj [("issuer",JStr k.issuer);("subject",JStr k.subject);("tenant",JStr k.tenant);("role",JInt k.role)]
let first = {issuer="first.invalid";subject="worker";tenant="Blue";role=0}
let change (to_key:key) = {from_key=first;to_key;note="Private"}
let spec : specification transfer evidence = {
  title="scope";extent="Save an offline contribution, open an independent local client for the next membership, reopen the original";
  input={shape=record_of [("source",shape);("destination",shape);("publication",text.shape);("vehicle",text.shape);
       ("node",text.shape);("note",text.shape)] [];
    encode=(fun x -> JObj [("source",encode x.from_key);("destination",encode x.to_key);("publication",JStr Draft.publication);
      ("vehicle",JStr "vehicle-a");("node",JStr "00000000-0000-4000-8000-000000000011");("note",JStr x.note)])};
  output={shape=record_of [("during",Draft.strings);("returned",Draft.strings)] [];
    encode=(fun o -> JObj [("during",arr JStr o.during);("returned",arr JStr o.returned)])};
  valid=valid;answer=retained;unique=unique;
  fixtures=[("role",change {first with role=1});("other-subject",change {first with subject="second"});
    ("other-tenant",change {first with tenant="Green"});("other-issuer",change {first with issuer="other.invalid"})];
  controls=[("issuer belongs to scope",not (shares (change {first with issuer="other.invalid"})));
            ("role does not change the owner",shares (change {first with role=7}))]
}
let leak (_:transfer) (o:evidence) = {o with during="Private"::o.during}
let laws : list (clause transfer evidence) = [
  {requirement=Ears.r_7_1_1;enabled=(fun x -> same_issuer x && same_worker x && not (same_tenant x));holds=valid;violate=leak};
  {requirement=Ears.r_7_1_2;enabled=shares;holds=valid;violate=(fun _ o -> {o with during=[]})};
  {requirement=Ears.r_7_1_4;enabled=(fun x -> same_issuer x && not (same_worker x));holds=valid;violate=leak};
  {requirement=Ears.r_7_1_11;enabled=(fun x -> not (same_issuer x));holds=valid;violate=leak}]
module T = FStar.Tactics
let complete (x:transfer) (o:evidence) : Lemma (requires (clauses_hold laws x o)) (ensures (valid x o)) =
  expand_tests laws x o;
  assert (each_test laws x o ==> valid x o) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test;`%shares]];T.smt ()); ()
let consistent (x:transfer) : Lemma (ensures (clauses_hold laws x (retained x))) =
  expand_tests laws x (retained x);
  assert (each_test laws x (retained x)) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test;`%shares;`%valid;`%retained]];T.smt ()); ()
let operation = distinguish spec laws complete consistent
