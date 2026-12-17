module Plan

open Domain

// Parent scope travels with each clause. Each has its own modifier.
type batch = {
  resolved : contract;
  cases : list (Generate.experiment (Variables.witness resolved) Variables.treatment)
}
type plan = | Ready : list batch -> plan | Gap : origin -> plan

let build (t:contract) : option batch =
  let caps = Variables.provides t.owner in
  if not (FStar.List.Tot.mem (Variables.needs t.obligation) caps &&
          Variables.available t.governed_by caps) then None
  else
    let cases = Generate.derive Variables.instructions t.governed_by (Variables.supply t) in
    if cases = [] then None
    else Some {resolved=t; cases=cases}

let rec prepare (cs:list clause) : Tot plan (decreases cs) =
  match cs with
  | [] -> Ready []
  | c::tail ->
    let t = Interpret.parse c in
    if not (Recover.justified c t) then Gap c.origin
    else match build t with
    | None -> Gap c.origin
    | Some batch ->
      match prepare tail with
      | Gap reason -> Gap reason
      | Ready rest -> Ready (batch :: rest)
