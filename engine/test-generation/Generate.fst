module Generate

// Closed grammar, open parameters. No application types, operations or IDs here.
type modifier (event state condition feature:Type0) =
  | Basic
  | When : event -> modifier event state condition feature
  | While : state -> modifier event state condition feature
  | If : condition -> modifier event state condition feature
  | Where : feature -> modifier event state condition feature

type point =
  | InScope
  | BeforeEvent | AfterEvent
  | EnterState | DuringState | LeaveState
  | ConditionTrue | ConditionFalse
  | FeatureOn | FeatureOff

// Boundary probes establish applicability only. No converse is inferred.
let active (p:point) : bool =
  match p with
  | BeforeEvent | LeaveState | ConditionFalse | FeatureOff -> false
  | InScope | AfterEvent | EnterState | DuringState | ConditionTrue | FeatureOn -> true

// Variables supply the operations. Only the grammar determines their ordering,
// observation points and whether two steps share the same live fixture.
noeq type bindings (e s c f op:Type0) = {
  baseline : op;
  around_event : e -> Tot (op & op);
  within_state : s -> Tot (op & op & op);
  alternatives : c -> Tot (op & op);
  profiles : f -> Tot (op & op)
}

type schedule (op:Type0) = list (point & op)
type experiment (a op:Type0) = { input : a; steps : schedule op }

let schedules (#e #s #c #f #op:Type0)
              (b:bindings e s c f op) (m:modifier e s c f) : list (schedule op) =
  match m with
  | Basic -> [[InScope, b.baseline]]
  | When evt ->
    let before, fire = b.around_event evt in
    [[BeforeEvent, before; AfterEvent, fire]]
  | While st ->
    let enter, hold, leave = b.within_state st in
    [[EnterState, enter; DuringState, hold; LeaveState, leave]]
  | If cond ->
    let yes, no = b.alternatives cond in
    [[ConditionTrue, yes]; [ConditionFalse, no]]
  | Where feature ->
    let on, off = b.profiles feature in
    [[FeatureOn, on]; [FeatureOff, off]]

let derive (#e #s #c #f #op #a:Type0) (b:bindings e s c f op)
           (m:modifier e s c f) (xs:list a) : list (experiment a op) =
  let paths = schedules b m in
  FStar.List.Tot.concatMap
    (fun x -> FStar.List.Tot.map (fun path -> {input=x; steps=path}) paths) xs
