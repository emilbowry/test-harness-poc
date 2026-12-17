module Interactions
open FStarC.Effect
open FStarC.Json
open FStar.List.Tot
open Text
open Host
open Runtime
open Devices
module M = FStarC.List
module L = FStar.List.Tot
module U = FStarC.Util
module S = FStar.String

type driver = string -> string -> ML json

let with_probe (#a:Type0) (device:option string) (body:driver -> ML a) : ML a =
  let args = match device with
    | None -> ["node";"targets/react/binding/probe.mjs"]
    | Some id -> ["xcodebuild";"-quiet"] @ project @ ["-destination";"platform=iOS Simulator,id=" ^ id;
        "-parallel-testing-enabled";"NO";"test-without-building"] in
  let pid = detached "timeout" (["--kill-after=5s";"240s"] @ args) in
  let perform op v = match device,op with
    | Some id,"capture" -> run "xcrun" ["simctl";"io";id;"screenshot";v] 30; JsonNull
    | _ -> Fixture.driver op v in
  let value = try (
    demand (bool_field (Fixture.driver_response 2400) "ready") "Driver unavailable";
    body perform)
    with | e -> stop pid; raise e in
  Fixture.driver_command "stop" "";
  demand (U.waitpid pid = Inl 0) "UI probe failed"; value

let unescape s =
  replace "&amp;" "&" (replace "&lt;" "<" (replace "&gt;" ">" (replace "&quot;" "\"" (replace "&apos;" "'" s))))

let tree () =
  let xml = query ["exec-out";"uiautomator";"dump";"/dev/tty"] in
  demand (has "</hierarchy>" xml) "Incomplete accessibility tree";
  M.filter_map (fun item ->
    if not (starts "node " item) then None else
    let tag = trim (fst (split ">" item)) in
    let pairs = Ears.attributes_of [] (drop 5 (if ends "/" tag then Ears.chop 1 tag else tag)) in
    let id = find "resource-id" pairs in
    if id="" || find "package" pairs<>"dev.poc.pocket" then None else Some (id,pairs))
    (S.split ['<'] xml)

let android_driver () : ML driver =
  let nodes = mk_ref ([] <: list (string & Ears.attributes)) in
  let attr name key = unescape (find key (find name (U.read nodes))) in
  let tap name =
    let raw = attr name "bounds" in
    let coords = M.map natural (L.filter nonempty (S.split ['[';']';','] raw)) in
    match coords with
    | [x;y;r;b] -> shell ["input";"tap";show ((x+r)/2);show ((y+b)/2)]
    | _ -> failwith ("Missing bounds " ^ raw) in
  fun op v ->
    match op with
    | "launch" -> launch (); JsonNull
    | "type" ->
      demand (L.for_all (fun c -> c=' ' || Ears.letter c) (chars_of v)) "ADB requires ASCII input";
      tap "draft";
      // Move through trailing spaces as well. MOVE_END can stop before them.
      let moves = L.map (fun _ -> "KEYCODE_DPAD_RIGHT") (chars_of (attr "draft" "text")) in
      if moves<>[] then shell (["input";"keyevent"] @ moves) else ();
      shell ["input";"text";replace " " "%s" v]; JsonNull
    | "tap" -> tap (FStarC.String.lowercase v); JsonNull
    | "capture" ->
      shell ["screencap";"-p";"/sdcard/pocket.png"];
      adb ["pull";"/sdcard/pocket.png";v]; JsonNull
    | "read" ->
      U.write nodes (tree ());
      let present k = Some? (lookup k (U.read nodes)) in
      JsonAssoc ["draft",JsonStr (attr "draft" "text");
                 "submit",JsonBool (attr "submit" "enabled"="true");
                 "retry",JsonBool (present "retry" && attr "retry" "enabled"="true");
                 "status",JsonStr (if present "status" then attr "status" "text" else "")]
    | _ -> failwith ("Unknown UI primitive " ^ op)
