module Pins

(* Fixture data. Keep the keys fixed when varying grants, and keep
   grants fixed by position when exercising an unrelated vocabulary. *)
let entry (name:string) (commit propagate:bool) : Policy.stage =
  {key=name; grants={commit=commit;propagate=propagate}}
let stage0 = entry "opening" true true
let stage1 = entry "service" true false
let stage2 = entry "checking" true true
let sample : Policy.pinned =
  {identity="pin-0";
   stages=[stage0;stage1;stage2]}
let renamed : Policy.pinned =
  {identity="pin-1";stages=[entry "intake" true true;entry "rectify" true false;entry "release" true true]}
let reordered : Policy.pinned =
  {identity="pin-2";stages=[stage1;stage2;stage0]}
let grants_changed : Policy.pinned =
  {identity="pin-3";stages=[stage0;entry "service" false false;stage2]}
let longer : Policy.pinned =
  {identity="pin-4";stages=[stage0;stage1;stage2;entry "handover" true false]}
let singleton : Policy.pinned =
  {identity="pin-5";stages=[entry "intake" true false]}
