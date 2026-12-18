module Staging
open Conformance
open FStar.List.Tot
module L = FStar.List.Tot
module T = FStar.Tactics

(* The two-node branch may arrive one fact at a time. An unconnected
   object elsewhere in the same workflow must not block that branch. *)
type fact = | Parent | Leaf | Anchor | Edge | Placement | Evidence | Other
type trace = list fact
let parent = "branch"
let leaf = "finding"
let dispatch = "vehicle-a"
let identity = "peer"
let has (xs:trace) (a:fact) = L.mem a xs
let connected (x:trace) = has x Parent && has x Anchor
let resolved (x:trace) = connected x && has x Leaf && has x Edge
let materialised (x:trace) = resolved x && has x Placement && has x Evidence
let prefix_nodes = ["class";"unit";dispatch]
let prefix_edges = [("class","unit");("unit",dispatch)]
let nodes (x:trace) =
  (if connected x then [parent] else []) @ ["class"] @
  (if resolved x then [leaf] else []) @ ["unit";dispatch]
let relations (x:trace) =
  (if resolved x then [(parent,leaf)] else []) @ prefix_edges @
  (if connected x then [(dispatch,parent)] else [])
let holdings (x:trace) =
  [("class","opening")] @ (if materialised x then [(leaf,identity)] else [])
let need_nodes (x:trace) =
  (if (has x Anchor || has x Edge) && not (has x Parent) then [parent] else []) @
  (if (has x Edge || has x Placement) && not (has x Leaf) then [leaf] else [])
let need_datum (x:trace) = if has x Placement && not (has x Evidence) then [identity] else []
let need_holding (x:trace) = if has x Evidence && not (has x Placement) then [identity] else []
let requests (x:trace) =
  L.map (fun id -> ("datum",id)) (need_datum x) @
  L.map (fun id -> ("holdings",id)) (need_holding x) @
  L.map (fun id -> ("node",id)) (need_nodes x)
type view = {
  reachable:list string; paths:list (string * string); held:list (string * string);
  ask_nodes:list string; ask_datum:list string; ask_holdings:list string;
  replay:list (string * string)
}
let valid (x:trace) (o:view) =
  o.reachable = nodes x && o.paths = relations x && o.held = holdings x &&
  o.ask_nodes = need_nodes x && o.ask_datum = need_datum x && o.ask_holdings = need_holding x &&
  o.replay = requests x
let answer (x:trace) : v:view{valid x v} = {
  reachable=(if resolved x then [parent;"class";leaf;"unit";dispatch]
             else if connected x then parent::prefix_nodes else prefix_nodes);
  paths=relations x;
  held=(if resolved x && has x Placement && has x Evidence then
          [("class","opening");(leaf,identity)] else [("class","opening")]);
  ask_nodes=need_nodes x;ask_datum=need_datum x;ask_holdings=need_holding x;replay=requests x
}
let unique (x:trace) (o p:view) : Lemma (requires (valid x o /\ valid x p)) (ensures (o == p)) = ()
let pairs (a b:string) : codec (list (string * string)) = {
  shape=array_of (record_of [(a,text.shape);(b,text.shape)] []);
  encode=arr (fun (u,v) -> JObj [(a,JStr u);(b,JStr v)])
}
let edges = pairs "parent" "child"
let places = pairs "node" "datum"
let gaps = pairs "kind" "id"
let frame : codec fact = {
  shape=record_of [("nodes",array_of text.shape);("relations",edges.shape);
                   ("holdings",places.shape);("datums",array_of text.shape)] [];
  encode=(fun e -> JObj [
    ("nodes",arr JStr (match e with Parent -> [parent] | Leaf -> [leaf] | Other -> ["detached"] | _ -> []));
    ("relations",edges.encode (match e with Anchor -> [(dispatch,parent)] | Edge -> [(parent,leaf)] | _ -> []));
    ("holdings",places.encode (if e = Placement then [(leaf,identity)] else []));
    ("datums",arr JStr (if e = Evidence then [identity] else []))])
}
let result : codec view = {
  shape=record_of [("nodes",array_of text.shape);("relations",edges.shape);("holdings",places.shape);
    ("nodesDue",array_of text.shape);("dataDue",array_of text.shape);("holdingsDue",array_of text.shape);
    ("replay",gaps.shape)] [];
  encode=(fun o -> JObj [("nodes",arr JStr o.reachable);("relations",edges.encode o.paths);
    ("holdings",places.encode o.held);("nodesDue",arr JStr o.ask_nodes);
    ("dataDue",arr JStr o.ask_datum);("holdingsDue",arr JStr o.ask_holdings);("replay",gaps.encode o.replay)])
}
let finished = [Placement;Edge;Evidence;Leaf;Other;Anchor;Parent]
let partial = [Placement;Edge;Evidence;Leaf;Parent]
let examples = [
  ("empty",[]);("both-endpoints",[Edge]);("parent-only",[Edge;Leaf]);("child-only",[Edge;Parent]);
  ("missing-placement",[Evidence]);("missing-contribution",[Anchor;Parent;Leaf;Edge;Placement]);
  ("single-request-for-two-references",[Edge;Placement;Edge;Placement]);
  ("staged-not-connected",partial);("unresolved-parent",[Anchor;Edge;Leaf;Evidence;Placement]);
  ("connected",finished);("opposite-order",L.rev finished);("repeated",finished @ finished)]
