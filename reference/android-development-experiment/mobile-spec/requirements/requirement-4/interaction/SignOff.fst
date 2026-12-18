module SignOff
open Conformance

type tap = { individual:bool; blocked:bool; switching:bool }
type result = { enabled:bool; alert_shown:bool; alert_message:string; writes:list string; sheet:bool }
let review (x:tap) = x.individual && x.blocked
let warning = "All snags must be reviewed before you can sign off."
let valid (x:tap) (y:result) =
  y.enabled = (not x.blocked || x.individual) &&
  y.alert_shown = review x &&
  y.alert_message = (if review x then warning else "") &&
  y.writes = (if x.blocked || x.switching then [] else ["A"]) && not y.sheet
let answer (x:tap) : y:result{valid x y} =
  {enabled=not x.blocked || x.individual; alert_shown=review x;
   alert_message=if review x then warning else "";
   writes=if x.switching || x.blocked then [] else ["A"]; sheet=false}
let unique (x:tap) (y z:result) : Lemma (requires (valid x y /\ valid x z)) (ensures (y == z)) = ()
let ready = {individual=false;blocked=false;switching=false}
let blocked = {ready with individual=true;blocked=true}
let disabled = {ready with individual=false;blocked=true}
let spec : specification tap result = {
  title="handoff";extent="An eligible sign-off tap, a disabled tap, a tap while switching and an individual-review refusal alert";
  input={shape=record_of [("individual",boolean.shape);("blocked",boolean.shape);("switching",boolean.shape)] [];
    encode=(fun x -> JObj [("individual",JBool x.individual);("blocked",JBool x.blocked);("switching",JBool x.switching)])};
  output={shape=record_of [("enabled",boolean.shape);("alertShown",boolean.shape);("alertMessage",text.shape);
      ("writes",array_of text.shape);("sheet",boolean.shape)] [];
    encode=(fun o -> JObj [("enabled",JBool o.enabled);("alertShown",JBool o.alert_shown);
      ("alertMessage",JStr o.alert_message);("writes",arr JStr o.writes);("sheet",JBool o.sheet)])};
  valid=valid;answer=answer;unique=unique;
  fixtures=[("due",blocked);("disabled",disabled);("switch",{ready with switching=true});("ready",ready)];
  controls=[("review refusal raises alert without writing a marker",
              (answer blocked).alert_shown && (answer blocked).writes = [] && not (valid blocked (answer ready)));
            ("a pending switch withholds an otherwise available write",
              not (valid {ready with switching=true} (answer ready)))]
}

let laws : list (clause tap result) = [
  {requirement=Ears.r_6_5_10;enabled=(fun x -> x.blocked);
   holds=(fun x o -> o.enabled = x.individual && o.alert_shown = x.individual &&
     o.alert_message = (if x.individual then warning else "") &&
     not o.sheet && o.writes = []);violate=(fun _ o -> {o with alert_shown=not o.alert_shown; alert_message="unexplained"})};
  {requirement=Ears.r_6_6_7;enabled=(fun x -> not x.blocked && x.switching);
   holds=(fun _ o -> o.enabled && not o.alert_shown && o.alert_message = "" && o.writes = [] && not o.sheet);
   violate=(fun _ o -> {o with writes=["A"]})};
  {requirement=Ears.r_6_6_1;enabled=(fun x -> not x.blocked && not x.switching);
   holds=(fun _ o -> o.enabled && not o.alert_shown && o.alert_message = "" && o.writes = ["A"] && not o.sheet);
   violate=(fun _ o -> {o with writes=[]})}]
module T = FStar.Tactics
let complete (x:tap) (o:result) : Lemma (requires (clauses_hold laws x o)) (ensures (valid x o)) =
  expand_tests laws x o;
  assert (each_test laws x o ==> valid x o) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test;`%valid;`%review]]; T.smt ()); ()
let consistent (x:tap) : Lemma (ensures (clauses_hold laws x (answer x))) =
  expand_tests laws x (answer x);
  assert (each_test laws x (answer x)) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test;`%answer;`%review]]; T.smt ()); ()
let operation = distinguish spec laws complete consistent
