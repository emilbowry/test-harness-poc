module Settings.Test

module L = FStar.List.Tot
open FStar.List.Tot
open Settings.Law
open Conformance

(* Build one interaction history for each view. Each enabled subordinate
   switch may be flipped once from the default. With Options off only the
   independent online preference survives. Histories are newest first. *)
let rec choices (actions:list settings_action) : Tot (list (list settings_action)) =
  match actions with
  | [] -> [[CanaryChanged true]]
  | a::tail ->
    let paths = choices tail in paths @ L.map (fun path -> a::path) paths

let preferences = [[]; [CanaryChanged false; IncludesOnlineCompletedChanged false;
                        CanaryChanged true]] @
  choices [ShowsProjectSelectionChanged true; ShowsCompletedWorkflowsChanged true;
           OffersCostsChanged true; IncludesOnlineCompletedChanged false]

let paths = L.concatMap (fun path ->
  [path; SignOutTapped::path; SignOutConfirmed::SignOutTapped::path]) preferences

let views = L.map view paths
let rec distinct_views (xs:list settings_state) : Tot bool =
  match xs with
  | [] -> true
  | s::rest -> not (L.mem s rest) && distinct_views rest

let next (path:list settings_action) =
  L.map (fun a -> a::path) (offered (view path))
let interactions = [] :: L.concatMap next paths

(* Only an admitted history can cross the boundary. The control below also
   fails generation if a supplied history would have to be discarded. *)
let accept (path:list settings_action) : list history =
  if admitted path then [path] else []

let json_of_state (s:settings_state) : Tot json =
  JObj [
    ("canaryEnabled",                    JBool s.canary_enabled);
    ("showsProjectSelection",            JBool s.shows_project_selection);
    ("showsCompletedWorkflows",          JBool s.shows_completed_workflows);
    ("offersCosts",                      JBool s.offers_costs);
    ("includesOnlineCompletedWorkflows", JBool s.includes_online_completed_workflows);
    ("isConfirmingSignOut",              JBool s.is_confirming_sign_out);
    ("isSigningOut",                     JBool s.is_signing_out);
  ]

let action_payload (a:settings_action) : Tot (string * option bool) =
  match a with
  | CanaryChanged b                  -> ("canaryChanged", Some b)
  | ShowsProjectSelectionChanged b   -> ("showsProjectSelectionChanged", Some b)
  | ShowsCompletedWorkflowsChanged b -> ("showsCompletedWorkflowsChanged", Some b)
  | OffersCostsChanged b             -> ("offersCostsChanged", Some b)
  | IncludesOnlineCompletedChanged b -> ("includesOnlineCompletedWorkflowsChanged", Some b)
  | SignOutTapped                    -> ("signOutTapped", None)
  | SignOutConfirmed                 -> ("signOutConfirmed", None)
  | SignOutCancelled                 -> ("signOutCancelled", None)

let bit (b:bool) : Tot string = if b then "1" else "0"

let state_key (s:settings_state) : Tot string =
  bit s.canary_enabled ^ bit s.shows_project_selection ^
  bit s.shows_completed_workflows ^ bit s.offers_costs ^
  bit s.includes_online_completed_workflows ^ bit s.is_confirming_sign_out ^
  bit s.is_signing_out

let json_of_response (r:response) : Tot json =
  JObj [
    ("state", json_of_state r.state);
    ("showsProjectStage", JBool r.shows_project_stage);
    ("presentsCompletedWorkflows", JBool r.presents_completed_workflows);
    ("offersCostsEnabled", JBool r.offers_costs_enabled);
    ("usesDispatchCompletionScope", JBool r.uses_dispatch_completion_scope);
    ("signOutRequested", JBool r.sign_out_requested)
  ]

let encode_action (a:settings_action) =
  let (tag,v) = action_payload a in
  JObj [("action",JStr tag); ("value",(match v with None -> JNull | Some b -> JBool b))]

let fixture (h:history) : string * history =
  let id = match replay h with
    | Initialize -> "initialize"
    | Step s a ->
      let (tag,v) = action_payload a in
      let suffix = match v with None -> "" | Some b -> "-" ^ bit b in
      state_key s ^ "-" ^ tag ^ suffix in
  (id,h)
let cases : list (string * history) = L.map #history fixture (L.concatMap #(list settings_action) #history accept interactions)

let profile = record_of [
  ("canaryEnabled",boolean.shape); ("showsProjectSelection",boolean.shape);
  ("showsCompletedWorkflows",boolean.shape); ("offersCosts",boolean.shape);
  ("includesOnlineCompletedWorkflows",boolean.shape);
  ("isConfirmingSignOut",boolean.shape); ("isSigningOut",boolean.shape)] []

