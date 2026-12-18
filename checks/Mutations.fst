module Mutations

open Domain
open Tagged
open Submission
open Contrast
open LivePlan
open LiveJudge
open Judge
open Comparison
open FStar.List.Tot

let trial : list obligation = Elaborate.compile TrialSource.clauses
let short_spec : list obligation = Elaborate.compile TaggedSource.clauses

let edit_site (uid:string) : site = {
  uid = uid;
  parents = ["decide"];
  guard = Generate.Basic;
  owner = "form";
  arguments = [("argument","decide"); ("decision","decide"); ("edit","decide")];
  links = []
}

// Experiment 1: add an explicit requirement to clear completed status on edit.
let trial_clear : list obligation =
  { context = edit_site "clear-status"; law = ClearCompleted } :: trial

// Experiment 2: replace the 1..5 scalar gate with 1..6 scalars.
let rec set_gate_6 (xs:list obligation) : Tot (list obligation) =
  match xs with
  | [] -> []
  | h::t ->
    let h' = match h.law with
      | CountClean _ -> { h with law = CountClean 6 }
      | _ -> h in
    h' :: set_gate_6 t

let trial_6 : list obligation = set_gate_6 trial

// Experiment 3: lift raw-draft display preservation to all edits, including idle forms.
let trial_preserve_edit : list obligation =
  { context = edit_site "keep-edit"; law = PreserveEdit } :: trial

// Experiment 4: strip optional Where clause 4 (standalone sanitiser) or add a redundant clause.
let without_standalone : list obligation =
  filter (fun t -> t.law <> ObserveTrim) trial

let trial_redundant : list obligation =
  { context = { uid = "extra-unmodeled"; parents = []; guard = Generate.Basic;
                owner = "form"; arguments = []; links = [] };
    law = Deferred "unreferenced-note" } :: trial

// ---------------------------------------------------------------------------
// 1. Strict strengthening (A_{R'} \subsetneq A_R): clearing error after edit
// ---------------------------------------------------------------------------

let combine_pass (x y:verdict)
  : Lemma (LiveJudge.combine x y == Pass <==> (x == Pass /\ y == Pass)) = ()

let append_preserves_idle_membership (m:model)
  : Lemma (requires (not (occupied m)))
          (ensures (
            let ds = if mem Idle m.displays then m.displays else Idle :: m.displays in
            mem Idle ds /\ not (ds = [Waiting])))
  = ()

let rec clear_strengthens_steps (n:limit) (pe:bool) (m:model) (os:list sample)
  : Lemma (requires (replay_steps {limit=n; clear_on_edit=true; preserve_edit=pe} m os == Pass))
          (ensures (replay_steps {limit=n; clear_on_edit=false; preserve_edit=pe} m os == Pass))
          (decreases os)
  = match os with
    | [] -> ()
    | o::more ->
      let cfg1 = {limit=n; clear_on_edit=true; preserve_edit=pe} in
      let cfg0 = {limit=n; clear_on_edit=false; preserve_edit=pe} in
      match step_of o.instruction with
      | None -> ()
      | Some s ->
        let after1 = advance cfg1 m s o.posts in
        let after0 = advance cfg0 m s o.posts in
        (match s with
         | Append _ -> if not (occupied m) then append_preserves_idle_membership m else ()
         | _ -> ());
        assert (presentation n after1 o == Pass);
        assert (presentation n after0 o == Pass);
        assert (narrow after1 o.status == narrow after0 o.status);
        clear_strengthens_steps n pe (narrow after1 o.status) more

// Universal proof over all possible observation traces: every trace accepted by
// the clear-on-edit judge is accepted by the written trial judge.
let clear_on_edit_is_strict_inclusion (os:list sample)
  : Lemma (requires (judge_trace trial_clear os == Pass))
          (ensures (judge_trace trial os == Pass))
  = assert_norm (config_of trial_clear == Some {limit=5; clear_on_edit=true; preserve_edit=false});
    assert_norm (config_of trial == Some {limit=5; clear_on_edit=false; preserve_edit=false});
    match os with
    | [] -> ()
    | _::_ -> clear_strengthens_steps 5 false start os

