module Coverage
open Model

let justified (x:sample) =
  match x.exclusion_request with
  | None -> false
  | Some e -> e.location = x.where_ && e.reason <> "" && e.evidence <> "" && e.assumptions <> ""

let include_line (adjust:bool) (x:sample) =
  x.changed && (not adjust || not (justified x) || x.measure = Unknown)

let rec intersect (adjust:bool) (xs:list sample) : Tot (list sample) =
  match xs with
  | [] -> []
  | h::t ->
    let tail = intersect adjust t in
    if include_line adjust h && h.measure <> NonExecutable then h::tail else tail

let rec tally (xs:list sample) : Tot line_counts =
  match xs with
  | [] -> { hit=0; uncovered=0; unknown=0 }
  | h::t ->
    let acc = tally t in
    match h.measure with
    | Unknown -> { acc with unknown=acc.unknown+1 }
    | NonExecutable -> acc
    | Executable n -> if n = 0 then { acc with uncovered=acc.uncovered+1 }
                      else { acc with hit=acc.hit+1 }

let enough (threshold:nat) (c:line_counts) =
  threshold <= 100 && c.unknown = 0 && 100 * c.hit >= threshold * (c.hit + c.uncovered)

let evaluate (instrumented:bool) (threshold:nat) (xs:list sample) : coverage =
  let raw_counts = tally (intersect false xs) in
  let adjusted = tally (intersect true xs) in
  { unadjusted=raw_counts; eligible=adjusted;
    gate=instrumented && raw_counts.unknown = 0 && enough threshold adjusted }

type unit_job = { result:raw; reported:bool }
type unit_verdict = { report:coverage; instrumented:bool; exit_code:nat }

let rec all_reported (jobs:list unit_job) : Tot bool =
  match jobs with
  | [] -> true
  | h::t -> h.reported && all_reported t

let rec unit_counts (jobs:list unit_job) : Tot counts =
  match jobs with
  | [] -> Verdict.zero
  | h::t -> Verdict.add h.result (unit_counts t)

let unit_status (stable has_data:bool) (jobs:list unit_job) (threshold:nat)
                (data:list sample) : unit_verdict =
  let measured = stable && has_data && jobs <> [] && all_reported jobs in
  let report = evaluate measured threshold data in
  let c = unit_counts jobs in
  let code = if not measured || report.unadjusted.unknown > 0 || c.errors > 0 then 2
             else if report.gate && c.failed = 0 then 0 else 1 in
  { report; instrumented=measured; exit_code=code }
