module Receipts
open FStarC.Effect
open FStarC.Json
open FStar.List.Tot
open Model
open Text
open Runtime
open Host
module M = FStarC.List
module L = FStar.List.Tot
module U = FStarC.Util

let routes = ["react";"keyboard";"android";"swift"]
let groups = ["direct";"history";"controls"]

// These rows are test groups. A passing group is not a verdict on every clause.
let selections route : list selection =
  let target = if route="keyboard" then "react" else route in
  let scope = {target;implementation=route} in
  L.map (fun k -> {identity={requirement_id=k;at_scope=scope};ancestors=[];test_id=0}) groups

let digest () =
  let files = L.filter (fun p -> nonempty p && not (ends ".md" p)) (lines (output "git" ["ls-files";"-co";"--exclude-standard";"--";
    "engine";"checks";"targets";"flake.nix";"flake.lock"])) in
  demand (files<>[]) "Cannot identify the source files";
  let paths = TaggedReader.trial_path::files in
  let manifest = output "sha256sum" ("--"::L.sortWith FStar.String.compare paths) in
  demand (L.length (lines manifest)=L.length paths) "Incomplete source fingerprint";
  first (words (U.run_process "digest" "sha256sum" [] (Some manifest)))

let name r =
  match r with
  | Passed -> "Pass" | Failed -> "Fail" | Missing -> "Missing"
  | RuntimeError -> "RuntimeError" | BuildError -> "BuildError" | Blocked -> "Blocked"

let report dest (r:receipt) =
  let row (item:row) =
    let actual = item.breakdown.actual in
    let key = actual.selected.identity in
    let route = key.at_scope.implementation in
    print (route ^ " " ^ key.requirement_id ^ " " ^ name actual.result ^ " " ^ actual.diagnostic);
    JsonAssoc ["route",JsonStr route;"group",JsonStr key.requirement_id;
               "result",JsonStr (name actual.result);"detail",JsonStr actual.diagnostic] in
  let rows = M.map row r.rows in
  let c = r.overall in
  let summary = JsonAssoc ["passed",JsonInt c.passed;"failed",JsonInt c.failed;"errors",JsonInt c.errors] in
  let j = JsonAssoc ["sourceSha256",JsonStr r.revision;"overall",summary;"rows",JsonList rows;"status",JsonInt r.status] in
  write dest (encode j);
  print ("Receipt " ^ dest ^ " " ^ encode summary);
  r.status

let code_of (v:Judge.verdict) : nat & string =
  match v with
  | Judge.Pass -> 0, ""
  | Judge.Fail -> 10, "observations contradict the trial"
  | Judge.Unresolved | Judge.Outside -> 12, "observations leave the trial unresolved"

let judge spec route capture =
  let calls,samples = Evidence.decode capture in
  let checks = [LiveJudge.judge_calls spec calls, L.length calls;
                LiveJudge.judge_scheduled spec samples, L.length samples;
                (if LiveJudge.controls spec calls samples then Judge.Pass else Judge.Fail), 6] in
  let count = L.fold_left (fun n (s:LiveJudge.sample) -> n + L.length s.posts) 0 samples in
  print (route ^ " received " ^ show count ^ " requests");
  M.map2 (fun sel (p:Judge.verdict & nat) ->
    let v,n = p in
    let code,msg = code_of v in
    Verdict.observe sel code (if code = 0 then "checked " ^ show n ^ " cases" else msg))
    (selections route) checks

let run_all live dir =
  let rev = digest () in
  let spec = Elaborate.compile (TaggedReader.resolve true (read TaggedReader.trial_path)) in
  demand (LivePlan.ready spec) "Incomplete trial";
  let schedule = L.concatMap selections routes in
  demand (TreeCheck.schedulable schedule) "Empty or ambiguous schedule";
  let failure result reason (sel:selection) =
    {observed=sel.identity;raw_result=result;detail=reason} in
  let execute route =
    try (
      let capture = if live then Capture.record dir route spec
        else parse (read (path dir (route ^ ".json"))) in
      judge spec route capture)
    with | e -> L.map (failure RuntimeError (U.message_of_exn e)) (selections route) in
  let observations =
    try (if live then Devices.build () else (); L.concatMap (fun xs -> xs) (M.map execute routes))
    with | e -> L.map (failure BuildError (U.message_of_exn e)) schedule in
  let r = Verdict.run_receipt rev schedule observations [] (digest ()=rev) in
  report (if live then path dir "receipt.json" else ".cache/replay.json") r