let post_a : request = {
  verb = "POST"; path = "/entries"; mime = "application/json";
  replay_id = 1; body = Decoded [a]
}

let view_of (s:step) (d:text) (sub ret:bool) (st:notice) (ps:list request) : sample =
  { instruction = command s; draft = d; submit = sub; retry = ret; status = st; posts = ps }

// 5-step failure-then-edit scenario matching rows 31..37 of the live schedule.
let prefix_fail : list sample = [
  view_of Launch [] false false Idle [];
  view_of (Append [a]) [a] true false Idle [];
  view_of Send [a] false false Waiting [post_a];
  view_of (Release WrongShape) [a] true true Failed []
]

let trace_cleared : list sample =
  prefix_fail @ [view_of (Append [b]) [a;b] true false Idle []]

let trace_retained_error : list sample =
  prefix_fail @ [view_of (Append [b]) [a;b] true false Failed []]

let trace_stale_retry : list sample =
  prefix_fail @ [view_of (Append [b]) [a;b] true true Idle []]

let trace_resurrected_error : list sample =
  trace_cleared @ [view_of Look [a;b] true false Failed []]

let experiment_1_clear_error () : Lemma True =
  // Non-vacuity: cleared presentation passes both judges.
  assert_norm (judge_trace trial trace_cleared == Pass);
  assert_norm (judge_trace trial_clear trace_cleared == Pass);
  // Distinguishing witness in A_R \ A_{R'}: retained error passes R, fails R'.
  assert_norm (judge_trace trial trace_retained_error == Pass);
  assert_norm (judge_trace trial_clear trace_retained_error == Fail);
  // Preserved forbidden boundary: stale Retry fails both judges.
  assert_norm (judge_trace trial trace_stale_retry == Fail);
  assert_norm (judge_trace trial_clear trace_stale_retry == Fail);
  // Monotonicity after clearing: once cleared on edit, an idle frame cannot re-show Failed.
  assert_norm (judge_trace trial trace_resurrected_error == Fail);
  assert_norm (judge_trace trial_clear trace_resurrected_error == Fail)

// ---------------------------------------------------------------------------
// 2. Changed decision (A_5 \perp A_6) & applicability shift: bound 5 -> 6
// ---------------------------------------------------------------------------

// General theorem for any two bounds n1 < n2: eligibility is specified with
// "exactly when", so increasing the bound is incomparable (never a weakening).
let bound_increase_incomparable (n1:limit) (n2:limit{n1 < n2})
  : Lemma (
      let witness_text = Variables.copies n2 a in
      let rev : revision = { form_id = 1; edit_id = 1; spelling = witness_text } in
      let rev_ok : revision = { form_id = 1; edit_id = 1; spelling = [a] } in
      let yes : option (option decision) = Some (Some { for_form = 1; for_edit = 1; eligible = true }) in
      let no  : option (option decision) = Some (Some { for_form = 1; for_edit = 1; eligible = false }) in
      check rev_ok (CountClean n1) yes == Pass /\
      check rev_ok (CountClean n2) yes == Pass /\
      check rev (CountClean n1) no == Pass /\
      check rev (CountClean n2) no == Fail /\
      check rev (CountClean n1) yes == Fail /\
      check rev (CountClean n2) yes == Pass)
  = let rec len_copies (k:nat) (c:scalar)
      : Lemma (ensures (length (Variables.copies k c) == k /\ skip_spaces (Variables.copies k a) == Variables.copies k a))
              (decreases k)
      = if k = 0 then () else len_copies (k - 1) c in
    let rec rev_copies (k:nat)
      : Lemma (ensures (rev (Variables.copies k a) == Variables.copies k a))
              (decreases k)
      = len_copies k a;
        if k = 0 then ()
        else (
          let rest = Variables.copies (k - 1) a in
          rev_copies (k - 1);
          FStar.List.Tot.Properties.rev_append [a] rest;
          let rec snoc_a (m:nat)
            : Lemma (ensures (Variables.copies m a @ [a] == a :: Variables.copies m a))
                    (decreases m)
            = if m = 0 then () else snoc_a (m - 1) in
          snoc_a (k - 1)) in
    len_copies n2 a;
    rev_copies n2;
    len_copies 1 a;
    rev_copies 1

