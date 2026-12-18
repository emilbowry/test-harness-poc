module Conformance
module L = FStar.List.Tot

type trigger = | Always | When : string -> trigger | While : string -> trigger
             | If : string -> trigger | Where : string -> trigger
type rule = { path:string; subject:string; guard:trigger; response:string }

type json =
  | JNull
  | JBool : bool -> json
  | JInt : int -> json
  | JStr : string -> json
  | JArr : list json -> json
  | JObj : list (string * json) -> json

let undefined_value = JObj [("$", JStr "undefined")]
let arr (#a:Type0) (f:a -> Tot json) (xs:list a) = JArr (L.map f xs)
let dictionary_of (s:json) = JObj [("dictionary",s)]
let array_of (s:json) = JObj [("array",s)]
let record_of (fields:list (string * json)) (optional:list string) =
  JObj [("record",JObj fields);("optional",arr JStr optional)]
let one_of (options:list json) = JObj [("oneOf",JArr options)]
let literal (v:json) = JObj [("literal",v)]

noeq type codec (a:Type0) = { shape:json; encode:a -> Tot json }
let integer : codec int = {shape=JStr "int";encode=JInt}
let boolean : codec bool = {shape=JStr "bool";encode=JBool}
let text : codec string = {shape=JStr "string";encode=JStr}
let vector (#a:Type0) (c:codec a) : codec (list a) =
  {shape=array_of c.shape;encode=arr c.encode}

(* For finite operations first::also enumerates all permitted observations.
   For a predicate these are positive controls. Alternatives test the laws. *)
noeq type obligation (a b:Type0) = {
  label:string; stimulus:a; first:b; also:list b; alternatives:list b
}
let exact (#a #b:Type0) (id:string) (x:a) (expected:b) (probes:list b) : obligation a b =
  {label=id;stimulus=x;first=expected;also=[];alternatives=probes}

noeq type operation (a b:Type0) = {
  name:string; coverage:string; domain:codec a; codomain:codec b;
  clauses:list (rule * (a -> b -> Tot bool));
  checks:list (string * bool);
  cases:list (obligation a b)
}

(* The same typed clauses are applied to controls and to decoded observations.
   The verifier checks the returned encoding against the original transport
   value to catch lossy decoding. A decoder can reject an observation. *)
let decode_integer (v:json) : option int = match v with JInt n -> Some n | _ -> None
let decode_boolean (v:json) : option bool = match v with JBool b -> Some b | _ -> None
let decode_text (v:json) : option string = match v with JStr s -> Some s | _ -> None

(* A partition tests the input. A transition tests this call's input and
   output together. They measure coverage, never decide acceptance. *)
noeq type measures (a b:Type0) = {
  partitions:list (string * (a -> Tot bool));
  transitions:list (string * (a -> b -> Tot bool))
}

let unmeasured (#a #b:Type0) : measures a b = {partitions=[];transitions=[]}

let probe (#a #b:Type0) (op:operation a b) (scope:measures a b) (x:a) (v:b) : json =
  let marks = match scope.transitions with
    | [] -> []
    | predicates ->
      let matched = L.filter (fun (_,step) -> step x v) predicates in
      [("transitions", arr (fun (key,_) -> JStr key) matched)] in
  JObj (("value",op.codomain.encode v)::
        ("holds",arr (fun (_,law) -> JBool (law x v)) op.clauses)::marks)

type judge = json -> Tot (option json)
noeq type projection =
  | Projected : plan:json -> judges:list (string * judge) -> projection

let describe_active (#a #b:Type0) (op:operation a b) (scope:measures a b) (mode:string)
    (active:option (a -> Tot (list rule))) : json =
  let emit (c:obligation a b) =
    let evaluate = probe op scope c.stimulus in
    let labels = match active with
      | None -> []
      | Some select -> [("active",arr (fun (r:rule) -> JStr r.path) (select c.stimulus))] in
    JObj (labels @ [("id",JStr c.label);("input",op.domain.encode c.stimulus);
          ("allowed",arr evaluate (c.first::c.also));
          ("probes",arr evaluate c.alternatives)]) in
  let ids (matches:obligation a b -> Tot bool) =
    arr (fun c -> JStr c.label) (L.filter matches op.cases) in
  let groups = match scope.partitions,scope.transitions with
    | [],[] -> []
    | parts,steps -> [
      ("partitions", JObj (L.map (fun (name,test) ->
        (name,ids (fun c -> test c.stimulus))) parts));
      ("transitions", JObj (L.map (fun (name,step) ->
        (name,ids (fun c -> L.existsb (step c.stimulus) (c.first::c.also)))) steps))] in
  JObj ([
    ("name",JStr op.name);("coverage",JStr op.coverage);("oracle",JStr mode);
    ("domain",op.domain.shape);("codomain",op.codomain.shape);
    ("laws",arr (fun (r,_) -> JStr r.path) op.clauses);
    ("properties",JObj (L.map (fun (key,value) -> (key,JBool value)) op.checks));
    ("cases",arr emit op.cases)] @ groups)

let describe (#a #b:Type0) (op:operation a b) (scope:measures a b) (mode:string) =
  describe_active op scope mode None

let project_measured_active (#a #b:Type0) (scope:measures a b)
    (select:a -> Tot (list rule)) (op:operation a b) : projection =
  Projected (describe_active op scope "finite" (Some select)) []

let project_measured (#a #b:Type0) (scope:measures a b) (op:operation a b) : projection =
  Projected (describe op scope "finite") []

let project (#a #b:Type0) (op:operation a b) : projection =
  project_measured unmeasured op

(* Each closure captures the original stimulus. The native runner can only
   return an ID and an actual observation. It cannot supply a new stimulus. *)
private let checked_projection_active (#a #b:Type0) (mode:string) (scope:measures a b)
    (active:option (a -> Tot (list rule))) (decode:json -> Tot (option b))
    (op:operation a b) : projection =
  let bind (c:obligation a b) : string * judge =
    let check (observation:json) : option json =
      match decode observation with
      | None -> None
      | Some result -> Some (probe op scope c.stimulus result) in
    (op.name ^ "/" ^ c.label, check) in
  Projected (describe_active op scope mode active) (L.map bind op.cases)

private let checked_projection (#a #b:Type0) (mode:string) (scope:measures a b) (decode:json -> Tot (option b))
                         (op:operation a b) : projection =
  checked_projection_active mode scope None decode op

let project_measured_with_active (#a #b:Type0) (scope:measures a b)
    (select:a -> Tot (list rule)) (decode:json -> Tot (option b)) (op:operation a b) : projection =
  checked_projection_active "predicate" scope (Some select) decode op

let project_measured_with (#a #b:Type0) (scope:measures a b)
    (decode:json -> Tot (option b)) (op:operation a b) : projection =
  checked_projection "predicate" scope decode op

let project_with (#a #b:Type0) (decode:json -> Tot (option b)) (op:operation a b) : projection =
  project_measured_with unmeasured decode op

let accepts (#a #b:Type0) (op:operation a b) (x:a) (v:b) : bool =
  L.for_all (fun (_,law) -> law x v) op.clauses

(* Check the selected typed obligations before producing any wire values.
   A false condition emits no operation and invalidates the whole suite. *)
let single (#a #b:Type0) (op:operation a b) =
  L.for_all (fun c -> accepts op c.stimulus c.first &&
    (match c.also with [] -> true | _ -> false)) op.cases

let rejected : projection = Projected JNull []

let certified_active (#a #b:Type0) (scope:measures a b) (select:a -> Tot (list rule)) (op:operation a b)
    (unique:(x:a -> v:b -> w:b ->
      Lemma (requires (accepts op x v /\ accepts op x w)) (ensures (v == w)))) : projection =
  if single op then project_measured_active scope select op else rejected

let certified (#a #b:Type0) (scope:measures a b) (op:operation a b)
    (unique:(x:a -> v:b -> w:b ->
      Lemma (requires (accepts op x v /\ accepts op x w)) (ensures (v == w)))) : projection =
  if single op then project_measured scope op else rejected

(* The exact result is constructed by a total satisfying witness and pinned by uniqueness. *)
noeq type specification (a b:Type0) = {
  title:string; extent:string; input:codec a; output:codec b;
  valid:a -> b -> Tot bool;
  answer:x:a -> Tot (y:b{valid x y});
  unique:x:a -> y:b -> z:b -> Lemma (requires (valid x y /\ valid x z)) (ensures (y == z));
  controls:list (string * bool);
  fixtures:list (string * a)
}

(* Given a satisfying example for each case, uniqueness makes that example
   a complete answer table. The verifier checks the positive examples and
   their codec round trips during generation. The committed table then
   supports execution without either the prover or the extracted checker. *)
let project_measured_exact_with_active (#a #b:Type0) (scope:measures a b)
    (select:a -> Tot (list rule)) (decode:json -> Tot (option b)) (op:operation a b)
    (unique:(x:a -> v:b -> w:b ->
      Lemma (requires (accepts op x v /\ accepts op x w)) (ensures (v == w)))) : projection =
  if single op then checked_projection_active "exact" scope (Some select) decode op else rejected

let project_measured_exact_with (#a #b:Type0) (scope:measures a b)
    (decode:json -> Tot (option b)) (op:operation a b)
    (unique:(x:a -> v:b -> w:b ->
      Lemma (requires (accepts op x v /\ accepts op x w)) (ensures (v == w)))) : projection =
  if single op then checked_projection "exact" scope decode op else rejected

let project_exact_with (#a #b:Type0) (decode:json -> Tot (option b)) (op:operation a b)
    (unique:(x:a -> v:b -> w:b ->
      Lemma (requires (accepts op x v /\ accepts op x w)) (ensures (v == w)))) : projection =
  project_measured_exact_with unmeasured decode op unique

(* A clause owns its guard, observation and deletion probe. Keep the total
   witness and determinacy proof separate. Check the projection against
   both on every supplied alternative, before erasing the observation type. *)
noeq type clause (a b:Type0) = {
  requirement:rule; enabled:a -> Tot bool; holds:a -> b -> Tot bool;
  violate:a -> b -> Tot b
}
let enabled_test (#a #b:Type0) (c:clause a b) (x:a) (v:b) =
  not (c.enabled x) || c.holds x v
let clause_tests (#a #b:Type0) (laws:list (clause a b)) =
  L.map (fun c -> c.requirement,enabled_test c) laws
let clauses_hold (#a #b:Type0) (laws:list (clause a b)) (x:a) (v:b) =
  L.for_all (fun (_,law) -> law x v) (clause_tests laws)
let clause_step (#a #b:Type0) (c:clause a b) (cs:list (clause a b)) (x:a) (v:b)
    : Lemma (clauses_hold (c::cs) x v == (enabled_test c x v && clauses_hold cs x v)) = ()

(* Convert short-circuit evaluation to an explicit conjunction for SMT.
   This traversal uses exactly the guarded predicates of the projected laws. *)
let rec each_test (#a #b:Type0) (cs:list (clause a b)) (x:a) (o:b) : Tot bool (decreases cs) =
  match cs with [] -> true | c::t -> enabled_test c x o && each_test t x o
let rec expand_tests (#a #b:Type0) (cs:list (clause a b)) (x:a) (o:b) : Lemma
  (ensures (clauses_hold cs x o == each_test cs x o)) (decreases cs) =
  match cs with [] -> () | c::t -> clause_step c t x o; expand_tests t x o

(* Bidirectional universal equivalence:
     forall x v. clauses_hold laws x v <==> s.valid x v
   follows from complete (forward), consistent (answer satisfies clauses)
   and s.unique (reverse). Every projected fixture has non-empty active laws,
   distinct law paths, failing active probes and an isolated per-law witness. *)
let distinguish (#a #b:Type0) (s:specification a b) (laws:list (clause a b))
    (complete:(x:a -> v:b -> Lemma (requires (clauses_hold laws x v)) (ensures (s.valid x v))))
    (consistent:(x:a -> Lemma (ensures (clauses_hold laws x (s.answer x))))) =
  let active (x:a) = L.filter (fun c -> c.enabled x) laws in
  let cases = L.map (fun (key,x) ->
    let v : b = s.answer x in
    exact #a #b key x v (L.map (fun (c:clause a b) -> c.violate x v) (active x))) s.fixtures in
  let op : operation a b = {
    name=s.title; coverage=s.extent; domain=s.input; codomain=s.output;
    clauses=clause_tests laws; checks=s.controls; cases
  } in
  let sound (x:a) (v:b) : Lemma (requires (accepts op x v)) (ensures (s.valid x v)) =
    complete x v in
  let equivalent_rev (x:a) (v:b) : Lemma (requires (s.valid x v)) (ensures (accepts op x v)) =
    s.unique x v (s.answer x);
    consistent x in
  let select x = L.map (fun c -> c.requirement) (active x) in
  let distinct_paths = L.noRepeats (L.map (fun (c:clause a b) -> c.requirement.path) laws) in
  let non_empty_active = L.for_all (fun (c:obligation a b) -> Cons? (active c.stimulus)) cases in
  let isolated (law:clause a b) (c:obligation a b) =
    let x = c.stimulus in
    law.enabled x &&
    (let v = law.violate x c.first in
     not (s.valid x v) && L.for_all (fun other ->
       enabled_test other x v = (other.requirement.path <> law.requirement.path)) laws) in
  let probes_fail (c:obligation a b) =
    let x = c.stimulus in
    L.for_all (fun law ->
      let v = law.violate x c.first in
      not (s.valid x v) && not (enabled_test law x v)) (active x) in
  let necessary = L.for_all (fun law -> L.existsb (isolated law) cases) laws in
  if distinct_paths && non_empty_active && single op && L.for_all probes_fail cases && necessary
  then Projected (describe_active op unmeasured "finite" (Some select)) []
  else rejected
