module LocalCatalogue
open Conformance
module L = FStar.List.Tot

(* Published order, view restrictions, labels and grants are independently
   variable. A missing label falls back to the configured identity. *)
type choice = { key:string; label:option string }
type branch = { parent:choice; view_keys:list string; children:list choice }
type context = {
  policy:Policy.pinned; cap:nat; selected:string; severity_key:string;
  views:list string; branches:list branch; dispatch:string; root:string
}

let title (v:choice) = match v.label with None -> v.key | Some name -> name
let named (key label:string) = {key;label=Some label}
let crack = named "crack" "Crack"
let tear = named "tear" "Tear"
let stage (key:string) (commit propagate:bool) : Policy.stage = {key;grants={commit;propagate}}
let normal : Policy.pinned = {identity="published";stages=[
  stage "Opening" true true;stage "Service" true false;stage "Checking" true true]}
let extended : Policy.pinned = {identity="extended";stages=[
  stage "Alpha" true true;stage "Beta" true false;stage "Gamma" true true;stage "Final" true false]}
let base = {
  policy=normal;cap=3;selected="primary";severity_key="primary";views=["primary";"secondary"];
  root="group";dispatch="vehicle-a";
  branches=[
    {parent=named "door" "Door";view_keys=[];children=[crack;tear]};
    {parent=named "seat" "Seat";view_keys=[];children=[tear]};
    {parent=named "window" "Window";view_keys=[];children=[crack]}]
}
let alternate =
  let unnamed = {crack with label=None} in
  {base with branches=[
    {parent=named "seat" "Seating";view_keys=[];children=[tear]};
    {parent=named "window" "Window";view_keys=["secondary"];children=[unnamed]};
    {parent=named "door" "Door";view_keys=["primary"];children=[unnamed;tear]}]}
let enabled (q:context) = q.selected = q.severity_key
let options (q:context) =
  L.filter (fun b -> b.view_keys = [] || L.mem q.selected b.view_keys) q.branches
let strings = vector text
let choice_shape = record_of [("key",text.shape);("label",one_of [text.shape;JStr "null"])] []
let option_json (v:choice) = JObj [("key",JStr v.key);
  ("label",(match v.label with Some name -> JStr name | None -> JNull))]
let branch_shape = record_of [("parent",choice_shape);("views",strings.shape);
  ("children",array_of choice_shape)] []
let catalogue : codec context = {
  shape=record_of [("policy",Pin.policy.shape);("cap",integer.shape);("selected",text.shape);
    ("severityView",text.shape);("views",strings.shape);("branches",array_of branch_shape);
    ("dispatch",text.shape);("root",text.shape)] [];
  encode=(fun q -> JObj [
    ("policy",Pin.policy.encode q.policy);("cap",JInt q.cap);("selected",JStr q.selected);
    ("severityView",JStr q.severity_key);("views",strings.encode q.views);
    ("dispatch",JStr q.dispatch);("root",JStr q.root);
    ("branches",arr (fun b -> JObj [("parent",option_json b.parent);("views",strings.encode b.view_keys);
      ("children",arr option_json b.children)]) q.branches)])
}
