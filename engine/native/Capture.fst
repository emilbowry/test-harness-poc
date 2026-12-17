module Capture
open FStarC.Effect
open FStarC.Json
open FStar.List.Tot
open Text
open Runtime
open Host
open LivePlan
open Interactions
module M = FStarC.List
module L = FStar.List.Tot
module U = FStarC.Util
module T = FStarC.Time

let invoke target xs =
  let prog,args = match target with
    | "react" | "keyboard" -> "node",["targets/react/build/export.cjs"]
    | "android" -> "java",["-jar";"targets/android/binding/build/export.jar"]
    | "swift" -> "targets/swift/build/export-swift",[]
    | _ -> failwith ("Unknown target " ^ target) in
  let raw = output prog (args @ M.map b64 xs) in
  let rows = lines raw in
  demand (L.length rows=L.length xs) ("Incomplete export result from " ^ target);
  M.map (fun row ->
    let decision,text = split ":" row in
    demand (decision="true" || decision="false") "Invalid eligibility result";
    decision="true",un64 text) rows

let direct target spec =
  let xs = L.map Evidence.string_of_text (inputs spec) in
  let results = invoke target xs in
  let repeated = invoke target (L.map snd results) in
  M.map3 (fun x (eligible,y) (_,z) ->
    JsonAssoc ["raw",JsonStr x;"eligible",JsonBool eligible;"text",JsonStr y;"second",JsonStr z])
    xs results repeated

let trace (target dir:string) spec (interact:driver) =
  let queue = mk_ref ([] <: list string) in
  let pictures = mk_ref ([] <: Domain.text) in
  let prior = mk_ref JsonNull in
  let tap name =
    if target="keyboard" then
      interact "enter" (if name="Submit" && not (bool_field (U.read prior) "submit") then "Draft" else name)
    else interact "tap" name in
  let steps = schedule spec in
  let execute (pair:nat & step) : ML json =
    let i,s = pair in
    let start = T.get_time_of_day_ms () in
    let _ = match s with
      | Launch -> interact "launch" ""
      | Append x -> interact "type" (Evidence.string_of_text x)
      | Send | Retry ->
        let _ = tap (if s=Retry then "Retry" else "Submit") in
        await "No HTTP reception" 100 (fun () -> Fixture.incoming ()<>[]); JsonNull
      | Again -> tap "Submit"
      | Look -> JsonNull
      | Release answer ->
        (match U.read queue with
         | [] -> failwith "No held exchange"
         | d::tail -> U.write queue tail; Fixture.release d answer); JsonNull in
    U.sleep 220;
    let view = interact "read" "" in
    U.write prior view;
    let elapsed = T.get_time_of_day_ms () - start in
    if i=L.length steps then U.sleep 300 else ();
    let posts = Fixture.collect () in
    U.write queue (U.read queue @ L.map fst posts);
    let code = first (command s) in
    if target<>"keyboard" && mem code [0;2;6;7] && not (mem code (U.read pictures)) then (
      let _ = interact "capture" (path dir (target ^ "-" ^ show code ^ ".png")) in
      U.write pictures (code::U.read pictures)) else ();
    print (target ^ " " ^ show i ^ " " ^ encode view ^ " requests=" ^ show (L.length posts));
    JsonAssoc ["command",JsonList (L.map (fun (x:Domain.scalar) -> JsonInt x) (command s)); "view",view;
               "requests",JsonList (L.map snd posts); "elapsed_ms",JsonInt elapsed] in
  M.map execute (enumerate 1 steps)

let record (dir target:string) spec =
  let calls = direct target spec in
  let execute driver = trace target dir spec driver in
  let rows = Fixture.serve false (fun () -> match target with
    | "swift" -> Devices.simulator (fun id -> with_probe (Some id) execute)
    | "android" -> Devices.android false (fun () -> execute (android_driver ()))
    | _ -> with_probe None execute) in
  let capture = JsonAssoc ["calls",JsonList calls;"trace",JsonList rows] in
  write (path dir (target ^ ".json")) (encode capture ^ "\n");
  capture
