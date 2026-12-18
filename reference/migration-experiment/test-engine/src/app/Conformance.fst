module Conformance
open FStarC.Effect
open FStar.List.Tot
open FStarC.Json
open Model
open Text
open OperatingSystem
open Runtime
open Configuration
module L = FStar.List.Tot
module M = FStarC.List
module P = FStarC.Filepath
module U = FStarC.Util

type run = { suite:catalog; repo:string; rev:string; limit:pos; blocked:string }

let result (s:selection) (raw_result:raw) (detail:string) : observation =
  {observed=s.identity;raw_result;detail}

// Resolve external prerequisites before probing the target, importing an
// adapter or launching a runner. Both revisions use the same local boundary.
let required (production:json) (key:string) : ML bool =
  match get key (fields production) with
  | None -> false
  | Some (JsonBool b) -> b
  | _ -> failwith (key ^ " must be a boolean")

let rec missing_source (ctx:run) (ops:list (string & json)) : ML (option string) =
  match ops with
  | [] -> None
  | (_,op)::rest ->
    let source = label op "source" in
    let kind = output "git" ["--no-replace-objects";"--literal-pathspecs";"-C";ctx.repo;
        "ls-tree";"--full-tree";"--format=%(objecttype)";ctx.rev;"--";source] in
    if kind = "blob" then missing_source ctx rest
    else Some (source ^ " / " ^ label op "export")

let invoke (ctx:run) (s:selection) (j:job) : ML observation =
  let k = s.identity in
  with_file (fun result_file ->
    let env = [
      "TEST_SPEC=" ^ ctx.suite.base; "TEST_REPO=" ^ ctx.repo; "TEST_REVISION=" ^ ctx.rev;
      "TEST_REQUIREMENT=" ^ k.requirement_id; "TEST_SCOPE=" ^ k.at_scope.implementation;
      "TEST_TARGET=" ^ k.at_scope.target; "TEST_BINDING=" ^ encode j.production;
      "TEST_ACCESS=offline"; "TEST_RESULT=" ^ result_file
    ] in
    let code = spawn ctx.suite.base env (j.command @ [j.file]) ctx.limit in
    let message = trim (read result_file) in
    if code = 126 || code = 127 then result s Blocked "Runner unavailable"
    else if code = 124 then result s RuntimeError "Runner timed out"
    else Verdict.observe s code (if message = "" then "Exit " ^ show code else take 4096 message))

let execute (ctx:run) (s:selection) : ML observation =
  try
    let j = prepare ctx.suite s in
    if not (regular j.file) then result s Missing ("Missing test-" ^ show s.test_id)
    else if required j.production "requiresOnline" then result s Blocked "Requires online infrastructure. Execution is offline"
    else if required j.production "requiresSimulator" then result s Blocked "Requires an iOS simulator. Simulator execution is disabled"
    else if not (regular (path ctx.suite.base j.adapter)) then result s BuildError ("Missing adapter " ^ j.adapter)
    else if ctx.blocked <> "" then result s Blocked ctx.blocked
    else (
      match missing_source ctx (fields (field j.production "operations")) with
      | Some reason -> result s Failed ("Missing required production source " ^ reason)
      | None -> (try invoke ctx s j with | e -> result s RuntimeError (U.message_of_exn e))
    )
  with | e -> result s BuildError (U.message_of_exn e)

let predictions (c:catalog) (repo:string) (requested:option string) : ML (list prediction) =
  let paths = match requested with
    | Some p -> [P.normalize_file_path p]
    | None -> M.filter regular [path repo "EXPECTATIONS.pkl";path c.base "EXPECTATIONS.pkl"] in
  match paths with
  | [] -> []
  | p::_ ->
    let keys = TreeCheck.keys (TreeCheck.flatten [] c.tree) in
    let profile = expect "No expectation profile" (L.nth (evaluate c.base [p]) 0) in
    let ps = M.map (fun j ->
      let predicted = {requirement_id=label j "id";
        at_scope={target=label j "target";implementation=label j "scope"}} in
      demand (contains predicted keys) "Expectation has no matching scope";
      let desired = match label j "expected" with
        | "expected_pass" -> ExpectedPass | "expected_fail" -> ExpectedFail
        | _ -> failwith "Unknown expectation" in
      {predicted;desired}) (array profile "expectations") in
    demand (distinct (L.map (fun p -> p.predicted) ps)) "Duplicate expectation"; ps