let initial (h:history) = replay h = Initialize
let always (_:history) = true
let step (test:settings_state -> settings_action -> Tot bool) (h:history) =
  match replay h with Initialize -> false | Step s a -> test s a
let options = step (fun _ a -> match a with CanaryChanged _ -> true | _ -> false)
let reveal (h:history) = match h with
  | CanaryChanged true::previous -> not (L.mem (CanaryChanged true) previous)
  | _ -> false
let off = step (fun _ a -> a = CanaryChanged false)
let subordinate = step (fun _ a -> match a with
  | ShowsProjectSelectionChanged _ | ShowsCompletedWorkflowsChanged _
  | OffersCostsChanged _ | IncludesOnlineCompletedChanged _ -> true
  | _ -> false)
let confirmed = step (fun _ a -> a = SignOutConfirmed)
let cancelled = step (fun _ a -> a = SignOutCancelled)

let verified (h:history) : r:response{Settings.Law.valid h r} =
  consistent h; witness h

let spec : specification history response = {
  title="settings"; extent="Initialisation and every offered action from all 54 reachable Settings views";
  input={shape=record_of [("history",array_of (record_of [("action",text.shape);
                          ("value",one_of [boolean.shape;JStr "null"])] []))] [];
         encode=(fun (h:history) -> JObj [("history",arr encode_action (L.rev h))])};
  output={shape=record_of [("state",profile);("showsProjectStage",boolean.shape);
    ("presentsCompletedWorkflows",boolean.shape);("offersCostsEnabled",boolean.shape);
    ("usesDispatchCompletionScope",boolean.shape);("signOutRequested",boolean.shape)] [];encode=json_of_response};
  valid=Settings.Law.valid; answer=verified; unique=Settings.Law.unique; fixtures=cases;
  controls=[
    ("54 reachable views", L.length views = 54 && distinct_views views && L.for_all admitted paths);
    ("initialisation and all offered actions", L.length cases = 219 && L.for_all admitted interactions);
    ("closed under every offered action", L.for_all (fun h -> L.mem (view h) views) interactions);
    ("online choice survives reset", not (view [CanaryChanged true; CanaryChanged false;
       IncludesOnlineCompletedChanged false; CanaryChanged true]).includes_online_completed_workflows);
    ("confirmation requests sign-out", (answer (replay [SignOutConfirmed;SignOutTapped])).sign_out_requested);
    ("cancellation returns to idle", view [SignOutCancelled;SignOutTapped] = initial_profile)
  ]
}

(* The first disclosure and a later restoration have different obligations.
   Partition overlapping guards at the action that owns the value. Probes
   on stored preferences recompute dependent gates so they isolate one rule. *)
let prior (h:history) = match replay h with Initialize -> initial_profile | Step s _ -> s
let on_again (h:history) = step (fun _ a -> a = CanaryChanged true) h && not (reveal h)
let flip (change:settings_state -> Tot settings_state) (_:history) (o:response) =
  observe (change o.state) o.sign_out_requested
let project_switch = flip (fun s -> {s with shows_project_selection=not s.shows_project_selection})
let completed_switch = flip (fun s -> {s with shows_completed_workflows=not s.shows_completed_workflows})
let costs_switch = flip (fun s -> {s with offers_costs=not s.offers_costs})
let history_switch = flip (fun s -> {s with includes_online_completed_workflows=not s.includes_online_completed_workflows})
let prompt = flip (fun s -> {s with is_confirming_sign_out=not s.is_confirming_sign_out})
let progress = flip (fun s -> {s with is_signing_out=not s.is_signing_out})
let event (_:history) (o:response) = {o with sign_out_requested=not o.sign_out_requested}
let switched = flip (fun s -> {s with canary_enabled=not s.canary_enabled})
let selected (h:history) (o:response) = match replay h with
  | Step _ (ShowsProjectSelectionChanged v) -> o.state.shows_project_selection = v
  | Step _ (ShowsCompletedWorkflowsChanged v) -> o.state.shows_completed_workflows = v
  | Step _ (OffersCostsChanged v) -> o.state.offers_costs = v
  | Step _ (IncludesOnlineCompletedChanged v) -> o.state.includes_online_completed_workflows = v
  | _ -> false
let changed (h:history) (o:response) = match replay h with
  | Step _ (ShowsProjectSelectionChanged _) -> project_switch h o
  | Step _ (ShowsCompletedWorkflowsChanged _) -> completed_switch h o
  | Step _ (OffersCostsChanged _) -> costs_switch h o
  | _ -> history_switch h o