let six_chars : text = abcde @ [102]
let padded_six : text = blanks @ six_chars

let post_six : request = {
  verb = "POST"; path = "/entries"; mime = "application/json";
  replay_id = 1; body = Decoded six_chars
}

// Shared command history [Launch; Append "   abcdef"; Send] evaluated by both
// judges: under n=5 Submit is blocked (0 requests); under n=6 Submit dispatches.
let trace_six_blocked : list sample = [
  view_of Launch [] false false Idle [];
  view_of (Append padded_six) padded_six false false Idle [];
  view_of Send padded_six false false Idle []
]

let trace_six_dispatched : list sample = [
  view_of Launch [] false false Idle [];
  view_of (Append padded_six) padded_six true false Idle [];
  view_of Send padded_six false false Waiting [post_six]
]

let trace_one_shared : list sample = [
  view_of Launch [] false false Idle [];
  view_of (Append [a]) [a] true false Idle [];
  view_of Send [a] false false Waiting [post_a]
]

let pool_bound_5_6 : list (list sample) =
  [trace_one_shared; trace_six_blocked; trace_six_dispatched]

let experiment_2_bound_5_to_6 () : Lemma True =
  bound_increase_incomparable 5 6;
  assert_norm (judge_trace trial trace_one_shared == Pass);
  assert_norm (judge_trace trial_6 trace_one_shared == Pass);
  assert_norm (judge_trace trial trace_six_blocked == Pass);
  assert_norm (judge_trace trial_6 trace_six_blocked == Fail);
  assert_norm (judge_trace trial trace_six_dispatched == Fail);
  assert_norm (judge_trace trial_6 trace_six_dispatched == Pass);
  assert_norm (check_sample ChangedDecision (judge_trace trial) (judge_trace trial_6) pool_bound_5_6 == Pass);
  // Claiming strict weakening for an "exactly when" bound increase is refuted by trace_six_blocked.
  assert_norm (check_sample StrictlyWeaker (judge_trace trial) (judge_trace trial_6) pool_bound_5_6 == Fail)

// ---------------------------------------------------------------------------
// 3. Strict weakening (A_{R_all} \subsetneq A_R): narrowing edit preservation
// ---------------------------------------------------------------------------

let weaker_draft_model (m0 m1:model) : prop =
  m0.current == m1.current /\
  m0.submitted == m1.submitted /\
  m0.displays == m1.displays /\
  m0.recoverable == m1.recoverable /\
  m0.key == m1.key /\
  m0.seen == m1.seen /\
  (m0.draft_required ==> m1.draft_required)

let rec preserve_edit_strengthens_steps (n:limit) (ce:bool) (m0 m1:model) (os:list sample)
  : Lemma (requires (weaker_draft_model m0 m1 /\
                     replay_steps {limit=n; clear_on_edit=ce; preserve_edit=true} m1 os == Pass))
          (ensures (replay_steps {limit=n; clear_on_edit=ce; preserve_edit=false} m0 os == Pass))
          (decreases os)
  = match os with
    | [] -> ()
    | o::more ->
      let cfg0 = {limit=n; clear_on_edit=ce; preserve_edit=false} in
      let cfg1 = {limit=n; clear_on_edit=ce; preserve_edit=true} in
      match step_of o.instruction with
      | None -> ()
      | Some s ->
        let after0 = advance cfg0 m0 s o.posts in
        let after1 = advance cfg1 m1 s o.posts in
        assert (effects n m0 s o.posts == effects n m1 s o.posts);
        assert (weaker_draft_model after0 after1);
        assert (presentation n after1 o == Pass);
        assert (presentation n after0 o == Pass);
        preserve_edit_strengthens_steps n ce (narrow after0 o.status) (narrow after1 o.status) more