let checked (c:catalog) (target:string) (override:option string) (seconds:pos) : ML run =
  let t = field (field c.config "targets") target in
  let repo = P.normalize_file_path (or_else (absolute c.base (label t "path")) override) in
  let rev = label t "revision" in
  let bytes = FStar.String.length rev in
  demand ((bytes = 40 || bytes = 64) && L.for_all (fun c -> digit c || (code c >= 97 && code c <= 102)) (chars_of rev))
    "Expected a full, lowercase Git revision";
  let actual = head_or_empty repo in
  let blocked = if actual = rev then "" else "Pinned Git revision is unavailable or HEAD differs" in
  {suite=c;repo;rev;limit=seconds;blocked}

let name (r:raw) =
  match r with
  | Passed -> "Pass" | Failed -> "Fail" | BuildError -> "BuildError"
  | Missing -> "Missing" | RuntimeError -> "RuntimeError" | Blocked -> "Blocked"

let counts_json (c:counts) = JsonAssoc [
  ("passed",JsonInt c.passed); ("failed",JsonInt c.failed); ("errors",JsonInt c.errors)]

let report_row (c:catalog) (r:row) : ML json =
  let e = r.breakdown in
  let o = e.actual in
  let s = o.selected in
  let k = s.identity in
  let binding = try (prepare c s).production with | _ -> JsonNull in
  let comparison = match e.comparison_result with
  | None -> []
  | Some cmp -> [("expected",JsonStr (if cmp.expected=ExpectedPass then "Pass" else "Fail"));("matched",JsonBool cmp.matched)] in
  let summary = match lines o.diagnostic with h::_ -> h | [] -> "" in
  let why = if o.result = Passed then "" else "  " ^ take 280 summary in
  print (pad 11 (name o.result) ^ "  " ^ pad 9 k.requirement_id ^ "  " ^ k.at_scope.implementation ^ why);
  JsonAssoc ([
    ("requirement",JsonStr k.requirement_id);("scope",JsonStr k.at_scope.implementation);
    ("target",JsonStr k.at_scope.target);("test",JsonInt s.test_id);
    ("binding",binding);("result",JsonStr (name o.result));("detail",JsonStr o.diagnostic);
    ("descendants",counts_json r.descendants)] @ comparison)

let report (c:catalog) (receipt:receipt) (destination:option string) : ML nat =
  let rows = M.map (report_row c) receipt.rows in
  let totals = receipt.overall in
  let comparisons = receipt.comparison_counts in
  let comparison = if comparisons.pass_total + comparisons.fail_total = 0 then [] else
    [("expectations",JsonAssoc [
      ("expectedPass",JsonInt comparisons.pass_total);("matchedPass",JsonInt comparisons.pass_matches);
      ("expectedFail",JsonInt comparisons.fail_total);("matchedFail",JsonInt comparisons.fail_matches)])] in
  let data = JsonAssoc ([("revision",JsonStr receipt.revision); ("overall",counts_json totals);
                         ("rows",JsonList rows);("status",JsonInt receipt.status)] @ comparison) in
  (match destination with None -> () | Some p -> write p (encode data ^ "\n"));
  print ("Overall  " ^ show totals.passed ^ " passed, " ^ show totals.failed ^ " failed, " ^
    show totals.errors ^ " incomplete");
  if comparison <> [] then
    print ("Expectation  " ^ show comparisons.pass_matches ^ "/" ^ show comparisons.pass_total ^
           " expected passes, " ^ show comparisons.fail_matches ^ "/" ^ show comparisons.fail_total ^
           " expected failures matched");
  receipt.status
