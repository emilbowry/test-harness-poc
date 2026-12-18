module Suite
open FStar.List.Tot
open Conformance
open Retention

let permutation = function
  | PDH -> "PDH" | PHD -> "PHD" | DPH -> "DPH"
  | DHP -> "DHP" | HPD -> "HPD" | HDP -> "HDP"
let action_name = function Keep -> "keep" | Older -> "previous" | Terminal -> "terminal"
let visit_name = function Current -> "current" | Historical -> "historical"
let group (a:removal) (c:cycle) : list (string * history) =
  FStar.List.Tot.map (fun o ->
    (action_name a ^ "-" ^ visit_name c ^ "-" ^ permutation o, {action=a;visit=c;delivery=o}))
    [PDH; PHD; DPH; DHP; HPD; HDP]
let examples =
  group Keep Current @ group Keep Historical @ group Older Current @
  group Older Historical @ group Terminal Current @ group Terminal Historical

(* Encode a sequence of facts, roster and concrete opening/closure times.
   Case labels never select operations in the observer. *)
let path_of (o:order) =
  let a,b = initial o in
  let c = if a <> Paths && b <> Paths then Paths
          else if a <> Datum && b <> Datum then Datum else Holdings in
  [a;b;c]
let fragment : codec frame = {
  shape=record_of [("paths",boolean.shape);("contributions",array_of text.shape);("placements",array_of text.shape)] [];
  encode=(fun f -> JObj [("paths",JBool (f = Paths));
    ("contributions",arr JStr (if f = Datum then ["peer"] else []));
    ("placements",arr JStr (if f = Holdings then ["left";"right"] else []))])
}
let timeline : codec history = {
  shape=record_of [("frames",array_of fragment.shape);("members",array_of text.shape);
    ("join",boolean.shape);("remove",boolean.shape);("reopen",one_of [JStr "null";text.shape]);
    ("peerAt",text.shape);("credit",one_of [JStr "null";integer.shape]);
    ("oldAt",text.shape);("closeAt",text.shape);("peerOpening",text.shape);
    ("newOpening",text.shape);("photo",boolean.shape);("draft",array_of integer.shape)] [];
  encode=(fun x -> JObj [("frames",arr fragment.encode (path_of x.delivery));
    ("members",arr JStr (if x.action = Terminal then ["peer"] else ["worker-a"]));
    ("join",JBool (x.action = Terminal));("remove",JBool (x.action <> Keep));
    ("reopen",(if x.action = Terminal then JNull else JStr "08:00"));
    ("oldAt",JStr "07:00");("closeAt",JStr "07:30");("peerOpening",JStr "07:01");("newOpening",JStr "08:01");
    ("peerAt",JStr (if x.visit = Historical then "07:06" else "08:06"));
    ("credit",(if x.visit = Historical then JNull else JInt 1));
    ("photo",JBool (x.delivery = PHD || x.delivery = HPD));("draft",arr JInt [8;9])])
}

let site = function Left -> "left" | Right -> "right"
let dependency = function
  | MissingDatum -> JStr "datum:peer"
  | MissingHoldings -> JStr "holdings:peer"
  | MissingNode p -> JStr ("node:" ^ site p)
let photo = function
  | Panel -> JStr "panel"
let row (e:evidence) =
  JObj [("site", JStr (site e.placement_at)); ("closed",JBool e.when_closed);
        ("sameIdentity",JBool e.same_identity); ("readOnly",JBool e.read_only);
        ("note",JStr e.note); ("createdAt",JStr e.created_at); ("createdBy",JStr e.created_by);
        ("witness",JStr e.witness); ("delta",(match e.delta with None -> JNull | Some d -> JInt d));
        ("photos",arr photo e.photos)]
let row_shape =
  record_of [("site",text.shape); ("closed",boolean.shape); ("sameIdentity",boolean.shape);
             ("readOnly",boolean.shape); ("note",text.shape); ("createdAt",text.shape);
             ("createdBy",text.shape); ("witness",one_of [text.shape;JStr "null"]);
             ("delta",one_of [integer.shape;JStr "null"]); ("photos",array_of text.shape)] []
let output (r:result) =
  JObj [
    ("trace",arr (arr dependency) r.trace); ("separate",JBool r.separate);
    ("archived",JInt r.archived); ("active",JBool r.active);
    ("retained",JBool r.retained); ("joining",JBool r.joining);
    ("original",JBool r.original); ("isolated",JBool r.isolated);
    ("copies",arr row r.copies); ("outstanding",arr dependency r.outstanding);
    ("uploads",arr JBool r.uploads); ("stable",JBool r.stable)]

let removes (x:history) = x.action <> Keep
let early (x:history) =
  let a,b = initial x.delivery in a = Holdings || b = Holdings
let all_cases (_:history) = true

let historical = {action=Older;visit=Historical;delivery=DPH}
let control = outcome historical
let lhs = panel Historical Left
let rhs = panel Historical Right
let preserve_photo (x:history) = removes x && x.delivery <> HPD && x.delivery <> PHD
let with_photo (x:history) (r:result) =
  FStar.List.Tot.for_all (fun (e:evidence) -> e.photos = [Panel]) r.copies
let association (x:history) (r:result) =
  match r.copies with
  | [left;right] ->
    {left with photos=[Panel]} = panel x.visit Left && {right with photos=[Panel]} = panel x.visit Right &&
    (preserve_photo x || with_photo x r)
  | _ -> false
let removal_preserves_other (x:history) (r:result) =
  association x r && r.isolated && r.uploads = [true]

