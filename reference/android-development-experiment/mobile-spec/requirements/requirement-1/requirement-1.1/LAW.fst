module Settings.Law

(* 1.1. Each input is a history of actions offered by Settings, starting
   with a fresh workspace. A profile describes the preferences and prompt
   visible to the worker or other features. Nothing supplies a profile to
   the application. The parent owns network sign-out and disposal. *)

type settings_state = {
  canary_enabled                      : bool;
  shows_project_selection             : bool;
  shows_completed_workflows           : bool;
  offers_costs                        : bool;
  includes_online_completed_workflows : bool;
  is_confirming_sign_out              : bool;
  is_signing_out                      : bool;
}

type settings_action =
  | CanaryChanged                  : enabled:bool -> settings_action
  | ShowsProjectSelectionChanged   : enabled:bool -> settings_action
  | ShowsCompletedWorkflowsChanged : enabled:bool -> settings_action
  | OffersCostsChanged             : enabled:bool -> settings_action
  | IncludesOnlineCompletedChanged : enabled:bool -> settings_action
  | SignOutTapped
  | SignOutConfirmed
  | SignOutCancelled

type request =
  | Initialize
  | Step : prior:settings_state -> action:settings_action -> request

type response = {
  state                         : settings_state;
  shows_project_stage           : bool;
  presents_completed_workflows  : bool;
  offers_costs_enabled          : bool;
  uses_dispatch_completion_scope: bool;
  sign_out_requested            : bool;
}

(* 1.1.1–7 and 1.1.26 *)
let initial_profile : settings_state = {
  canary_enabled                      = false;
  shows_project_selection             = false;
  shows_completed_workflows           = false;
  offers_costs                        = false;
  includes_online_completed_workflows = true;
  is_confirming_sign_out              = false;
  is_signing_out                      = false;
}

(* A toggle changes the current selection. A modal prompt captures the
   interaction. During sign-out only the sign-out button is disabled. *)
let offered (s:settings_state) : list settings_action =
  if s.is_confirming_sign_out then [SignOutConfirmed; SignOutCancelled]
  else
    let options = if s.canary_enabled then [
      ShowsProjectSelectionChanged (not s.shows_project_selection);
      ShowsCompletedWorkflowsChanged (not s.shows_completed_workflows);
      OffersCostsChanged (not s.offers_costs);
      IncludesOnlineCompletedChanged (not s.includes_online_completed_workflows)
    ] else [] in
    [CanaryChanged (not s.canary_enabled)] @ options @
      (if s.is_signing_out then [] else [SignOutTapped])

(* 1.1.8–13 and 1.1.17–26. State each field's entire update condition,
   including the frame condition for unrelated inputs. *)
let transition_holds (s:settings_state) (a:settings_action) (r:response) : Tot bool =
  let t = r.state in
  t.canary_enabled = (match a with CanaryChanged b -> b | _ -> s.canary_enabled) &&
  t.shows_project_selection = (match a with
    | CanaryChanged false -> false
    | ShowsProjectSelectionChanged b -> b
    | _ -> s.shows_project_selection) &&
  t.shows_completed_workflows = (match a with
    | CanaryChanged false -> false
    | ShowsCompletedWorkflowsChanged b -> b
    | _ -> s.shows_completed_workflows) &&
  t.offers_costs = (match a with
    | CanaryChanged false -> false
    | OffersCostsChanged b -> b
    | _ -> s.offers_costs) &&
  t.includes_online_completed_workflows = (match a with
    | IncludesOnlineCompletedChanged b -> b
    | _ -> s.includes_online_completed_workflows) &&
  t.is_confirming_sign_out = (match a with
    | SignOutTapped -> true
    | SignOutCancelled | SignOutConfirmed -> false
    | _ -> s.is_confirming_sign_out) &&
  t.is_signing_out = (s.is_signing_out || a = SignOutConfirmed) &&
  r.sign_out_requested = (a = SignOutConfirmed)

(* 1.1.14–16. Compute the effective gates on the resulting state. *)
let satisfies (q:request) (r:response) : Tot bool =
  let s = r.state in
  r.shows_project_stage = (s.canary_enabled && s.shows_project_selection) &&
  r.presents_completed_workflows = (s.canary_enabled && s.shows_completed_workflows) &&
  r.offers_costs_enabled = (s.canary_enabled && s.offers_costs) &&
  r.uses_dispatch_completion_scope &&
  (match q with
   | Initialize -> s = initial_profile && not r.sign_out_requested
   | Step prior a -> transition_holds prior a r)

