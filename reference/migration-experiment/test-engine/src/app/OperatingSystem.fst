module OperatingSystem
open FStarC.Effect
open FStar.List.Tot
open Text
module U = FStarC.Util
module P = FStarC.Filepath
module L = FStar.List.Tot

// The process runtime receives argv, never a command string. A deadline applies
// to the whole command group, including child compilers and observers.
let spawn (cwd:string) (environment arguments:list string) (seconds:pos) : ML nat =
  let args = ["env";"--chdir=" ^ cwd;"--"] @ environment @
             ["timeout";"--kill-after=5s";show seconds ^ "s"] @ arguments in
  let pid = U.create_process "env" args in
  match U.waitpid pid with
  | Inl n -> if n >= 0 then n else 125
  | Inr _ -> 125

let regular (p:string) : ML bool =
  if P.file_exists p then not (P.is_directory p) else false

let output (program:string) (args:list string) : ML string =
  trim (U.run_process "test-engine" "timeout" (["--kill-after=5s";"30s";program] @ args) None)

let with_file (#a:Type0) (use_file:string -> ML a) : ML a =
  let fn = output "mktemp" ["-t";"test-engine.XXXXXXXXXX"] in
  let ok = if nonempty fn then regular fn else false in
  if not ok then failwith "Cannot create temporary file"
  else (
    let answer = try use_file fn with | e -> (U.delete_file fn; raise e) in
    U.delete_file fn; answer)

let resolve (repo rev:string) : ML string =
  output "git" ["--no-replace-objects";"-C";repo;"rev-parse";"--verify";
                "--end-of-options";rev ^ "^{commit}"]

let head_or_empty (repo:string) : ML string =
  try resolve repo "HEAD" with | _ -> ""

let names (dir:string) : ML (list string) =
  L.sortWith FStar.String.compare (P.readdir dir)
