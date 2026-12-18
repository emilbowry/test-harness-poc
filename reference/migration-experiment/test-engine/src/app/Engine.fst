module Engine
open FStarC.Effect
open FStar.List.Tot
open Text
open Model
open Runtime
open Configuration
open Conformance
open OperatingSystem
module M = FStarC.List
module L = FStar.List.Tot
module U = FStarC.Util

let rec options (xs:list string) (acc:list (string & string)) : ML (list (string & string)) =
  match xs with
  | [] -> acc
  | key::v::t ->
    demand (contains key ["--spec";"--target";"--scope";"--requirement";"--repo";"--receipt";
                          "--expectations";"--timeout";"--only"]) ("Unknown option " ^ key);
    demand (not (contains key (L.map fst acc))) ("Duplicate " ^ key);
    options t ((key,v)::acc)
  | _ -> failwith "Missing option value"

let rec lookup (xs:list (string & string)) (key:string) : Tot (option string) =
  match xs with | [] -> None | (k,v)::t -> if key=k then Some v else lookup t key

let select_ids (only:option string) (ss:list selection) : ML (list selection) =
  match only with
  | None -> ss
  | Some ids ->
    let names = FStar.String.split [','] ids in
    let known = L.map (fun s -> s.identity.requirement_id) ss in
    M.iter (fun id -> demand (contains id known) ("Unknown or out-of-scope requirement " ^ id)) names;
    L.filter (fun s -> contains s.identity.requirement_id names) ss

let validate (c:catalog) (schedule:list selection) : ML nat =
  let ok = M.map (fun s ->
    try
      let j = prepare c s in
      let supplied = regular j.file in
      let linked = if supplied then regular (path c.base j.adapter) else false in
      if not linked then err (s.identity.requirement_id ^ " " ^ s.identity.at_scope.target ^
        (if supplied then " missing adapter" else " missing test"));
      linked
    with | e -> err (U.message_of_exn e); false) schedule in
  print (show (size c.nodes) ^ " requirements, " ^ show (size (L.filter (fun b -> b) ok)) ^
         "/" ^ show (size ok) ^ " bindings ready");
  if L.for_all (fun b -> b) ok then 0 else 2

let index_file (c:catalog) : ML nat =
  let entries = L.map (fun x ->
    let n = x.metadata in
    let folder = drop (FStar.String.length c.base + 1) n.folder in
    "- [" ^ n.rid ^ "](" ^ folder ^ "/REQUIREMENT.md) " ^ n.description) c.nodes in
  write (path c.base "INDEX.md") ("# Requirements\n\n" ^ join "\n" entries ^ "\n"); 0

let cli (args:list string) : ML nat =
  match args with
  | _::cmd::rest ->
    let opts = options rest [] in
    let arg = lookup opts in
    let c = load (or_else "." (arg "--spec")) in
    let all = TreeCheck.flatten [] c.tree in
    if cmd="index" then index_file c else
    let chosen = match arg "--target" with
      | None -> if cmd = "validate" then all else failwith "Specify --target"
      | Some target -> TreeCheck.select target (arg "--scope") (arg "--requirement") all in
    let plan = select_ids (arg "--only") chosen in
    demand (TreeCheck.schedulable plan) "Empty or ambiguous selection";
    if cmd="validate" then validate c plan else (
      demand (cmd="run") "Expected run, validate or index";
      let seconds = natural (or_else "300" (arg "--timeout")) in
      if seconds=0 then failwith "Timeout must be positive" else (
        let target = expect "Specify --target" (arg "--target") in
        let ctx = checked c target (arg "--repo") seconds in
        let ps = predictions c ctx.repo (arg "--expectations") in
        let observations = M.map (execute ctx) plan in
        let head = head_or_empty ctx.repo in
        let stable = ctx.blocked <> "" || head = ctx.rev in
        report c (Verdict.run_receipt ctx.rev plan observations ps stable) (arg "--receipt")))
  | _ -> failwith "test-engine run --spec DIR --target NAME [--scope SCOPE] [--requirement ID] [--only ID,ID] [--receipt FILE]"

let main () : ML unit =
  let code = try cli (FStarC.Getopt.cmdline ()) with | e -> err (U.message_of_exn e); 2 in
  exit code
