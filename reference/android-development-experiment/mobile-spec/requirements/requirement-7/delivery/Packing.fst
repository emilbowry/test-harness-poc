module Packing
open Conformance

(* Two pending repair submissions for the same established finding. Each
   has one placement and references the same photograph. The stimulus is
   the UTF-8 size of a combined packet, excluding external photo bytes. *)
type pair = { bytes:int; wide:bool }
type result = {
  bundles:list int; matched:list bool; placed:list bool;
  photo_ids:list string; uploads:list string
}
let fits (x:pair) = x.bytes <= 500000
let obeys (x:pair) (o:result) =
  (if x.bytes > 500000 then o.bundles = [1;1] else o.bundles = [2]) &&
  o.matched = [true;true] && o.placed = [true;true] &&
  o.photo_ids = [Packet.digest;Packet.digest] && o.uploads = [Packet.digest]

let pack (x:pair) : o:result{obeys x o} = {
  bundles=if fits x then [2] else [1;1];
  matched=[true;true]; placed=[true;true];
  photo_ids=[Packet.digest;Packet.digest]; uploads=[Packet.digest]
}

let unique (x:pair) (v w:result)
  : Lemma (requires (obeys x v /\ obeys x w)) (ensures (v == w)) = ()

let spec : specification pair result = {
  title="packet";
  extent="Two due contributions with the same photo at the UTF-8 packet limit, ASCII and multibyte text.";
  input={shape=record_of [("bytes",integer.shape);("wide",boolean.shape);("roleIndex",integer.shape);
           ("history",array_of Visits.event.shape);("stages",Visits.stages.shape)] [];
         encode=(fun x -> JObj [("bytes",JInt x.bytes);("wide",JBool x.wide);("roleIndex",JInt Visits.repair.index);
           ("history",arr Visits.event.encode (Visits.preceding Visits.repair));("stages",Visits.stages.encode Visits.repair.policy)])};
  output={shape=record_of [("bundles",array_of integer.shape);("matched",Packet.bools.shape);
    ("placed",Packet.bools.shape);("photoIds",Packet.strings.shape);("uploads",Packet.strings.shape)] [];
    encode=(fun o -> JObj [("bundles",arr JInt o.bundles);("matched",arr JBool o.matched);
      ("placed",arr JBool o.placed);("photoIds",arr JStr o.photo_ids);("uploads",arr JStr o.uploads)])};
  valid=obeys; answer=pack; unique=unique;
  controls=[
    ("equality fits", (pack {bytes=500000;wide=true}).bundles = [2] &&
      (pack {bytes=499999;wide=false}).bundles = [2]);
    ("one extra byte splits the pair", (pack {bytes=500001;wide=true}).bundles = [1;1]);
    ("photo uploaded once across packets", (pack {bytes=500001;wide=false}).uploads = [Packet.digest] &&
      (pack {bytes=500000;wide=false}).photo_ids = [Packet.digest;Packet.digest])
  ];
  fixtures=[
    ("below",{bytes=499999;wide=false});
    ("at",{bytes=500000;wide=false});
    ("at-utf8",{bytes=500000;wide=true});
    ("above-utf8",{bytes=500001;wide=true})
  ]
}

module T = FStar.Tactics
let laws : list (clause pair result) = [
  {requirement=Ears.r_7_6_8;enabled=(fun _ -> true);
   holds=(fun x o -> o.matched = [true;true] && o.placed = [true;true] &&
      (x.bytes >= 500000 || o.bundles = [2]));
   violate=(fun _ o -> {o with placed=[true;false]})};
  {requirement=Ears.r_7_6_9;enabled=(fun _ -> true);
   holds=(fun _ o -> o.photo_ids = [Packet.digest;Packet.digest] && o.uploads = [Packet.digest]);
   violate=(fun _ o -> {o with uploads=[Packet.digest;Packet.digest]})};
  {requirement=Ears.r_7_6_17;enabled=(fun x -> not (fits x));holds=(fun _ o -> o.bundles = [1;1]);
   violate=(fun _ o -> {o with bundles=[2]})};
  {requirement=Ears.r_7_6_18;enabled=(fun x -> x.bytes = 500000);holds=(fun _ o -> o.bundles = [2]);
   violate=(fun _ o -> {o with bundles=[1;1]})}
]
let complete (x:pair) (o:result) : Lemma
  (requires (clauses_hold laws x o)) (ensures (obeys x o)) =
  expand_tests laws x o;
  assert (each_test laws x o ==> obeys x o) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test]]; T.smt ())
let consistent (x:pair) : Lemma (ensures (clauses_hold laws x (pack x))) =
  expand_tests laws x (pack x);
  assert (each_test laws x (pack x)) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test]]; T.smt ())
let projection = distinguish spec laws complete consistent
