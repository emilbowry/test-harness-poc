module Model

type raw = | Passed | Failed | BuildError | RuntimeError | Missing | Blocked
type expectation = | ExpectedPass | ExpectedFail

type scope = { target: string; implementation: string }
type binding = { applies: scope; test: nat }
type requirement = {
  id: string;
  prose: string;
  specialisations: list nat;
  tests: list nat;
  bindings: list binding
}
type forest =
  | Empty
  | Branch : item:requirement -> children:forest -> siblings:forest -> forest

type key = { requirement_id: string; at_scope: scope }
type selection = { identity: key; ancestors: list string; test_id: nat }
type observation = { observed: key; raw_result: raw; detail: string }
type prediction = { predicted: key; desired: expectation }
type outcome = { selected: selection; result: raw; diagnostic: string }
type comparison = { expected: expectation; matched: bool }
type entry = { actual: outcome; comparison_result: option comparison }
type counts = { passed: nat; failed: nat; errors: nat }
type row = { breakdown: entry; descendants: counts }
type matches = { pass_total: nat; pass_matches: nat; fail_total: nat; fail_matches: nat }
type receipt = {
  revision: string;
  overall: counts;
  comparison_counts: matches;
  rows: list row;
  status: nat
}

// Unknown means we cannot establish instrumentation. A zero count is known.
type instrumentation = | Unknown | NonExecutable | Executable : hits:nat -> instrumentation
type source = { path: string; line: pos }
type exclusion = { location: source; reason: string; evidence: string; assumptions: string }
type sample = {
  where_: source;
  changed: bool;
  measure: instrumentation;
  exclusion_request: option exclusion
}
type line_counts = { hit: nat; uncovered: nat; unknown: nat }
type coverage = { unadjusted: line_counts; eligible: line_counts; gate: bool }

let rec size (#a:Type) (xs:list a) : Tot nat =
  match xs with | [] -> 0 | _::tail -> 1 + size tail

let rec contains (#a:eqtype) (x:a) (xs:list a) : Tot bool =
  match xs with | [] -> false | h::t -> x = h || contains x t

let rec distinct (#a:eqtype) (xs:list a) : Tot bool =
  match xs with | [] -> true | h::t -> not (contains h t) && distinct t
