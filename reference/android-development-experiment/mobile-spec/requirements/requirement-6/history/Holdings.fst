module Holdings
open Conformance
open Phase
open FStar.List.Tot
module L = FStar.List.Tot

(* The same identity can occur at several nodes. Each node has its own
   independent accounting of distinct contributions, including replays. *)
type query = { nodes:list string; delivery:batch }
let data : codec query = {
  shape=record_of [("nodes",array_of text.shape);
    ("rows",array_of (record_of [("node",text.shape);("datum",text.shape);
      ("delta",integer.shape)] ["delta"]))] [];
  encode=(fun q -> JObj [("nodes",arr JStr q.nodes);("rows",arr (fun r ->
    JObj ([("node",JStr r.node);("datum",JStr r.datum)] @
       (if populated r then [("delta",JInt (amount r))] else []))) q.delivery)]) }
let rec counted (rs:rows) (ns:list string) (out:list int) : Tot bool (decreases ns) =
  match ns,out with
  | [],[] -> true
  | n::ns,d::ds -> d = node_sum n rs && counted rs ns ds
  | _,_ -> false
let rec precise (rs:rows) (ns:list string) (v w:list int) :
  Lemma (requires (counted rs ns v /\ counted rs ns w)) (ensures (v == w)) (decreases ns) =
  match ns,v,w with
  | [],[],[] -> ()
  | _::ns,_::v,_::w -> precise rs ns v w
let shared n = {node=n;datum="common";change=Amount 1}
let x = shared "alpha"
let y = shared "beta"
let local = {node="alpha";datum="extra";change=Amount 1}
let loss = {node="beta";datum="correction";change=Amount (-1)}
let samples : list (string * rows * list int) = [
  ("two-placements",[x;y],[1;1]);
  ("replayed-at-one",[x;y;x;local],[2;1]);
  ("replayed-at-both",[x;local;y;x;y;loss;loss],[2;0]);
  ("different-order",[loss;y;local;y;x;loss;x],[2;0])]
let calls : operation query (list int) = {
  name="heldTotals";coverage="Per-node totals with a shared contribution, repeated identities and reversal";
  domain=data;codomain=vector integer;
  clauses=[(Ears.r_6_1_10,(fun q -> counted q.delivery q.nodes))];
  checks=[("independent totals and coherent histories",L.for_all (fun (_,rs,ds) ->
      eligible rs && counted rs ["alpha";"beta"] ds) samples)];
  cases=L.concatMap #(string * rows * list int) #(obligation query (list int)) (fun (name,rs,ds) -> if eligible rs then
      [exact #query #(list int) name {nodes=["alpha";"beta"];delivery=rs} ds [[1;0];[2;2];[1]]]
      else []) samples }
let project_totals = certified_active unmeasured (fun _ -> [Ears.r_6_1_10]) calls
  (fun q v w -> precise q.delivery q.nodes v w)