let unchanged (h:history) (o:response) =
  let t = o.state in
  match replay h with
  | Initialize -> true
  | Step s a ->
    (CanaryChanged? a || t.canary_enabled = s.canary_enabled) &&
    (CanaryChanged? a || ShowsProjectSelectionChanged? a || t.shows_project_selection = s.shows_project_selection) &&
    (CanaryChanged? a || ShowsCompletedWorkflowsChanged? a || t.shows_completed_workflows = s.shows_completed_workflows) &&
    (CanaryChanged? a || OffersCostsChanged? a || t.offers_costs = s.offers_costs) &&
    (a = CanaryChanged true || IncludesOnlineCompletedChanged? a ||
      t.includes_online_completed_workflows = s.includes_online_completed_workflows) &&
    (a = SignOutTapped || a = SignOutCancelled || a = SignOutConfirmed ||
      t.is_confirming_sign_out = s.is_confirming_sign_out) &&
    (a = SignOutCancelled || a = SignOutConfirmed || s.is_signing_out || not t.is_signing_out) &&
    o.uses_dispatch_completion_scope
let unrequested (h:history) (o:response) = if options h then prompt h o else switched h o
let own (requirement:rule) (enabled:history -> Tot bool) (holds:history -> response -> Tot bool)
    (violate:history -> response -> Tot response) : clause history response = {requirement;enabled;holds;violate}
let laws = [
  own Ears.r_1_1_1 initial (fun _ o -> not o.state.canary_enabled && not o.state.shows_project_selection &&
    not o.state.shows_completed_workflows && not o.state.offers_costs && o.state.includes_online_completed_workflows &&
    o.uses_dispatch_completion_scope) switched;
  own Ears.r_1_1_2 reveal (fun h o -> not o.state.shows_project_selection && not (prior h).shows_project_selection) project_switch;
  own Ears.r_1_1_3 reveal (fun h o -> not o.state.shows_completed_workflows && not (prior h).shows_completed_workflows) completed_switch;
  own Ears.r_1_1_4 reveal (fun h o -> not o.state.offers_costs && not (prior h).offers_costs) costs_switch;
  own Ears.r_1_1_5 reveal (fun h o -> o.state.includes_online_completed_workflows &&
    (prior h).includes_online_completed_workflows) history_switch;
  own Ears.r_1_1_6 initial (fun _ o -> not o.state.is_confirming_sign_out) prompt;
  own Ears.r_1_1_7 initial (fun _ o -> not o.state.is_signing_out) progress;
  own Ears.r_1_1_8 options (fun h o -> step (fun _ a -> a = CanaryChanged o.state.canary_enabled) h) switched;
  own Ears.r_1_1_9 off (fun _ o -> not o.state.shows_project_selection) project_switch;
  own Ears.r_1_1_10 off (fun _ o -> not o.state.shows_completed_workflows) completed_switch;
  own Ears.r_1_1_11 off (fun _ o -> not o.state.offers_costs) costs_switch;
  own Ears.r_1_1_12 on_again (fun h o -> o.state.includes_online_completed_workflows =
    (prior h).includes_online_completed_workflows) history_switch;
  own Ears.r_1_1_13 subordinate selected changed;
  own Ears.r_1_1_14 always (fun _ o -> o.shows_project_stage = (o.state.canary_enabled && o.state.shows_project_selection))
    (fun _ o -> {o with shows_project_stage=not o.shows_project_stage});
  own Ears.r_1_1_15 always (fun _ o -> o.presents_completed_workflows = (o.state.canary_enabled && o.state.shows_completed_workflows))
    (fun _ o -> {o with presents_completed_workflows=not o.presents_completed_workflows});
  own Ears.r_1_1_16 always (fun _ o -> o.offers_costs_enabled = (o.state.canary_enabled && o.state.offers_costs))
    (fun _ o -> {o with offers_costs_enabled=not o.offers_costs_enabled});
  own Ears.r_1_1_17 on_again (fun h o ->
    not o.state.shows_project_selection && not o.state.shows_completed_workflows && not o.state.offers_costs &&
    not (prior h).shows_project_selection && not (prior h).shows_completed_workflows && not (prior h).offers_costs) project_switch;
  own Ears.r_1_1_18 (step (fun _ a -> a = SignOutTapped)) (fun _ o -> o.state.is_confirming_sign_out) prompt;
  own Ears.r_1_1_19 cancelled (fun _ o -> not o.state.is_confirming_sign_out) prompt;
  own Ears.r_1_1_20 confirmed (fun _ o -> not o.state.is_confirming_sign_out) prompt;
  own Ears.r_1_1_21 confirmed (fun _ o -> o.state.is_signing_out) progress;
  own Ears.r_1_1_22 confirmed (fun _ o -> o.sign_out_requested) event;
  own Ears.r_1_1_23 cancelled (fun h o -> not o.state.is_signing_out && not (prior h).is_signing_out) progress;
  own Ears.r_1_1_24 (step (fun s _ -> s.is_signing_out)) (fun _ o -> o.state.is_signing_out) progress;
  own Ears.r_1_1_25 (fun h -> not (initial h)) unchanged unrequested;
  own Ears.r_1_1_26 (fun h -> not (confirmed h)) (fun _ o -> not o.sign_out_requested) event]

