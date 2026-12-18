module Share
open Conformance
open FStar.List.Tot
module L = FStar.List.Tot

(* The receiver chooses a result. A burst of taps precedes settlement, so
   the worker must receive exactly one file per burst on a ready surface. *)
type response = | Completed | Cancelled | NoFile | NoPresenter
type attempt = {taps:pos;reply:response}
type request = {offer:Checkout.booking;opened:bool;online:bool;steps:list attempt}
type outcome = {paths:list string;views:list string;formats:list string;disclosures:list string;
                busy:list bool;earlier:list string;settled:list bool;errors:list string}
let unavailable (s:attempt) = s.reply=NoFile || s.reply=NoPresenter
let failed (r:request) = r.opened && L.existsb unavailable r.steps
let repeated (r:request) = L.existsb (fun s -> s.taps>1) r.steps
let ready (r:request) = r.opened
let files (r:request) = if r.opened then r.steps else []
let target (b:Checkout.booking) =
  String.concat " · " (L.map (fun (c:Browse.choice) -> c.label) b.path @ [b.vehicle.label])
let paths (r:request) = L.map (fun _ -> target r.offer) (files r)
let views (r:request) = L.map (fun _ -> r.offer.view.key) (files r)
let formats (r:request) = L.map (fun _ -> "xlsx") (files r)
let statements (r:request) = L.map (fun _ -> "All information currently available on this device") (files r)
let busy (r:request) = L.map (fun _ -> ready r) r.steps
let cleared (r:request) = L.map (fun _ -> "") r.steps
let resting (r:request) = L.map (fun _ -> false) r.steps
let errors (r:request) = L.map (fun s -> if ready r && unavailable s then
  "The report could not be shared. Please try again." else "") r.steps
let valid (r:request) (o:outcome) =
  o.paths=paths r && o.views=views r && o.formats=formats r && o.disclosures=statements r &&
  o.busy=busy r && o.earlier=cleared r && o.settled=resting r && o.errors=errors r
let answer (r:request) : o:outcome{valid r o} = {
  paths=paths r;views=views r;formats=formats r;disclosures=statements r;
  busy=busy r;earlier=cleared r;settled=resting r;errors=errors r}
let unique (r:request) (x y:outcome) : Lemma (requires valid r x /\ valid r y) (ensures x == y) = ()
let reply (v:response) = match v with
  | Completed -> "completed" | Cancelled -> "cancelled"
  | NoFile -> "fileUnavailable" | NoPresenter -> "presentationUnavailable"
let step : codec attempt = {
  shape=record_of [("taps",integer.shape);("reply",text.shape)] [];
  encode=(fun a -> JObj [("taps",JInt a.taps);("reply",JStr (reply a.reply))])}
let input : codec request = {
  shape=record_of [("offer",Checkout.catalogue.shape);("opened",boolean.shape);("online",boolean.shape);("steps",array_of step.shape)] [];
  encode=(fun r -> JObj [("offer",Checkout.catalogue.encode r.offer);("opened",JBool r.opened);
                        ("online",JBool r.online);("steps",arr step.encode r.steps)])}
let strings = array_of text.shape
let output : codec outcome = {
  shape=record_of [("paths",strings);("views",strings);("formats",strings);("disclosures",strings);
    ("busy",array_of boolean.shape);("earlier",strings);("settled",array_of boolean.shape);("errors",strings)] [];
  encode=(fun o -> JObj [("paths",arr JStr o.paths);("views",arr JStr o.views);("formats",arr JStr o.formats);
    ("disclosures",arr JStr o.disclosures);("busy",arr JBool o.busy);("earlier",arr JStr o.earlier);
    ("settled",arr JBool o.settled);("errors",arr JStr o.errors)])}
