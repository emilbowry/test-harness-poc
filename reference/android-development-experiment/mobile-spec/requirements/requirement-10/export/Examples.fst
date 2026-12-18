module Examples
open Report
open FStar.List.Tot
module L = FStar.List.Tot

let entry (name:string) (propagate:bool) : Policy.stage =
  {key=name;grants={commit=true;propagate}}
let standard : Policy.pinned = {identity="pin-0";stages=[
  entry "opening" true;entry "service" false;entry "checking" true]}
let renamed : Policy.pinned = {identity="pin-1";stages=[
  entry "Intake" true;entry "Rectify" false;entry "Review work" true;entry "Release" true]}
let latest : Policy.pinned = {identity="today";stages=[entry "Receiving" true]}
let item = "00000000-0000-4000-8000-000000000011"
let child = "00000000-0000-4000-8000-000000000012"
let other = "00000000-0000-4000-8000-000000000021"
let primary = {id=item;nominal=item;level="High";position=Located 5 6}
let secondary = {primary with id=other;level="Low";position=Located 0 0}
let scratch = {id=child;nominal=child;level="Medium";position=Unplaced}
let layout (detail:node) = [{top=primary;underneath=[detail]};{top=secondary;underneath=[]}]
let retained : catalogue = {
  pin=standard;path=[("root","Group Alpha");("unit","Set A")];
  vehicles=[("vehicle-a","Left");("vehicle-b","Right")];
  labels=[(item,"Outlet");(child,"Paint Scratch")];views=[("regime","routine");("area","interior")]}
let publication : catalogue = {
  pin=latest;path=[("root","Group Alpha");("unit","Replacement unit")];
  vehicles=[("vehicle-a","Current")];labels=[(item,"Nozzle");(child,"Abrasion")];
  views=[("regime","routine");("area","interior")]}
let private_words = "Check 03\nLeft   edge"
let private_note : evidence = {
  clock=[1;0;1];person="worker-a";posted=Draft;raw_note=Some private_words;
  references=[];places=[item]}
let finding = {private_note with clock=[1;0;0];person="reporter-b";posted=Shared 1;raw_note=Some "Abrasion"}
let later = {finding with clock=[1;0;1];person="worker-c";raw_note=Some "Second outlet";places=[other]}
let update = {private_note with clock=[1;0;2];raw_note=Some "Checked twice"}
let repair = {finding with clock=[3;0;1];person="repair-d";raw_note=Some "Polished"}
let review = {finding with clock=[5;0;1];person="review-e";raw_note=Some "[[META {\"verdict\":\"pass\"}]]  Good\n✓"}
let release = {finding with clock=[7;0;1];person="release-f";raw_note=Some "Handed over"}
let local_repair = {repair with person="worker-a";posted=Pending 0}
let pending = {private_note with posted=Pending 1;places=[child]}
let photo = {finding with references=[[2];[1];[3]];raw_note=None}
let other_photo = {finding with references=[[4]];raw_note=None}
let arbitrary_photo = {finding with references=[[4];[1];[4]];raw_note=None}
let plain = {private_note with raw_note=Some "Keep [[META {\"verdict\":\"pass\"}]] as text"}
let ancestor = {finding with raw_note=Some "Unit only";places=["unit"]}
let boundary (clock:tick) (delta:int) =
  {finding with clock;posted=Shared delta;places=["root"];raw_note=None;person="workflow"}
let opening = boundary [0;0;0]
let second = boundary [2;0;0]
let third = boundary [4;0;0]
let fourth = boundary [6;0;0]
let sample (role:nat) (events:list evidence) : query =
  {acquired=retained;published=publication;branches=layout scratch;contributions=events;
   held=[];selected=Some "vehicle-a";role;grid=[];closed_at=None}
let fresh (events:list evidence) = sample 0 (opening 0::events)
let service (events:list evidence) = sample 1 (opening 1::second 0::events)
let checked (events:list evidence) = sample 2 (opening 1::third 0::second 1::events)
let sequence = {(fresh [ancestor;update;finding;later]) with grid=["1"]}
let reversed_creation = fresh [
  {finding with clock=[1;0;0];person="worker-c";raw_note=Some "Earlier secondary";places=[other]};
  {update with clock=[1;0;3];raw_note=Some "Latest secondary";places=[other]};
  {finding with clock=[1;0;1];person="reporter-b";raw_note=Some "Newer primary";places=[item]};
  {update with clock=[1;0;2];raw_note=Some "Updated primary";places=[item]}]
let same_instant = service [{finding with clock=[2;0;0]}]
let pair = fresh [{update with places=[child]};{finding with places=[item;other]}]
let repeated = fresh [{finding with places=[child;item]}]
let lagging = checked [finding;{repair with places=[other]};later]
let browsing = {lagging with role=0}
let reviewed = checked [review;finding;repair]
let closed = {reviewed with closed_at=Some [9;0;0]}
let nested = fresh [{private_note with places=[child]}]
let without = {(fresh []) with selected=None}
let first_repair = service [repair;finding]
let available (held:list Report.photo) = {(fresh [photo]) with held}
let witnesses = [
  ("no-retained-work",without);
  ("sibling-preview",{(fresh [finding]) with selected=Some "vehicle-b";role=1});
  ("opened-no-findings",fresh [ancestor]);
  ("private",fresh [private_note]);("pending-stage0",fresh [pending]);
  ("zero-repair",service [local_repair;finding]);
  ("three-witnesses",reviewed);("stage0-and-repair",first_repair);
  ("same-instant",same_instant);
  ("private-in-service",service [{local_repair with posted=Draft};finding]);
  ("closed-visit",{(fresh [finding]) with closed_at=Some [9;0;0]});
  ("attribution-after-closure",closed);
  ("quantity-with-response",pair);("one-note-two-placements",repeated);
  ("newest-item-before-latest-update",sequence);
  ("older-secondary-updated",reversed_creation);
  ("unpositioned-defect",nested);
  ("last-cell",{nested with branches=layout {scratch with position=Located 8 8}});
  ("behind-at-checking",lagging);("same-history-browsing",browsing);
  ("all-photos",available [[1];[2];[3]]);("middle-photo-missing",available [[2];[3]]);
  ("other-photo",{(fresh [other_photo]) with held=[[4]]});
  ("arbitrary-photo-order",{(fresh [arbitrary_photo]) with held=[[4];[1]]});
  ("references-with-no-bytes",available []);("ordinary-text",fresh [plain]);
  ("mixed-precision",sample 1 [boundary [] 1;boundary [5;0;0] 0;
    {repair with clock=[5;0;0;0;0;0;0;0;1]};finding])]
let with_pins (samples:list (string * query)) =
  L.concatMap (fun (id,q) ->
    [("standard/" ^ id,q);("renamed/" ^ id,{q with acquired={q.acquired with pin=renamed}})]) samples
let stage_four = {(sample 3 [opening 1;second 1;third 1;fourth 0;release;review;repair;finding])
                   with acquired={retained with pin=renamed}}
let fixtures = with_pins witnesses @ [("renamed/fourth-stage",stage_four)]
let pairs = with_pins [("grid-one",sequence);("older-secondary-updated",reversed_creation);
                       ("representative",pair);("stage-two",lagging);("stage-zero",browsing)]
