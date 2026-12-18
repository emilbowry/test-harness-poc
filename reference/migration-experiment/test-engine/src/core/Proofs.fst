module Proofs
open Model
open TreeCheck
open Verdict
open Coverage

let errors_are_visible (r:raw) (c:counts) (e:expectation) :
  Lemma (requires error r)
        (ensures (add r c).passed == c.passed /\ (add r c).failed == c.failed /\
                 (add r c).errors == c.errors + 1 /\ not (same r e) /\
                 exit_status (add r c) == 2) =
  match r with | Passed | Failed | BuildError | RuntimeError | Missing | Blocked -> ()

let rec originals (xs:list entry) : Tot (list outcome) =
  match xs with | [] -> [] | h::t -> h.actual :: originals t

let rec independent (xs:list outcome) (es:list prediction) (fs:list prediction) :
  Lemma (ensures originals (compare_all xs es) == xs /\
                 overall_counts (compare_all xs es) == overall_counts (compare_all xs fs)) =
  match xs with | [] -> () | _::t -> independent t es fs

let rec receipt_outcomes (rs:list row) : Tot (list outcome) =
  match rs with | [] -> [] | h::t -> h.breakdown.actual :: receipt_outcomes t

let rec preserves_own_test (all xs:list entry) :
  Lemma (ensures receipt_outcomes (annotate all xs) == originals xs) =
  match xs with | [] -> () | _::t -> preserves_own_test all t

let rec slots (xs:list outcome) : Tot (list selection) =
  match xs with | [] -> [] | h::t -> h.selected :: slots t

let rec read_selected (s:selection) (os:list observation) :
  Lemma (ensures (read s os).selected == s) =
  match os with | [] -> () | _::tail -> read_selected s tail

let rec complete (plan:list selection) (os:list observation) :
  Lemma (ensures slots (resolve plan os) == plan) =
  match plan with
  | [] -> ()
  | s::t -> read_selected s os; complete t os

let rec occurrences (k:key) (xs:list key) : Tot nat =
  match xs with
  | [] -> 0
  | h::t -> (if h = k then 1 else 0) + occurrences k t

let rec exactly_once (k:key) (xs:list key) :
  Lemma (requires distinct xs)
        (ensures occurrences k xs == (if contains k xs then 1 else 0)) =
  match xs with | [] -> () | _::t -> exactly_once k t

let receipt_preserves_schedule (rev:string) (ss:list selection) (os:list observation)
                               (es fs:list prediction) (k:key) :
  Lemma (requires schedulable ss)
        (ensures (
          let a = compose rev ss os es in
          let b = compose rev ss os fs in
          let values = receipt_outcomes a.rows in
          values == resolve ss os /\ slots values == ss /\
          values == receipt_outcomes b.rows /\ a.overall == b.overall /\
          occurrences k (keys (slots values)) == (if contains k (keys ss) then 1 else 0))) =
  let resolved = resolve ss os in
  let xs = compare_all resolved es in
  let ys = compare_all resolved fs in
  complete ss os;
  independent resolved es fs;
  independent resolved fs es;
  preserves_own_test xs xs;
  preserves_own_test ys ys;
  exactly_once k (keys ss)

let cardinal (c:counts) = c.passed + c.failed + c.errors

let rec selected_descendants (k:key) (xs:list entry) : Tot (list entry) =
  match xs with
  | [] -> []
  | h::t ->
    let d = selected_descendants k t in
    let s = h.actual.selected in
    if s.identity.at_scope = k.at_scope && contains k.requirement_id s.ancestors
    then h::d else d

let count_one (r:raw) (c:counts) :
  Lemma (cardinal (add r c) == cardinal c + 1) =
  match r with | Passed | Failed | BuildError | RuntimeError | Missing | Blocked -> ()

let rec account_for_descendants (k:key) (xs:list entry) :
  Lemma (ensures (
    let ds = selected_descendants k xs in
    rollup k xs == overall_counts ds /\ cardinal (rollup k xs) == size ds)) =
  match xs with
  | [] -> ()
  | h::t -> account_for_descendants k t; count_one h.actual.result (rollup k t)

let rec count_all (xs:list entry) :
  Lemma (cardinal (overall_counts xs) == size xs) =
  match xs with | [] -> () | h::t -> count_all t; count_one h.actual.result (overall_counts t)

