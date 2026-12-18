module Pocket
open FStarC.Effect
open FStar.List.Tot
open Text
open Host
open Runtime
module M = FStarC.List
module L = FStar.List.Tot
module U = FStarC.Util
module R = TaggedReader
module X = XmlReader

let proof_dir = ".cache/proofs"
let verify modules =
  let folders = L.filter FStarC.Filepath.is_directory (L.map (path "engine") (OperatingSystem.names "engine")) in
  let flags = ["--cache_checked_modules";"--cache_dir";proof_dir;"--include";proof_dir] @
    L.concatMap (fun dir -> ["--include";dir]) folders in
  M.iter (fun file -> run "fstar.exe" (flags @ [file ^ ".fst"]) 120) modules

let foundations = ["engine/test-generation/Generate";"engine/domain/Domain"]
let tagged_checks () =
  let base,trial = Regression.markdown () in
  write (path proof_dir "TaggedSource.fst") (R.data "TaggedSource" base);
  write (path proof_dir "TrialSource.fst") (R.data "TrialSource" trial);
  verify (foundations @ ["engine/domain/Tagged";path proof_dir "TaggedSource";path proof_dir "TrialSource";
    "engine/judge/Judge";"engine/judge/Comparison";"engine/requirement-to-type/Elaborate";
    "engine/type-to-requirement/Readback";"engine/variables/Submission";"engine/variables/Variables";
    "engine/test-generation/Contrast";"engine/native/LivePlan";"engine/native/LiveJudge";
    "checks/TaggedChecks";"checks/Mutations"])

let xml_checks file =
  let data = if file=X.example then Regression.xml () else X.data (X.resolve file) in
  write (path proof_dir "Source.fst") data;
  verify (foundations @ [path proof_dir "Source";"engine/requirement-to-type/Interpret";
    "engine/type-to-requirement/Recover";"engine/variables/Variables";"engine/judge/Judge";
    "engine/runner/Plan";"engine/runner/Summary";"checks/Checks"] @
    (if file=X.example then ["checks/Example"] else []))

let cli args : ML nat =
  match args with
  | [_;"http"] -> Fixture.handle (); 0
  | [_;"build"] -> Devices.build (); 0
  | [_;"demo"] -> Devices.build (); Devices.demo (); 0
  | [_;"check"] -> mkdir proof_dir; tagged_checks (); xml_checks X.example; 0
  | [_;"check-tagged"] -> mkdir proof_dir; tagged_checks (); 0
  | [_;"check-xml";file] -> mkdir proof_dir; xml_checks file; 0
  | [_;"xml";file] -> print (X.data (X.resolve file)); 0
  | [_;"tagged";file] -> print (R.data "TaggedSource" (R.resolve false (read file))); 0
  | [_;"trial";file] -> print (R.data "TrialSource" (R.resolve true (read file))); 0
  | [_;"replay"] -> Receipts.run_all false "evidence"
  | [_;"replay";dir] -> Receipts.run_all false dir
  | [_;"test"] ->
    mkdir ".cache";
    let dir = Fixture.fresh ".cache/capture" in
    print ("Recording in " ^ dir);
    Receipts.run_all true dir
  | _ -> failwith "Use pocket check, check-tagged, check-xml FILE, xml FILE, tagged FILE, trial FILE, build, test, demo or replay [DIR]"

let main () : ML unit =
  let status = try cli (FStarC.Getopt.cmdline ()) with | e -> err (U.message_of_exn e); 2 in
  exit status