let written_trial_weakens_idle_edit_display (os:list sample)
  : Lemma (requires (judge_trace trial_preserve_edit os == Pass))
          (ensures (judge_trace trial os == Pass))
  = assert_norm (config_of trial_preserve_edit == Some {limit=5; clear_on_edit=false; preserve_edit=true});
    assert_norm (config_of trial == Some {limit=5; clear_on_edit=false; preserve_edit=false});
    match os with
    | [] -> ()
    | _::_ -> preserve_edit_strengthens_steps 5 false start start os

let trace_idle_trimmed_overlong : list sample = [
  view_of Launch [] false false Idle [];
  view_of (Append padded_six) six_chars false false Idle [];
  view_of Again six_chars false false Idle []
]

let padded_a : text = padded [a]

let trace_fail_trimmed : list sample = [
  view_of Launch [] false false Idle [];
  view_of (Append padded_a) padded_a true false Idle [];
  view_of Send padded_a false false Waiting [post_a];
  view_of (Release Unavailable) [a] true true Failed []
]

let experiment_3_idle_draft_scope () : Lemma True =
  // Witness in A_trial \ A_{trial_preserve_edit}: unsubmitted idle overlong edit drops spaces.
  assert_norm (judge_trace trial trace_idle_trimmed_overlong == Pass);
  assert_norm (judge_trace trial_preserve_edit trace_idle_trimmed_overlong == Fail);
  // Active recovery scope (clause 3) still rejects lost spaces in both specifications.
  assert_norm (judge_trace trial trace_fail_trimmed == Fail);
  assert_norm (judge_trace trial_preserve_edit trace_fail_trimmed == Fail)

// ---------------------------------------------------------------------------
// 4. Equivalent reformulations & standalone/unresolved boundary checks
// ---------------------------------------------------------------------------

// Universal equivalence across all revisions and observations (explains why a
// finite sample search returns Unresolved without a distinguishing witness).
let short_and_trial_gate_equivalent (e:revision) (o:option (option decision))
  : Lemma (match gate short_spec, gate trial with
           | Some n1, Some n2 -> check e (CountClean n1) o == check e (CountClean n2) o
           | _ -> False)
  = assert_norm (gate short_spec == Some 5 /\ gate trial == Some 5)

let redundant_clause_trace_equivalent (os:list sample)
  : Lemma (judge_trace trial_redundant os == judge_trace trial os)
  = assert_norm (config_of trial_redundant == config_of trial)

let optional_standalone_leaves_ui_trace_intact (os:list sample)
  : Lemma (LivePlan.ready without_standalone /\
           judge_trace without_standalone os == judge_trace trial os)
  = assert_norm (LivePlan.ready without_standalone /\
                 config_of without_standalone == config_of trial)

let sanitiser_only : list obligation = filter (fun t -> t.law = ObserveTrim) trial

let call_overlong : call = {
  raw = six_chars;
  returned = six_chars;
  repeated = six_chars;
  allowed = true
}

let trace_unknown_status : list sample =
  prefix_fail @ [view_of (Append [b]) [a;b] true false Unknown []]

let trace_unknown_with_bad_post : list sample =
  prefix_fail @ [view_of (Append [b]) [a;b] true false Unknown [post_a]]

let pool_clear : list (list sample) =
  [trace_cleared; trace_retained_error; trace_stale_retry]

let unresolved_and_standalone_boundaries () : Lemma True =
  // Finite search on an equivalent mutation stays Unresolved; redundant_clause_trace_equivalent proves equality.
  assert_norm (check_sample Equivalent (judge_trace trial) (judge_trace trial_redundant) pool_clear == Unresolved);
  // Standalone sanitiser alone ignores form eligibility booleans on overlong strings.
  assert_norm (exports true None [six_chars] [call_overlong] == Pass);
  assert_norm (exports true (Some 5) [six_chars] [call_overlong] == Fail);
  assert_norm (Some? (named ObserveTrim sanitiser_only));
  // Unmapped UI status yields Unresolved (distinct from Fail), unless an effect also fails.
  assert_norm (judge_trace trial trace_unknown_status == Unresolved);
  assert_norm (judge_trace trial trace_unknown_with_bad_post == Fail)
