module TaggedChecks

open Tagged
open Domain
open Submission
open Contrast
open Judge
open FStar.List.Tot

let spec = Elaborate.compile TaggedSource.clauses

let read_back (c:sentence) : bool =
  let t = Elaborate.interpret c in
  match t.law with
  | Deferred _ -> Readback.recover t = None
  | _ -> Readback.recover t = Some c

let elaborate_readback (c:sentence) : Lemma (read_back c) = ()

let readback_elaborate (t:obligation)
  : Lemma (match Readback.recover t with
           | None -> True
           | Some c -> Elaborate.interpret c == t) = ()

let check_source () : Lemma True =
  assert_norm (for_all read_back TaggedSource.clauses)

// Use the independent comparison in chapter 3 as a check on both versions.
let hello : text = [0x68;0x65;0x6c;0x6c;0x6f]
let abcd : text = [a;b;0x63;0x64]
let seven : list text =
  [[]; [space;space;space]; padded hello; abcd @ [0x1f600];
   abcd @ [0x65;0x301]; abcd @ [0xe9]; [0xa0;a;0xa0]]

let decision_checks () : Lemma True =
  assert_norm (decisions spec seven == Some [false;false;true;true;false;true;true]);
  // Deliberate mutation: count raw scalars. Exactly two answers must change.
  assert_norm (map (fun x -> length x > 0 && length x <= 5) seven ==
               [false;true;false;true;false;true;true])

let e : revision = {form_id=1; edit_id=1; spelling=padded [a]}
let wrong : decision = {for_form=1; for_edit=2; eligible=true}
let interval_1 : interval = {interval_form=1; opened=1; released=4}
let second : press = {on_form=1; instant=2; additional=Some 1}

let shared_bindings () : Lemma True =
  assert_norm (check e RequireDecision None == Unresolved);
  assert_norm (check e RequireDecision (Some (None <: option decision)) == Fail);
  assert_norm (check e (CountClean 5) (Some (Some wrong)) == Fail);
  assert_norm (check e (CountClean 5) (Some (Some ({wrong with for_edit=1}))) == Pass);
  assert_norm (recovery e e true (Some [a]) == Fail);
  assert_norm (recovery e ({e with edit_id=2}) true (Some [a]) == Outside);
  assert_norm (pending_checks e interval_1 [Some false] [second] == ([Fail], [Fail]));
  assert_norm (pending_checks e interval_1 [Some true] [] == ([Pass], []));
  assert_norm (pending_checks e interval_1 [None] [second; {second with instant=4};
               {second with on_form=2}; {second with additional=None}] ==
               ([Unresolved], [Fail; Outside; Outside; Unresolved]))

// Held constant across two exact checks, any decoded field loses at least
// one of two distinct required values. The revision is fixed before reception.
let constant_detected (x y:revision) (c:text)
  : Lemma (requires (trim x.spelling <> trim y.spelling))
          (ensures (check x ExactPayload (Some (Decoded c)) == Fail \/
                    check y ExactPayload (Some (Decoded c)) == Fail)) = ()

let trial = Elaborate.compile TrialSource.clauses

let planned (t:obligation) =
  match t.law with | Deferred _ -> false | _ -> true

let checked_slice () : Lemma True =
  assert_norm (length spec == 8);
  assert_norm (length (filter planned spec) == 8);
  assert_norm (length trial == 35);
  assert_norm (length (filter planned trial) == 10);
  assert_norm (for_all read_back TrialSource.clauses);
  assert_norm (decisions trial seven == decisions spec seven);
  assert_norm (pairs spec [[a];[b]] == []);
  assert_norm (pairs trial [[a];[b]] ==
      [(padded [a],[a]); (padded [a],padded [b]); (padded [b],[b]); (padded [b],padded [a])]);
  assert_norm (exchange e true None == (Unresolved, []));
  assert_norm (exchange e true (Some []) == (Fail, []));
  assert_norm (exchange e false (Some []) == (Pass, []));
  assert_norm (exchange e true (Some [Malformed]) == (Pass, [Fail]));
  assert_norm (exchange e true (Some [Decoded [b]]) == (Pass, [Fail]));
  assert_norm (exchange e true (Some [Decoded [a]; Decoded [a]]) == (Fail, [Pass;Pass]))

let orders = Contrast.schedules trial
let blocked (xs:history) = precedes Press Publish xs
let differs (candidate:history -> Tot bool) =
  length (filter (fun xs -> blocked xs <> candidate xs) orders)

let timing () : Lemma True =
  assert_norm (Contrast.schedules spec == []);
  assert_norm (length orders == 15);
  assert_norm (length (filter blocked orders) == 12);
  assert_norm (differs (fun xs -> precedes Render Press xs && blocked xs) == 6);
  assert_norm (differs (fun xs -> precedes Receive Press xs && blocked xs) == 4);
  assert_norm (differs (precedes Press Deliver) == 4)

let exact_field (rev:revision) (y:text)
  : Lemma ((check rev ExactPayload (Some (Decoded y)) == Pass) <==>
           (y == trim rev.spelling)) = ()

// The same input supplied to a call and to an edit has two observation sites.
let transformation () : Lemma True =
  assert_norm (check e ObserveTrim (Some (Some [a])) == Pass);
  assert_norm (check e ObserveTrim (Some (Some e.spelling)) == Fail);
  assert_norm (check e ObserveTrim (Some (None <: option text)) == Fail);
  assert_norm (check e ObserveTrim None == Unresolved)

let live_profile () : Lemma True =
  assert_norm (LivePlan.ready trial);
  assert_norm (length (LivePlan.inputs trial) == 29);
  assert_norm (length (LivePlan.schedule trial) == 48)
