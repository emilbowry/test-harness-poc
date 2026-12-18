module Wire
open Conformance
open Workflow
open FStar.List.Tot
module L = FStar.List.Tot

let nullable (s:json) = one_of [s; JStr "null"]
let opt_int = function None -> JNull | Some n -> JInt n
let opt_str = function None -> JNull | Some s -> JStr s

let six_constraints (#i #o:Type0) (a b c d e f:clause i o) (x:i) (v:o)
  : Lemma (requires (clauses_hold [a;b;c;d;e;f] x v))
    (ensures (enabled_test a x v /\ enabled_test b x v /\ enabled_test c x v /\
              enabled_test d x v /\ enabled_test e x v /\ enabled_test f x v)) =
  clause_step a [b;c;d;e;f] x v;
  clause_step b [c;d;e;f] x v;
  clause_step c [d;e;f] x v;
  clause_step d [e;f] x v;
  clause_step e [f] x v;
  clause_step f [] x v

(* Packet values are direct wire records. Do not flatten tuples to strings.
   Only the four set-valued relations are ordered for structural comparison. *)
let optional (#a:Type0) (name:string) (f:a -> Tot json) (v:option a) =
  match v with None -> [] | Some value -> [(name,f value)]
let location = function
  | None -> JStr "n/a"
  | Some (x,y,z) -> JArr [JInt x;JInt y;JInt z]
let node_codec : codec pkt_node = {
  shape=record_of [("node",text.shape);("nominal_id",text.shape);
    ("meta_data",record_of [("views",array_of text.shape);("severity",text.shape);
      ("location",one_of [literal (JStr "n/a");JObj [("tuple",JArr [integer.shape;integer.shape;integer.shape])]]);
      ("index",integer.shape)] ["index"])] ["nominal_id"];
  encode=(fun n -> JObj ([("node",JStr n.pn_id);
    ("meta_data",JObj ([("views",arr JStr n.pn_views);("severity",JStr n.pn_severity);
       ("location",location n.pn_location)] @ optional "index" JInt n.pn_index))]
    @ optional "nominal_id" JStr n.pn_nominal))
}
let relation_codec : codec pkt_rel = {
  shape=record_of [("parent",text.shape);("child",text.shape)] [];
  encode=(fun r -> JObj [("parent",JStr r.pr_parent);("child",JStr r.pr_child)])
}
let datum_codec : codec sync_datum = {
  shape=record_of [("id",text.shape);("note",nullable text.shape);("photos",array_of text.shape);
    ("createdAt",text.shape);("createdBy",text.shape);("delta",integer.shape);("witness",text.shape)] ["delta";"witness"];
  encode=(fun d -> JObj ([("id",JStr d.sd_id);("note",opt_str d.sd_note);("photos",arr JStr d.sd_photos);
    ("createdAt",JStr d.sd_created_at);("createdBy",JStr d.sd_created_by)] @
    optional "delta" JInt d.sd_delta @ optional "witness" JStr d.sd_witness))
}
let holding_codec : codec pkt_holding = {
  shape=record_of [("node",text.shape);("datum",text.shape)] [];
  encode=(fun h -> JObj [("node",JStr h.ph_node);("datum",JStr h.ph_datum)])
}
let packet_codec : codec packet = {
  shape=record_of [("nodes",array_of node_codec.shape);("relations",array_of relation_codec.shape);
                   ("datums",array_of datum_codec.shape);("holdings",array_of holding_codec.shape)] [];
  encode=(fun p -> JObj [("nodes",arr node_codec.encode p.p_nodes);("relations",arr relation_codec.encode p.p_rels);
                         ("datums",arr datum_codec.encode p.p_datums);("holdings",arr holding_codec.encode p.p_holdings)])
}
let empty_packet : packet = {p_nodes=[];p_rels=[];p_datums=[];p_holdings=[]}
let vertex (id:string) : pkt_node =
  {pn_id=id;pn_views=["v1";"v2"];pn_nominal=Some (nominal id);pn_location=None;pn_severity="low";pn_index=None}
let edge (a b:string) : pkt_rel = {pr_parent=a;pr_child=b}
let place (a b:string) : pkt_holding = {ph_node=a;ph_datum=b}
let evidence (key:string) (n:int) : witnessed =
  {sd_id=key;sd_note=Some ("text-" ^ key);sd_photos=["photo-" ^ key];sd_created_at="2026-01-02T01:00:00.003Z";
   sd_created_by="author-" ^ key;sd_delta=Some n;sd_witness=Some "earlier@example.invalid"}
let opening : boundary = {boundary_time="2026-01-01T01:00:00.000Z";boundary_witness=system_author;boundary_delta=0}
let body (label:string) (credit:option int) (witness:option string) : d:sync_datum{d.sd_delta=credit /\ d.sd_witness=witness} =
  let note = Some ("evidence-" ^ label) in let photos = ["p-" ^ label] in
  let author = "worker-a" in let ts = "2026-01-02T01:00:00.012Z" in
  {sd_id=Address.datum note photos ts author;sd_note=note;sd_photos=photos;sd_created_by=author;
   sd_created_at=ts;sd_delta=credit;sd_witness=witness}
let d_held : witnessed = body "held" (Some 0) (Some "previous@example.invalid")
let d_proto : pending = body "new" (Some 1) None
let d_zero : pending = body "zero" (Some 0) None
let d_negative : pending = body "negative" (Some (-1)) None
let d_replay : pending = {d_held with sd_delta=Some 1;sd_witness=None}
let d_peer : witnessed = body "peer" (Some 1) (Some "peer@example.invalid")
let d_closed : historical = body "closed" None (Some "original@example.invalid")
let d_draft : private_draft = body "draft" None None
let proposed (ds:list sync_datum) : p:packet{p.p_datums=ds} = {
  p_nodes=[vertex "root";vertex "left";vertex "right"];
  p_rels=[edge "root" "left";edge "root" "right"];
  p_datums=ds;p_holdings=L.map (fun d -> place "left" d.sd_id) ds
}
