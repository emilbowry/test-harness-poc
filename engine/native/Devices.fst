module Devices
open FStarC.Effect
open FStar.List.Tot
open FStarC.Json
open Text
open Runtime
open Host
module U = FStarC.Util
module M = FStarC.List
module L = FStar.List.Tot
module P = FStarC.Filepath

let configure () =
  let root = output "pwd" [] in
  let home = path root ".cache/home" in
  let android = path home "android" in
  let sdk = setting "POC_ANDROID_SDK" (env "POCKET_SDK") in
  let bin = ["/platform-tools";"/emulator";"/cmdline-tools/20.0/bin"] in
  M.iter (fun (k,v) -> U.putenv k v)
    ["PROJECT_LOCAL_HOME",home; "GRADLE_USER_HOME",path home "gradle";
     "ANDROID_HOME",sdk; "ANDROID_USER_HOME",android; "ANDROID_EMULATOR_HOME",android;
     "ANDROID_AVD_HOME",path android "avd";
     "ANDROID_MAVEN_REPO",setting "POC_MAVEN_REPO" (env "POCKET_MAVEN");
     "DEVELOPER_DIR",setting "POC_XCODE" (env "HOME" ^ "/Applications/Xcode-beta.app/Contents/Developer");
     "POC_BROWSER",setting "POC_BROWSER" "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
     "PATH",join ":" (L.map (fun p -> sdk ^ p) bin @ [env "PATH"])];
  mkdir (path android "avd"); mkdir "targets/react/build/web";
  mkdir "targets/android/binding/build"; mkdir "targets/swift/build"

let project = ["-project";"targets/swift/Pocket.xcodeproj";"-scheme";"Pocket";"-derivedDataPath";"targets/swift/build/xcode"]
let build () =
  configure ();
  run "ln" ["-sfn";env "WEB_MODULES";"targets/react/node_modules"] 10;
  run "tsc" ["--strict";"--noEmit";"--target";"es2022";"--module";"esnext";
    "--moduleResolution";"bundler";"--jsx";"react-jsx";"--lib";"es2022,dom";"targets/react/main.tsx"] 60;
  run "cp" ["targets/react/index.html";"targets/react/style.css";"targets/react/build/web/"] 10;
  run "esbuild" ["targets/react/main.tsx";"--bundle";"--jsx=automatic";"--minify";"--outfile=targets/react/build/web/app.js"] 30;
  run "esbuild" ["targets/react/binding/export.mjs";"--bundle";"--platform=node";"--outfile=targets/react/build/export.cjs"] 30;
  run "kotlinc" ["targets/android/src/main/java/pocket/Entry.kt";"targets/android/binding/Export.kt";
    "-include-runtime";"-d";"targets/android/binding/build/export.jar"] 120;
  run "swiftc" ["targets/swift/Pocket/Draft.swift";"targets/swift/binding/Export.swift";
    "-o";"targets/swift/build/export-swift"] 120;
  run "gradle" ["--offline";"-p";"targets/android";"assembleDebug"] 300;
  run "xcodegen" ["generate";"--spec";"targets/swift/project.yml"] 30;
  run "xcodebuild" (["-quiet"] @ project @ ["-destination";"generic/platform=iOS Simulator";
    "ARCHS=arm64";"ONLY_ACTIVE_ARCH=YES";"build-for-testing"]) 300

let serial = ["-s";"emulator-5580"]
let adb args = run "adb" (serial @ args) 45
let query args = output "adb" (serial @ args)
let shell args = adb ("shell"::args)
let launch () =
  shell ["am";"start";"-S";"-W";"-n";"dev.poc.pocket/pocket.MainActivity"]; U.sleep 400

let android (#a:Type0) (demo:bool) (body:unit -> ML a) : ML a =
  demand (not (has "emulator-5580" (output "adb" ["devices"]))) "Emulator port 5580 is in use";
  if not (P.file_exists (path (env "ANDROID_AVD_HOME") "Pocket.ini")) then (
    let _ = U.run_process "pocket" "avdmanager"
      ["create";"avd";"-n";"Pocket";"-k";"system-images;android-36;default;arm64-v8a";"--device";"pixel_6"]
      (Some "no\n") in
    demand (P.file_exists (path (env "ANDROID_AVD_HOME") "Pocket.ini")) "AVD creation failed")
  else ();
  let pid = detached "emulator" (["-avd";"Pocket";"-port";"5580";"-no-audio";"-no-boot-anim";
    "-no-snapshot";"-no-metrics";"-gpu";"swiftshader_indirect";"-cores";"3";"-memory";"2560"] @
    (if demo then [] else ["-no-window"])) in
  finally_do (fun () ->
    await "Android boot" 150 (fun () -> U.sleep 800; query ["shell";"getprop";"sys.boot_completed"]="1");
    demand (starts "Pocket" (query ["emu";"avd";"name"])) "Unexpected emulator";
    adb ["install";"-r";"targets/android/build/outputs/apk/debug/Pocket-debug.apk"];
    adb ["reverse";"tcp:18761";"tcp:18761"];
    body ()) (fun () -> stop pid)

let simulator (#a:Type0) (body:string -> ML a) : ML a =
  let id = output "xcrun" ["simctl";"create";"Pocket lab";"com.apple.CoreSimulator.SimDeviceType.iPhone-17";
    "com.apple.CoreSimulator.SimRuntime.iOS-26-4"] in
  demand (FStar.String.length id=36) ("Simulator creation failed " ^ id);
  finally_do (fun () ->
    run "xcrun" ["simctl";"boot";id] 60;
    run "xcrun" ["simctl";"bootstatus";id] 150;
    body id)
    (fun () ->
      (try run "xcrun" ["simctl";"shutdown";id] 45 with | _ -> ());
      run "xcrun" ["simctl";"delete";id] 45)

let demo () =
  Fixture.serve true (fun () -> android true (fun () -> simulator (fun id ->
    launch ();
    run "open" [env "DEVELOPER_DIR" ^ "/Applications/Simulator.app";"--args";"-CurrentDeviceUDID";id] 30;
    run "xcrun" ["simctl";"install";id;"targets/swift/build/xcode/Build/Products/Debug-iphonesimulator/Pocket.app"] 60;
    run "xcrun" ["simctl";"launch";id;"dev.poc.Pocket"] 30;
    print "Pocket on http://127.0.0.1:18761. Press Return to stop.";
    let _ = U.read_line (U.open_stdin ()) in ())))