module T = FStar.Tactics
let lemma_offered_cases (s:settings_state) (a:settings_action)
  : Lemma (requires (L.mem a (offered s)))
          (ensures (
            (s.is_confirming_sign_out ==> (a == SignOutConfirmed \/ a == SignOutCancelled)) /\
            (not s.is_confirming_sign_out ==> (
              a == CanaryChanged (not s.canary_enabled) \/
              (s.canary_enabled /\ (
                a == ShowsProjectSelectionChanged (not s.shows_project_selection) \/
                a == ShowsCompletedWorkflowsChanged (not s.shows_completed_workflows) \/
                a == OffersCostsChanged (not s.offers_costs) \/
                a == IncludesOnlineCompletedChanged (not s.includes_online_completed_workflows))) \/
              (not s.is_signing_out /\ a == SignOutTapped))))) =
  assert (L.mem a (offered s) ==> (
    (s.is_confirming_sign_out ==> (a == SignOutConfirmed \/ a == SignOutCancelled)) /\
    (not s.is_confirming_sign_out ==> (
      a == CanaryChanged (not s.canary_enabled) \/
      (s.canary_enabled /\ (
        a == ShowsProjectSelectionChanged (not s.shows_project_selection) \/
        a == ShowsCompletedWorkflowsChanged (not s.shows_completed_workflows) \/
        a == OffersCostsChanged (not s.offers_costs) \/
        a == IncludesOnlineCompletedChanged (not s.includes_online_completed_workflows))) \/
      (not s.is_signing_out /\ a == SignOutTapped))))) by
    (T.norm [iota;zeta;delta_only [`%offered;`%L.append;`%L.mem]]; T.smt ())

let rec lemma_admitted_invariants (h:list settings_action)
  : Lemma (requires (admitted h))
          (ensures (let s = view h in
            (not s.canary_enabled ==>
              (not s.shows_project_selection /\ not s.shows_completed_workflows /\ not s.offers_costs)) /\
            (not (L.mem (CanaryChanged true) h) ==>
              (not s.canary_enabled /\ not s.shows_project_selection /\ not s.shows_completed_workflows /\
               not s.offers_costs /\ s.includes_online_completed_workflows)) /\
            (s.is_confirming_sign_out ==> not s.is_signing_out)))
          (decreases h) =
  match h with
  | [] -> ()
  | a::prev ->
    lemma_admitted_invariants prev;
    lemma_offered_cases (view prev) a

let complete (h:history) (v:response) : Lemma (requires (clauses_hold laws h v)) (ensures (valid h v)) =
  expand_tests laws h v;
  assert (each_test laws h v ==> valid h v) by
    (T.norm [iota;zeta;delta_only [`%laws;`%own;`%each_test;`%enabled_test;`%on_again;`%options;`%step;
       `%prior;`%subordinate;`%cancelled;`%confirmed;`%initial;`%always;`%off;`%selected;`%unchanged]];
     T.smt ()); ()

let consistent_laws (h:history) : Lemma (ensures (clauses_hold laws h (verified h))) =
  let o = verified h in
  expand_tests laws h o;
  match h with
  | [] ->
    assert (replay h == Initialize);
    assert (satisfies Initialize o);
    assert (each_test laws h o) by
      (T.norm [iota;zeta;delta_only [`%laws;`%own;`%each_test;`%enabled_test;`%on_again;`%options;`%step;
         `%prior;`%subordinate;`%cancelled;`%confirmed;`%initial;`%always;`%off;`%selected;`%unchanged;`%reveal]];
       T.smt ())
  | a::prev ->
    lemma_admitted_invariants prev;
    lemma_offered_cases (view prev) a;
    assert (replay h == Step (view prev) a);
    assert (satisfies (Step (view prev) a) o);
    assert (each_test laws h o) by
      (T.norm [iota;zeta;delta_only [`%laws;`%own;`%each_test;`%enabled_test;`%on_again;`%options;`%step;
         `%prior;`%subordinate;`%cancelled;`%confirmed;`%initial;`%always;`%off;`%selected;`%unchanged;`%reveal]];
       T.smt ())

let operation = distinguish spec laws complete consistent_laws
