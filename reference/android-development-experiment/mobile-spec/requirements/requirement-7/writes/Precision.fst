module Precision
open Conformance

(* Every stamp belongs to one UTC second. Rank in integer nanoseconds is
   independent of string order and of host clocks truncated to milliseconds. *)
type stamp = | Whole | MillisZero | Half | NanosHalf | JustAfter | Full
let nanos = function
  | Whole | MillisZero -> 0
  | Half | NanosHalf -> 500000000
  | JustAfter -> 500000001
  | Full -> 999999999
let utc (s:stamp) = "2026-11-18T08:00:00" ^ (match s with
  | Whole -> "Z" | MillisZero -> ".000Z" | Half -> ".500Z"
  | NanosHalf -> ".500000000Z" | JustAfter -> ".500000001Z" | Full -> ".999999999Z")
type inputs = { earlier:stamp; later:stamp; finding:stamp; cutoff:stamp }
type sample = x:inputs{nanos x.earlier < nanos x.later}
type view = {roots:list string; up_to:list string; finding_deltas:list int}
type outcome = { memory:view; sqlite:view }
let included (x:sample) =
  if nanos x.cutoff < nanos x.earlier then []
  else if nanos x.cutoff < nanos x.later then [utc x.earlier]
  else [utc x.later;utc x.earlier]
let latest (x:sample) (o:outcome) =
  o.memory.roots = [utc x.later;utc x.earlier] && o.sqlite.roots = o.memory.roots
let through (x:sample) (o:outcome) =
  o.memory.up_to = included x && o.sqlite.up_to = o.memory.up_to &&
  o.memory.finding_deltas = (if nanos x.finding <= nanos x.cutoff then [1] else []) &&
  o.sqlite.finding_deltas = o.memory.finding_deltas
let valid (x:sample) (o:outcome) = latest x o && through x o
let answer (x:sample) : o:outcome{valid x o} =
  let v = {roots=[utc x.later;utc x.earlier];
    up_to=(if nanos x.later <= nanos x.cutoff then [utc x.later;utc x.earlier]
      else if nanos x.earlier <= nanos x.cutoff then [utc x.earlier] else []);
    finding_deltas=(if nanos x.cutoff < nanos x.finding then [] else [1])} in
  {memory=v;sqlite=v}
let unique (x:sample) (a b:outcome) :
  Lemma (requires (valid x a /\ valid x b)) (ensures (a == b)) = ()
let shape = record_of [("roots",array_of text.shape);("upTo",array_of text.shape);
                       ("findingDeltas",array_of integer.shape)] []
let wire (o:view) = JObj [("roots",arr JStr o.roots);("upTo",arr JStr o.up_to);
  ("findingDeltas",arr JInt o.finding_deltas)]
let whole : sample = {earlier=Whole;later=Half;cutoff=Whole;finding=Half}
let precise : sample = {earlier=Half;later=JustAfter;cutoff=NanosHalf;finding=JustAfter}
let spec : specification sample outcome = {
  title="phaseAtInstant";
  extent="An admitted inspection queried at a UTC cutoff in memory and through the SQLite phase scope";
  input={shape=record_of [("earlier",text.shape);("later",text.shape);("finding",text.shape);("cutoff",text.shape)] [];
    encode=(fun (x:sample) -> JObj [("earlier",JStr (utc x.earlier));("later",JStr (utc x.later));
      ("finding",JStr (utc x.finding));("cutoff",JStr (utc x.cutoff))])};
  output={shape=record_of [("memory",shape);("sqlite",shape)] [];
    encode=(fun o -> JObj [("memory",wire o.memory);("sqlite",wire o.sqlite)])};
  valid=valid;answer=answer;unique=unique;
  fixtures=[("millisecond-control",{whole with earlier=MillisZero;cutoff=MillisZero});
    ("whole-before-half",whole);
    ("half-includes-whole",{whole with finding=Whole;cutoff=Half});
    ("whole-equals-zero",{whole with finding=Whole;cutoff=MillisZero});
    ("nanosecond-after-half",precise);
    ("nanosecond-equality",{precise with finding=Half});
    ("nanosecond-control",{precise with earlier=NanosHalf;cutoff=Full})];
  controls=[
    ("one nanosecond is later",(answer precise).sqlite.finding_deltas = [] &&
      (answer precise).sqlite.up_to = [utc Half]);
    ("zero fraction has the same instant",nanos Whole = nanos MillisZero &&
      (answer {whole with finding=Whole;cutoff=MillisZero}).sqlite.finding_deltas = [1]);
    ("equal fractions cannot move into the next interval",nanos Half = nanos NanosHalf &&
      (answer {precise with finding=Half}).sqlite.finding_deltas = [1]);
    ("both roots returned when cutoff covers later",(answer {precise with earlier=NanosHalf;cutoff=Full}).memory.up_to =
      [utc JustAfter; utc NanosHalf])]
}
let laws : list (clause sample outcome) = [
  {requirement=Ears.r_6_1_1;enabled=(fun _ -> true);holds=latest;
   violate=(fun _ o -> {o with sqlite={o.sqlite with roots=[]}})};
  {requirement=Ears.r_6_1_12;enabled=(fun _ -> true);holds=through;
   violate=(fun _ o -> {o with sqlite={o.sqlite with finding_deltas=[-1]}})}
]
let complete (x:sample) (o:outcome) :
  Lemma (requires (clauses_hold laws x o)) (ensures (spec.valid x o)) = ()
let consistent (x:sample) :
  Lemma (ensures (clauses_hold laws x (answer x))) = ()
let projection = distinguish spec laws complete consistent