let spec : specification history result = {
  title="retention";
  extent="Two linked placements in all six frame orders, historical or active evidence, a process restart and final-frame replay, with an unrelated closed copy kept or removed";
  input=timeline;
  output={shape=record_of [
    ("trace",array_of (array_of text.shape)); ("separate",boolean.shape);
    ("archived",integer.shape); ("active",boolean.shape); ("retained",boolean.shape);
    ("joining",boolean.shape); ("original",boolean.shape); ("isolated",boolean.shape);
    ("copies",array_of row_shape); ("outstanding",array_of text.shape);
    ("uploads",array_of boolean.shape); ("stable",boolean.shape)] []; encode=output};
  valid=valid; answer=answer; unique=unique; fixtures=examples;
  controls=[
    ("holding names all three missing identities",
      needed Holdings None = [MissingDatum;MissingNode Left;MissingNode Right]);
    ("complete evidence clears repairs",
      valid historical control && not (valid historical {control with outstanding=[MissingDatum]}));
    ("the second placement also needs the photograph",
      not (valid historical {control with copies=[lhs;{rhs with photos=[]}]}));
    ("a second left copy cannot replace the right one",
      not (valid historical {control with copies=[lhs;lhs]}));
    ("historical evidence cannot silently move to a current finding",
      not (valid historical {control with copies=[lhs;{rhs with when_closed=false}]}));
    ("a pending item remains independently due",
      not (valid historical {control with uploads=[]}));
    ("removing an earlier visit cannot discard the active one",
      not (valid historical {control with retained=false;active=false}));
    ("a repeated frame cannot change the final placement",
      not (valid historical {control with stable=false}));
    ("7.9.16 rejects losing staged incoming copies as well as losing local copies",
      not (removal_preserves_other historical {control with copies=[]}) &&
      not (removal_preserves_other historical {control with isolated=false}) &&
      not (removal_preserves_other historical {control with uploads=[]}));
    ("concrete retention anchors across removal actions",
      (outcome {action=Keep;visit=Current;delivery=PDH}).archived = 1 &&
      (outcome {action=Keep;visit=Current;delivery=PDH}).trace = [[];[MissingHoldings]] &&
      (outcome {action=Terminal;visit=Current;delivery=HDP}).retained = false &&
      (outcome {action=Terminal;visit=Current;delivery=HDP}).trace =
        [[MissingDatum;MissingNode Left;MissingNode Right];[MissingNode Left;MissingNode Right]])
  ]
}
module T = FStar.Tactics
let laws : list (clause history result) = [
  {requirement=Ears.r_7_5_8;enabled=(fun x -> x.action = Older);
   holds=(fun _ r -> r.archived = 0 && r.active && r.retained && not r.joining && r.original);
   violate=(fun _ r -> {r with original=false})};
  {requirement=Ears.r_7_5_10;enabled=preserve_photo;holds=with_photo;
   violate=(fun _ r -> {r with copies=map (fun e -> {e with photos=[]}) r.copies})};
  {requirement=Ears.r_7_5_14;enabled=(fun x -> x.action = Terminal);
   holds=(fun _ r -> r.archived = 0 && not r.joining && not r.active && not r.retained && r.original);
   violate=(fun _ r -> {r with joining=true})};
  {requirement=Ears.r_7_9_2;enabled=early;holds=(fun _ r -> r.separate);
   violate=(fun _ r -> {r with separate=false})};
  {requirement=Ears.r_7_9_3;enabled=(fun x -> not (removes x));
   holds=(fun x r -> association x r && r.isolated && r.uploads = [true]);
   violate=(fun _ r -> {r with copies=map (fun e -> {e with placement_at=Left}) r.copies})};
  {requirement=Ears.r_7_9_4;enabled=all_cases;
   holds=(fun x r -> let a,b = initial x.delivery in r.trace = [needed a None;needed a (Some b)]);
   violate=(fun _ r -> {r with trace=[]})};
  {requirement=Ears.r_7_9_8;enabled=all_cases;holds=(fun _ r -> r.stable);
   violate=(fun _ r -> {r with stable=false})};
  {requirement=Ears.r_7_9_16;enabled=removes;holds=removal_preserves_other;
   violate=(fun _ r -> {r with copies=[]})};
  {requirement=Ears.r_7_9_17;enabled=all_cases;
   holds=(fun x r -> r.outstanding = [] && (early x || r.separate) &&
      (removes x || (r.archived = 1 && r.active && r.retained && not r.joining && r.original)));
   violate=(fun _ r -> {r with outstanding=[MissingDatum]})}
]
let photo_complete (x:history) (r:result) : Lemma
  (requires (association x r /\ (preserve_photo x ==> with_photo x r)))
  (ensures (r.copies == [panel x.visit Left;panel x.visit Right])) =
  match r.copies with
  | [l;h] ->
    assert (l.photos == [Panel] /\ h.photos == [Panel]);
    assert (l == {l with photos=[Panel]} /\ h == {h with photos=[Panel]})
  | _ -> ()
let combined (x:history) (r:result) =
  partial_law x r && local_law x r && r.isolated && r.uploads = [true] &&
  r.stable && r.outstanding = [] && association x r && (not (preserve_photo x) || with_photo x r)
let complete (x:history) (r:result) : Lemma (requires (clauses_hold laws x r)) (ensures (valid x r)) =
  expand_tests laws x r;
  assert (each_test laws x r ==> combined x r) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test;`%all_cases]]; T.smt ());
  photo_complete x r
let consistent (x:history) : Lemma (ensures (clauses_hold laws x (answer x))) =
  expand_tests laws x (answer x);
  assert (each_test laws x (answer x)) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test;`%all_cases]]; T.smt ())
let operations = [distinguish spec laws complete consistent;Closure.projection;Staging.projection;Credit.projection]
