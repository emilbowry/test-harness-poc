module Refresh
open Conformance
module L = FStar.List.Tot

type reply = | Success : string -> reply | Failure
type pending = | NoneOpen | Editor | Confirmation
type history = {held:option reply; current:reply; retry:option reply; missing:bool; opened:p:pending{missing || p = NoneOpen}}
type observation = {reads:list string; titles:list string; issues:list bool; statuses:list string;
                    open_before:list bool; open_after:list bool; actions:list string; writes:list string}
let prior = "Original"
let title (before:string) (r:reply) = match r with Failure -> before | Success t -> t
let latest (h:history) = match h.retry with None -> h.current | Some r -> r
let visible (h:history) = title (title prior h.current) (latest h)
let snapshots (#a:Type0) (h:history) (first last closed:a) : Tot (list a) =
  [first] @ (if h.retry = None then [] else [last]) @
  (if h.held = None then [] else [last]) @ (if h.missing then [closed] else [])
let readings (h:history) =
  (if h.held = None then [] else ["A"]) @ ["A"] @ (if h.retry = None then [] else ["A"])
let headers (h:history) = snapshots h (title prior h.current) (visible h) (visible h)
let warnings (h:history) = snapshots h (h.current = Failure) (latest h = Failure) false
let before (h:history) = [h.opened = Editor;h.opened = Confirmation]
let statuses (h:history) = if h.missing then ["Closed"] else ["Open"]
let offered (h:history) = if h.missing then [] else ["complete"]
let valid (h:history) (o:observation) =
  o.reads = readings h && o.titles = headers h && o.issues = warnings h &&
  o.statuses = statuses h && o.open_before = before h && o.open_after = [false;false] &&
  o.actions = offered h && o.writes = []
let answer (h:history) : o:observation{valid h o} =
  {reads=readings h;titles=headers h;issues=warnings h;statuses=statuses h;open_before=before h;
   open_after=[false;false];actions=offered h;writes=[]}
let unique (h:history) (o p:observation) : Lemma (requires (valid h o /\ valid h p)) (ensures (o == p)) = ()
let base = {held=None;current=Success "Current";retry=None;missing=false;opened=NoneOpen}
let earlier = {base with held=Some (Success "Superseded")}
let broken = {base with current=Failure}
let refreshed = {broken with retry=Some (Success "Restored")}
let encode (r:reply) = JObj [("title",JStr (title "" r));("failed",JBool (r = Failure))]
let as_list (v:option reply) = match v with None -> [] | Some r -> [r]
let replies = array_of (record_of [("title",text.shape);("failed",boolean.shape)] [])
let strings = Rows.strings
let bools = array_of boolean.shape
let spec : specification history observation = {
  title="refresh";extent="In-flight read superseded by a newer refresh, warning recovery, disappearance with a pending editor or confirmation";
  input={shape=record_of [("initial",text.shape);("held",replies);("current",replies);
    ("missing",boolean.shape);("editor",boolean.shape);("confirmation",boolean.shape)] [];
    encode=(fun h -> JObj [("initial",JStr prior);("held",arr encode (as_list h.held));
      ("current",arr encode (h.current::as_list h.retry));("missing",JBool h.missing);
      ("editor",JBool (h.opened = Editor));("confirmation",JBool (h.opened = Confirmation))])};
  output={shape=record_of [("reads",strings);("titles",strings);("issues",bools);("statuses",strings);
    ("openBefore",bools);("openAfter",bools);("actions",strings);("writes",strings)] [];
    encode=(fun o -> JObj [("reads",arr JStr o.reads);("titles",arr JStr o.titles);("issues",arr JBool o.issues);
      ("statuses",arr JStr o.statuses);("openBefore",arr JBool o.open_before);("openAfter",arr JBool o.open_after);
      ("actions",arr JStr o.actions);("writes",arr JStr o.writes)])};
  valid=valid;answer=answer;unique=unique;
  fixtures=[("current",base);("current-failure",broken);("retry",refreshed);
      ("late-result",earlier);("late-error",{base with held=Some Failure});
      ("late-result-after-error",{earlier with current=Failure});
      ("late-error-after-retry",{refreshed with held=Some Failure});
      ("missing-editor",{base with missing=true;opened=Editor});
      ("missing-confirmation",{base with missing=true;opened=Confirmation})];
  controls=[("stale success never clears a warning",warnings {earlier with current=Failure} = [true;true]);
            ("recovery clears the warning",warnings refreshed = [true;false])]
}
let visible_result (h:history) (o:observation) = o.titles = headers h && o.issues = warnings h
let stale (h:history) = h.held <> None
let failed (h:history) = latest h = Failure
let disrupt (_:history) (o:observation) = {o with issues=[]}
let laws : list (clause history observation) = [
 {requirement=Ears.r_4_9_1;enabled=(fun _ -> true);
  holds=(fun h o -> o.reads = readings h && (h.missing ||
    (o.statuses = statuses h && o.open_before = before h && o.open_after = [false;false] &&
     o.actions = offered h && o.writes = [])));violate=(fun _ o -> {o with reads=[]})};
 {requirement=Ears.r_4_9_2;enabled=stale;holds=visible_result;violate=(fun _ o -> {o with titles=[]})};
 {requirement=Ears.r_4_9_4;enabled=(fun h -> not (stale h || failed h));holds=visible_result;violate=disrupt};
 {requirement=Ears.r_4_9_10;enabled=(fun h -> h.missing);holds=(fun _ o -> o.statuses = ["Closed"]);
  violate=(fun _ o -> {o with statuses=[]})};
 {requirement=Ears.r_4_9_11;enabled=(fun h -> h.missing);
  holds=(fun h o -> o.open_before = before h && o.open_after = [false;false]);violate=(fun _ o -> {o with open_after=[true;false]})};
 {requirement=Ears.r_4_9_12;enabled=(fun h -> h.missing);holds=(fun _ o -> o.actions = [] && o.writes = []);
  violate=(fun _ o -> {o with writes=["complete"]})};
 {requirement=Ears.r_4_9_15;enabled=(fun h -> not (stale h) && failed h);holds=visible_result;violate=disrupt}]
module T = FStar.Tactics
let complete (h:history) (o:observation) : Lemma (requires (clauses_hold laws h o)) (ensures (valid h o)) =
  expand_tests laws h o;
  assert (each_test laws h o ==> valid h o) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test;`%valid;`%visible_result;`%statuses;`%offered]];T.smt ()); ()
let consistent (h:history) : Lemma (ensures (clauses_hold laws h (answer h))) =
  expand_tests laws h (answer h);
  assert (each_test laws h (answer h)) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test;`%answer;`%visible_result;`%statuses;`%offered]];T.smt ()); ()
let operation = distinguish spec laws complete consistent