(* One total witness to all the obligations. The generated cases evaluate
   this function, while satisfies constrains its allowed observations. *)
let observe (s:settings_state) (send:bool) : Tot response = {
  state = s;
  shows_project_stage = s.canary_enabled && s.shows_project_selection;
  presents_completed_workflows = s.canary_enabled && s.shows_completed_workflows;
  offers_costs_enabled = s.canary_enabled && s.offers_costs;
  uses_dispatch_completion_scope = true;
  sign_out_requested = send;
}

let answer (q:request) : Tot response =
  match q with
  | Initialize -> observe initial_profile false
  | Step s a ->
    match a with
    | CanaryChanged false ->
      observe { s with canary_enabled = false; shows_project_selection = false;
                       shows_completed_workflows = false; offers_costs = false } false
    | CanaryChanged true -> observe { s with canary_enabled = true } false
    | ShowsProjectSelectionChanged b -> observe { s with shows_project_selection = b } false
    | ShowsCompletedWorkflowsChanged b -> observe { s with shows_completed_workflows = b } false
    | OffersCostsChanged b -> observe { s with offers_costs = b } false
    | IncludesOnlineCompletedChanged b ->
      observe { s with includes_online_completed_workflows = b } false
    | SignOutTapped -> observe { s with is_confirming_sign_out = true } false
    | SignOutCancelled -> observe { s with is_confirming_sign_out = false } false
    | SignOutConfirmed ->
      observe { s with is_confirming_sign_out = false; is_signing_out = true } true

let lemma_consistent (q:request) : Lemma (satisfies q (answer q)) =
  match q with
  | Initialize -> ()
  | Step s a ->
    match a with
    | CanaryChanged b -> if b then () else ()
    | ShowsProjectSelectionChanged _ | ShowsCompletedWorkflowsChanged _
    | OffersCostsChanged _ | IncludesOnlineCompletedChanged _
    | SignOutTapped | SignOutCancelled | SignOutConfirmed -> ()

let lemma_unique (q:request) (r t:response)
  : Lemma (requires satisfies q r /\ satisfies q t) (ensures r == t) =
  match q with
  | Initialize -> ()
  | Step _ _ -> assert (r.state == t.state)

let lemma_initial ()
  : Lemma (let r = answer Initialize in
           r.state.canary_enabled == false /\
           r.state.shows_project_selection == false /\
           r.state.shows_completed_workflows == false /\
           r.state.offers_costs == false /\
           r.state.includes_online_completed_workflows == true /\
           r.state.is_confirming_sign_out == false /\
           r.state.is_signing_out == false /\
           r.sign_out_requested == false) = ()

(* The SET-003 reset cycle preserves the independent Work History flag for
   every starting profile. *)
let lemma_off_then_on (s:settings_state)
  : Lemma (let off = answer (Step s (CanaryChanged false)) in
           let on = answer (Step off.state (CanaryChanged true)) in
           on.shows_project_stage == false /\
           on.presents_completed_workflows == false /\
           on.offers_costs_enabled == false /\
           on.state.includes_online_completed_workflows == s.includes_online_completed_workflows) = ()

(* The head is the most recent event. Replay builds the prior observation
   from the empty history, independently of the target. *)
let rec replay (events:list settings_action) : Tot request =
  match events with
  | [] -> Initialize
  | a::prior -> Step (answer (replay prior)).state a

let view (events:list settings_action) = (answer (replay events)).state
let rec admitted (events:list settings_action) : Tot bool =
  match events with
  | [] -> true
  | a::prior -> admitted prior && FStar.List.Tot.mem a (offered (view prior))

type history = h:list settings_action{admitted h}
type system = history -> Tot response
let witness (h:history) = answer (replay h)
let valid (h:history) (r:response) = satisfies (replay h) r
let conforms (sys:system) : prop = forall h. valid h (sys h)
let consistent (h:history) : Lemma (valid h (witness h)) =
  lemma_consistent (replay h)
let unique (h:history) (r t:response)
  : Lemma (requires valid h r /\ valid h t) (ensures r == t) =
  lemma_unique (replay h) r t
let lemma_conforms () : Lemma (conforms witness) =
  FStar.Classical.forall_intro consistent