let all (_:trace) = true
let laws : list (clause trace view) = [
  {requirement=Ears.r_7_11_1;enabled=all;holds=(fun x o -> o.paths = relations x);
    violate=(fun _ o -> {o with paths=[]})};
  {requirement=Ears.r_7_11_2;enabled=all;holds=(fun x o -> o.reachable = nodes x);
    violate=(fun _ o -> {o with reachable="detached"::o.reachable})};
  {requirement=Ears.r_7_11_3;enabled=all;holds=(fun x o -> o.held = holdings x);
    violate=(fun _ o -> {o with held=(leaf,identity)::o.held})};
  {requirement=Ears.r_7_11_4;enabled=all;holds=(fun x o -> o.ask_nodes = need_nodes x);
    violate=(fun _ o -> {o with ask_nodes="unrelated"::o.ask_nodes})};
  {requirement=Ears.r_7_11_5;enabled=all;holds=(fun x o -> o.ask_datum = need_datum x);
    violate=(fun _ o -> {o with ask_datum=identity::o.ask_datum})};
  {requirement=Ears.r_7_11_6;enabled=all;holds=(fun x o -> o.ask_holdings = need_holding x);
    violate=(fun _ o -> {o with ask_holdings=identity::o.ask_holdings})};
  {requirement=Ears.r_7_11_7;enabled=all;holds=(fun x o -> o.replay = requests x);
    violate=(fun _ o -> {o with replay=("node",parent)::o.replay})}
]
let spec : specification trace view = {
  title="stageFacts";extent="Connected projection, exact missing identities and replay after each supplied prefix";
  input=vector frame;output=result;
  valid=valid;answer=answer;unique=unique;fixtures=examples;
  controls=[
    ("staged does not mean connected",need_nodes partial = [] && not (materialised partial));
    ("detached sibling cannot block a complete branch",materialised finished && requests finished = []);
    ("a repeated missing endpoint occurs once",need_nodes [Edge;Edge;Placement] = [parent;leaf]);
    ("concrete staged and connected answers",
      (answer [Edge]).ask_nodes = [parent;leaf] &&
      (answer [Evidence]).ask_holdings = [identity] &&
      (answer [Anchor;Parent;Leaf;Edge;Placement]).ask_datum = [identity] &&
      (answer finished).held = [("class","opening");(leaf,identity)] &&
      (answer partial).reachable = prefix_nodes)]
}
let complete (x:trace) (o:view) : Lemma (requires (clauses_hold laws x o)) (ensures (valid x o)) =
  expand_tests laws x o;
  assert (each_test laws x o ==> valid x o) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test;`%all]]; T.smt ())
let consistent (x:trace) : Lemma (ensures (clauses_hold laws x (answer x))) =
  expand_tests laws x (answer x);
  assert (each_test laws x (answer x)) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test;`%all]]; T.smt ())
let projection = distinguish spec laws complete consistent
