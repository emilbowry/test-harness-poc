module PolicyChecks
open Conformance
open Policy
module L = FStar.List.Tot

let input_codec : codec query = {
  shape=record_of [("configuration",Pin.policy.shape); ("position",integer.shape)] [];
  encode=(fun q -> JObj [("configuration",Pin.policy.encode q.pin);("position",JInt q.position)])
}
let role_codec : codec (option string) = {
  shape=one_of [text.shape; JStr "undefined"];
  encode=(fun result -> match result with None -> undefined_value | Some key -> JStr key)
}
let presentation_codec : codec presentation = {
  shape=record_of [("text",text.shape); ("requiresRemediation",boolean.shape)] [];
  encode=(fun p -> JObj [("text",JStr p.label);("requiresRemediation",JBool p.remediation)])
}

(* Example names and authority assignments belong to the fixtures alone. *)
let entry (key:string) (commit propagate:bool) : stage =
  {key=key; grants={commit=commit; propagate=propagate}}
let none_declared : pinned = {identity="empty"; stages=[]}
let solo : pinned = {identity="singleton"; stages=[entry "Closed" true false]}
let blank : pinned = {identity="blank"; stages=[entry "" true false]}
let four : pinned = {identity="four"; stages=[
  entry "amber" false false; entry "Service" true false;
  entry "blue" false true; entry "green" true true
]}
let relabelled : pinned = {identity="relabelled"; stages=[
  entry "four" false false; entry "  check case  " true false;
  entry "Unknown phase" false true; entry "Service" true true
]}
let reassigned : pinned = {identity="reassigned"; stages=[
  entry "amber" true false; entry "Service" true true;
  entry "blue" false false; entry "green" false true
]}
let reordered : pinned = {identity="reordered"; stages=[
  entry "blue" false true; entry "green" true true;
  entry "amber" false false; entry "Service" true false
]}

let at_position (p:pinned) (i:int) : query = {pin=p;position=i}
let positions (p:pinned) (indices:list int) =
  L.map (fun i -> (p.identity ^ "/" ^ string_of_int i, at_position p i)) indices
let samples = L.concatMap (fun x -> x) [
  positions none_declared [-1;0;1];
  positions blank [0];
  positions solo [-9007199254740991; -1;0;1;2;9007199254740991];
  positions four [-1;0;1;2;3;4;5];
  positions relabelled [0;1;2;3;4];
  positions reassigned [0;1;2;3];
  positions reordered [0;1;2;3]
]
let coverage_description =
  "Direct policy inputs. Seven synthetic pins, all four capability pairs, relabelling, reassignment, reordering, terminal and out-of-range positions including both safe integer limits."

let roles : operation query (option string) = {
  name="configuredRole"; domain=input_codec; codomain=role_codec; coverage=coverage_description;
  clauses=[(Ears.r_6_1_3_1,role_active);(Ears.r_6_1_3_2,role_terminal);(Ears.r_6_1_3_3,role_outside)];
  checks=[
    ("empty policy has no first stage", lookup (at_position none_declared 0) = None);
    ("negative index has no role", lookup (at_position four (-1)) = None);
    ("last position belongs to pin", lookup (at_position reordered 3) = Some "Service");
    ("terminal is just past last position", lookup (at_position reordered 4) = None);
    ("literal key retained", lookup (at_position relabelled 1) = Some "  check case  ");
    ("capability reassignment keeps key", lookup (at_position reassigned 1) = Some "Service")
  ];
  cases=L.map (fun (id,q) -> exact id q (lookup q) [None; Some "other"]) samples
}

