module Defaults
open Conformance

type delivery = | Published | WrongRoot | Unnamed | Unavailable
type cache = { issuer:string; subject:string; root:string }
type request = { cached:option cache; blue:delivery; green:delivery; deactivate:bool }
type receipt = { target:cache; entry:string; publication:string }
type result = { downloads:list string; received:list receipt }
let account (root:string) = {issuer="one.invalid";subject="inez";root}
let cached (x:request) (root:string) = x.cached = Some (account root)
let need (x:request) =
  (if cached x "Blue" then [] else ["Blue"]) @ (if cached x "Green" then [] else ["Green"])
let changed (x:request) (root:string) (v:delivery) =
  if cached x root || v <> Published || (root = "Green" && x.deactivate) then []
  else [{target=account root;entry=root;publication="P7"}]
let legal (x:request) (o:result) =
  o.downloads = need x &&
  o.received = changed x "Blue" x.blue @ changed x "Green" x.green
let answer (x:request) : o:result{legal x o} =
  {downloads=(if x.cached = Some (account "Blue") then [] else ["Blue"]) @
             (if x.cached = Some (account "Green") then [] else ["Green"]);
   received=changed x "Blue" x.blue @ changed x "Green" x.green}
let unique (x:request) (a b:result) : Lemma (requires (legal x a /\ legal x b)) (ensures (a == b)) = ()
let name = function Published -> "published" | WrongRoot -> "wrongRoot" | Unnamed -> "unnamed" | Unavailable -> "unavailable"
let receipt_shape = record_of [
     ("issuer",text.shape);("subject",text.shape);("root",text.shape);("entry",text.shape);("publication",text.shape)] []
let encode_receipt (r:receipt) =
  JObj [("issuer",JStr r.target.issuer);("subject",JStr r.target.subject);("root",JStr r.target.root);
        ("entry",JStr r.entry);("publication",JStr r.publication)]
let fresh = {cached=None;blue=Published;green=Published;deactivate=false}
let warm = {fresh with cached=Some (account "Blue")}
let stale = {fresh with deactivate=true}
let spec : specification request result = {
  title="defaults";extent="Independent root activation, reuse scoped to owner and project, invalid delivery and deactivation in flight";
  input={shape=record_of [("issuer",text.shape);("subject",text.shape);("root",text.shape);
     ("blue",text.shape);("green",text.shape);("deactivate",boolean.shape)] [];
    encode=(fun x -> let key = match x.cached with None -> {issuer="";subject="";root=""} | Some k -> k in
     JObj [("issuer",JStr key.issuer);("subject",JStr key.subject);("root",JStr key.root);
           ("blue",JStr (name x.blue));("green",JStr (name x.green));("deactivate",JBool x.deactivate)])};
  output={shape=record_of [("downloads",array_of text.shape);("received",array_of receipt_shape)] [];
     encode=(fun o -> JObj [("downloads",arr JStr o.downloads);("received",arr encode_receipt o.received)])};
  valid=legal;answer=answer;unique=unique;
  fixtures=[("uncached",fresh);("warm",warm);("other-project",{fresh with cached=Some (account "Gold")});
    ("other-owner",{fresh with cached=Some {(account "Blue") with subject="sam"}});
    ("other-issuer",{fresh with cached=Some {(account "Blue") with issuer="two.invalid"}});
    ("bad-entry",{fresh with blue=WrongRoot});("empty-publication",{fresh with green=Unnamed});
    ("first-failed",{fresh with blue=Unavailable});("second-failed",{fresh with green=Unavailable});
    ("owner-left",stale)];
  controls=[("prior delivery cannot enter after departure",not (legal stale (answer fresh)));
            ("cached root does not suppress a sibling",(answer warm).downloads = ["Green"])]
}
let applied (x:request) (o:result) = o.received = changed x "Blue" x.blue @ changed x "Green" x.green
let wrong (x:request) = x.blue = WrongRoot || x.green = WrongRoot
let unnamed (x:request) = x.blue = Unnamed || x.green = Unnamed
let spurious (_:request) (o:result) =
  {o with received={target=account "Gold";entry="Gold";publication="unexpected"}::o.received}
let outside (_:request) (o:result) = {o with downloads="Gold"::o.downloads}
let laws : list (clause request result) = [
  {requirement=Ears.r_2_6_1;enabled=(fun x -> not (x.deactivate || wrong x || unnamed x));holds=applied;violate=spurious};
  {requirement=Ears.r_2_6_2;enabled=(fun x -> x.cached <> None);holds=(fun x o -> o.downloads = need x);violate=outside};
  {requirement=Ears.r_2_6_3;enabled=(fun x -> x.cached = None);holds=(fun x o -> o.downloads = need x);violate=outside};
  {requirement=Ears.r_2_6_4;enabled=(fun x -> not x.deactivate && wrong x);holds=applied;violate=spurious};
  {requirement=Ears.r_2_6_5;enabled=(fun x -> not x.deactivate && not (wrong x) && unnamed x);holds=applied;violate=spurious};
  {requirement=Ears.r_2_6_7;enabled=(fun x -> x.deactivate);holds=applied;violate=spurious}]
module T = FStar.Tactics
let complete (x:request) (o:result) : Lemma (requires (clauses_hold laws x o)) (ensures (legal x o)) =
  expand_tests laws x o;
  assert (each_test laws x o ==> legal x o) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test;`%legal;`%applied]];
     T.smt ()); ()
let consistent (x:request) : Lemma (ensures (clauses_hold laws x (answer x))) =
  expand_tests laws x (answer x);
  assert (each_test laws x (answer x)) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test;`%legal;`%applied]];
     T.smt ())
let operation = distinguish spec laws complete consistent