let rec no_smaller (n m:nat) (xs:list nat) :
  Lemma (requires consecutive n xs /\ m < n)
        (ensures not (contains m xs))
        (decreases xs) =
  match xs with | [] -> () | _::t -> no_smaller (n+1) m t

let rec unique_numbers (n:nat) (xs:list nat) :
  Lemma (requires consecutive n xs)
        (ensures distinct xs)
        (decreases xs) =
  match xs with
  | [] -> ()
  | _::t -> no_smaller (n+1) n t; unique_numbers (n+1) t

// The projection is the identity on positive suffixes. Equality of ordered
// lists plus uniqueness is the bijection, stronger than equal lengths alone.
let bijection (r:requirement) (i:pos) :
  Lemma (requires valid_item r)
        (ensures r.tests == 0 :: r.specialisations /\ distinct r.tests /\
                 distinct r.specialisations /\ size r.tests == size r.specialisations + 1 /\
                 contains i r.tests == contains i r.specialisations /\
                 not (contains 0 r.specialisations)) =
  no_smaller 1 0 r.specialisations;
  unique_numbers 1 r.specialisations

let rec unknown_present (xs:list sample) : Tot bool =
  match xs with
  | [] -> false
  | h::t -> (h.changed && h.measure = Unknown) || unknown_present t

let rec unknown_counted (xs:list sample) (adjust:bool) :
  Lemma (requires unknown_present xs)
        (ensures (tally (intersect adjust xs)).unknown > 0) =
  match xs with
  | [] -> ()
  | h::t ->
    if unknown_present t then unknown_counted t adjust else ();
    match h.measure with | Unknown | NonExecutable | Executable _ -> ()

let safe_gate (ok:bool) (threshold:nat) (xs:list sample) :
  Lemma (ensures (
    let report = evaluate ok threshold xs in
    let c = report.eligible in
    (not ok \/ unknown_present xs \/ c.unknown > 0 \/
     100 * c.hit < threshold * (c.hit + c.uncovered)) ==> not report.gate)) =
  if unknown_present xs then unknown_counted xs false else ()

let rec strip_exclusions (xs:list sample) : Tot (list sample) =
  match xs with
  | [] -> []
  | h::t -> { h with exclusion_request=None } :: strip_exclusions t

let rec raw_gaps (xs:list sample) : Tot nat =
  match xs with
  | [] -> 0
  | h::t -> (if h.changed && h.measure = Executable 0 then 1 else 0) + raw_gaps t

let rec exclusions_preserve_gaps (xs:list sample) :
  Lemma (ensures (
    let unfiltered = tally (intersect false xs) in
    unfiltered == tally (intersect true (strip_exclusions xs)) /\
    unfiltered.uncovered == raw_gaps xs)) =
  match xs with
  | [] -> ()
  | h::t -> exclusions_preserve_gaps t;
            match h.measure with | Unknown | NonExecutable | Executable _ -> ()

let only_assertions_fail (n:nat) :
  Lemma ((classify false n == Passed <==> n == 0) /\
         (classify false n == Failed <==> n == 10)) = ()

let pass_requires_completed_cases (s:selection) (n:nat) (log:string) :
  Lemma (ensures ((observe s n log).raw_result == Passed <==>
                  n == 0 /\ completed log > 0)) =
  only_assertions_fail n

let operational_error_never_matches (s:selection) (n:nat) (log:string) (e:expectation) :
  Lemma (requires n <> 0 /\ n <> 10)
        (ensures (let r = (observe s n log).raw_result in
                  error r /\ not (same r e))) =
  only_assertions_fail n

let all_unit_gates (stable has_data:bool) (jobs:list unit_job) (n:nat) (xs:list sample) :
  Lemma (requires (unit_status stable has_data jobs n xs).exit_code == 0)
        (ensures (
           let v = unit_status stable has_data jobs n xs in
           let c = v.report.eligible in
           stable /\ has_data /\ jobs <> [] /\ all_reported jobs /\
           (unit_counts jobs).failed == 0 /\ (unit_counts jobs).errors == 0 /\
           not (unknown_present xs) /\ 100 * c.hit >= n * (c.hit + c.uncovered))) =
  safe_gate (unit_status stable has_data jobs n xs).instrumented n xs