let once (reply:response) = {taps=1;reply}
let sample = {offer=Checkout.configured;opened=true;online=true;steps=[once Completed]}
let retry = {sample with steps=[once NoFile;once Cancelled;once Completed]}
let burst = {sample with offer=Checkout.another;steps=[{taps=3;reply=Completed}]}
let cases = [
  ("loading",{sample with opened=false});("empty-at-admission",sample);
  ("offline",{sample with online=false;offer=Checkout.another});("repeat",burst);
  ("try-again",retry);("missing-presenter",{burst with steps=[once NoPresenter;once Completed]});
  ("after-cancel",{sample with steps=[once Cancelled;once Completed;once Cancelled]})]
let spec : specification request outcome = {
  title="spreadsheetSharing";extent="Local XLSX generation from a provisional inspection. A controlled recipient accepts, cancels or fails handoff.";input=input;output=output;
  valid=valid;answer=answer;unique=unique;
  controls=[("one delivered workbook for three taps",L.length (formats burst)=1);
            ("retry clears earlier error",cleared retry=["";"";""] && errors retry <> cleared retry)];
  fixtures=cases}
let laws : list (clause request outcome) = [
  {requirement=Ears.r_10_2_1;enabled=ready;holds=(fun r o -> o.paths=paths r);
   violate=(fun _ o -> {o with paths=[]})};
  {requirement=Ears.r_10_2_2;enabled=(fun r -> ready r && not r.online && not (repeated r));
   holds=(fun r o -> o.formats=formats r);violate=(fun _ o -> {o with formats=[]})};
  {requirement=Ears.r_10_2_4;enabled=(fun r -> ready r && r.online && not (repeated r));
   holds=(fun r o -> o.formats=formats r);violate=(fun _ o -> {o with formats=[]})};
  {requirement=Ears.r_10_2_5;enabled=(fun r -> ready r && repeated r);
   holds=(fun r o -> o.formats=formats r);violate=(fun _ o -> {o with formats="xlsx"::o.formats})};
  {requirement=Ears.r_10_2_7;enabled=(fun r -> not (ready r));
   holds=(fun r o -> o.formats=formats r && o.paths=paths r && o.views=views r && o.disclosures=statements r &&
     o.busy=busy r && o.settled=resting r && o.earlier=cleared r && o.errors=errors r);
   violate=(fun _ o -> {o with formats=["xlsx"]})};
  {requirement=Ears.r_10_2_10;enabled=ready;holds=(fun r o -> o.busy=busy r);
   violate=(fun _ o -> {o with busy=[]})};
  {requirement=Ears.r_10_5_19;enabled=ready;holds=(fun r o -> o.disclosures=statements r && o.views=views r);
   violate=(fun _ o -> {o with disclosures=[]})};
  {requirement=Ears.r_10_7_1;enabled=failed;holds=(fun r o -> o.earlier=cleared r);
   violate=(fun r o -> {o with earlier=errors r})};
  {requirement=Ears.r_10_7_5;enabled=failed;holds=(fun r o -> o.settled=resting r);
   violate=(fun _ o -> {o with settled=[true]})};
  {requirement=Ears.r_10_7_10;enabled=(fun r -> ready r && not (failed r));
   holds=(fun r o -> o.settled=resting r && o.errors=errors r && o.earlier=cleared r);
   violate=(fun _ o -> {o with errors=["failure"]})};
  {requirement=Ears.r_10_7_12;enabled=failed;holds=(fun r o -> o.errors=errors r);
   violate=(fun r o -> {o with errors=cleared r})}
]
module T = FStar.Tactics
let complete (r:request) (o:outcome) : Lemma (requires clauses_hold laws r o) (ensures valid r o) =
  expand_tests laws r o;
  assert (each_test laws r o ==> valid r o) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test]]; T.smt ())
let consistent (r:request) : Lemma (ensures clauses_hold laws r (answer r)) =
  expand_tests laws r (answer r);
  assert (each_test laws r (answer r)) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test;`%answer]]; T.smt ())
let projection = distinguish spec laws complete consistent
