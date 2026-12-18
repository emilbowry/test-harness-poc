module Verdict
open Model

let zero : counts = { passed=0; failed=0; errors=0 }
let add (r:raw) (acc:counts) : counts =
  match r with
  | Passed -> { acc with passed=acc.passed+1 }
  | Failed -> { acc with failed=acc.failed+1 }
  | _ -> { acc with errors=acc.errors+1 }

let error (r:raw) = r <> Passed && r <> Failed
let same (r:raw) (e:expectation) =
  (r = Passed && e = ExpectedPass) || (r = Failed && e = ExpectedFail)

let rec read (s:selection) (os:list observation) : Tot outcome =
  match os with
  | [] -> { selected=s; result=Missing; diagnostic="No observation" }
  | o::t -> if o.observed = s.identity
            then { selected=s; result=o.raw_result; diagnostic=o.detail }
            else read s t

// The schedule, never the number of responses, determines receipt cardinality.
let rec resolve (plan:list selection) (os:list observation) : Tot (list outcome) =
  match plan with | [] -> [] | h::t -> read h os :: resolve t os

let rec predict (o:outcome) (es:list prediction) : Tot (option comparison) =
  match es with
  | [] -> None
  | e::t -> if o.selected.identity = e.predicted
            then Some { expected=e.desired; matched=same o.result e.desired }
            else predict o t

let rec compare_all (xs:list outcome) (es:list prediction) : Tot (list entry) =
  match xs with
  | [] -> []
  | h::t -> { actual=h; comparison_result=predict h es } :: compare_all t es

let rec overall_counts (xs:list entry) : Tot counts =
  match xs with | [] -> zero | h::t -> add h.actual.result (overall_counts t)

let below (k:key) (s:selection) =
  k.at_scope = s.identity.at_scope && contains k.requirement_id s.ancestors

let rec rollup (k:key) (xs:list entry) : Tot counts =
  match xs with
  | [] -> zero
  | h::t ->
    let rest = rollup k t in
    if below k h.actual.selected then add h.actual.result rest else rest

let rec annotate (all:list entry) (xs:list entry) : Tot (list row) =
  match xs with
  | [] -> []
  | h::t -> { breakdown=h; descendants=rollup h.actual.selected.identity all } :: annotate all t

let rec summary (xs:list entry) : Tot matches =
  match xs with
  | [] -> { pass_total=0; pass_matches=0; fail_total=0; fail_matches=0 }
  | h::t ->
    let r = summary t in
    match h.comparison_result with
    | None -> r
    | Some c ->
      let n = if c.matched then 1 else 0 in
      if c.expected = ExpectedPass
      then { r with pass_total=r.pass_total+1; pass_matches=r.pass_matches+n }
      else { r with fail_total=r.fail_total+1; fail_matches=r.fail_matches+n }

let exit_status (c:counts) =
  if c.errors > 0 || c.passed + c.failed = 0 then 2
  else if c.failed > 0 then 1 else 0

let compose (rev:string) (plan:list selection) (os:list observation) (es:list prediction) : receipt =
  let xs = compare_all (resolve plan os) es in
  let c = overall_counts xs in
  { revision=rev; overall=c; comparison_counts=summary xs; rows=annotate xs xs; status=exit_status c }

// The command protocol reserves 10 for an assertion. A native unit runner
// may additionally report its own failing suite with status 1.
let classify (unit_runner:bool) (code:nat) : raw =
  if code = 0 then Passed
  else if code = 10 || (unit_runner && code = 1) then Failed
  else if code = 11 then BuildError
  else if code = 12 then Missing
  else if code = 13 then Blocked
  else RuntimeError

// A process exit alone cannot attest to an exercised requirement. A
// successful runner must supply a canonical positive case count as well.
let completed (detail:string) : Tot nat =
  match FStar.String.split [' '] detail with
  | ["checked"; digits; "cases"] ->
    (match Text.decimal digits with
     | Some n -> if detail = "checked " ^ Text.show n ^ " cases" then n else 0
     | None -> 0)
  | _ -> 0

let observe (s:selection) (code:nat) (detail:string) : observation =
  if code = 0 && completed detail = 0 then
    { observed=s.identity; raw_result=RuntimeError; detail="Runner returned without completed observations" }
  else { observed=s.identity; raw_result=classify false code; detail=detail }

let rec check_revision (stable:bool) (xs:list observation) : Tot (list observation) =
  match xs with
  | [] -> []
  | h::t ->
    let x = if stable then h else { h with raw_result=Blocked; detail="Target changed during execution" } in
    x :: check_revision stable t

let run_receipt (rev:string) (plan:list selection) (os:list observation) (es:list prediction)
                (stable:bool) : receipt =
  compose rev plan (check_revision stable os) es