let views : operation query presentation = {
  name="phasePresentation"; domain=input_codec; codomain=presentation_codec; coverage=coverage_description;
  clauses=[(Ears.r_6_2_5_1,label_active);(Ears.r_6_2_5_2,label_terminal);(Ears.r_6_2_5_3,label_outside);
           (Ears.r_6_2_5_4,require_remediation);(Ears.r_6_2_5_5,skip_remediation);(Ears.r_6_2_5_6,inactive_remediation)];
  checks=[
    ("active role labelled Closed", present (at_position solo 0) = {label="Closed";remediation=true});
    ("terminal has no capability", present (at_position solo 1) = {label="Closed";remediation=false});
    ("unknown position", present (at_position solo 2) = {label="Unknown phase";remediation=false});
    ("commit alone", present (at_position four 1) = {label="Service";remediation=true});
    ("same key reassigned", present (at_position reassigned 1) = {label="Service";remediation=false});
    ("same key moved", present (at_position reordered 3) = {label="Service";remediation=true});
    ("propagation alone", present (at_position four 2) = {label="blue";remediation=false});
    ("neither capability", present (at_position four 0) = {label="amber";remediation=false})
  ];
  cases=L.map (fun (id,q) ->
    let result = present q in
    exact id q result [{result with label="other"}; {result with remediation=not result.remediation}]) samples
}

(* Both observations use the same position in the same pin. A capability
   pair belongs only to an active role, even if a fallback has the same text. *)
let selected (test:stage -> Tot bool) (q:query) =
  if active q then test (current q) else false
let grants (commit propagate:bool) =
  selected (fun s -> s.grants.commit = commit && s.grants.propagate = propagate)

let query_partitions : list (string * (query -> Tot bool)) = [
  ("empty pin", (fun q -> q.pin.stages = []));
  ("negative position", (fun q -> q.position < 0));
  ("first active position", (fun q -> active q && q.position = 0));
  ("interior active position", (fun q -> 0 < q.position && q.position + 1 < L.length q.pin.stages));
  ("last active position", (fun q -> active q && q.position + 1 = L.length q.pin.stages));
  ("terminal position", terminal);
  ("past terminal", (fun q -> q.position > L.length q.pin.stages));
  ("safe integer boundary", (fun q -> q.position = -9007199254740991 || q.position = 9007199254740991));
  ("empty role key", selected (fun s -> s.key = ""));
  ("role key equal to fallback text", selected (fun s -> s.key = "Closed" || s.key = "Unknown phase"));
  ("neither capability", grants false false);
  ("commit only", grants true false);
  ("propagate only", grants false true);
  ("both capabilities", grants true true)
]

let lookup_scope : measures query (option string) = {
  partitions=query_partitions;
  transitions=[
    ("active position to configured key", (fun q result -> selected (fun s -> result = Some s.key) q));
    ("terminal position to absent role", (fun q result -> terminal q && result = None));
    ("out of range to absent role", (fun q result -> outside q && result = None))
  ]
}

let presentation_scope : measures query presentation = {
  partitions=query_partitions;
  transitions=[
    ("active role to remediation", (fun q result -> active q && result.remediation));
    ("active role to no remediation", (fun q result -> active q && not result.remediation));
    ("terminal position to Closed", (fun q result -> terminal q && result.label = "Closed"));
    ("out of range to Unknown phase", (fun q result -> outside q && result.label = "Unknown phase"))
  ]
}

let active_roles (q:query) : list rule =
  if active q then [Ears.r_6_1_3_1]
  else if terminal q then [Ears.r_6_1_3_2]
  else [Ears.r_6_1_3_3]

let active_views (q:query) : list rule =
  if active q then
    let g = (current q).grants in
    [Ears.r_6_2_5_1; if g.commit && not g.propagate then Ears.r_6_2_5_4 else Ears.r_6_2_5_5]
  else if terminal q then [Ears.r_6_2_5_2; Ears.r_6_2_5_6]
  else [Ears.r_6_2_5_3; Ears.r_6_2_5_6]

(* Replay the identical predicates on certification failure. This module has
   no authority to approve a native result or generate a certified suite. *)
let operations : list projection = [
  project_measured_active lookup_scope active_roles roles;
  project_measured_active presentation_scope active_views views
]
