module Packet
open Conformance
module L = FStar.List.Tot

(* Identifiers are names, never pass/fail flags. The host binds fixture
   names to content addresses bijectively, retaining any unknown address.
   Holdings use the same identity namespace as the datum they place. *)
type decision_delta = d:int{d == -1 \/ d == 0 \/ d == 1}
type datum = {
  identity:string; author:string; created_at:string; note:option string;
  photos:list string; credit:int; witness:option string
}
type holding = {node:string; datum_id:string}
type edge = string * string
type opening = {
  cut:string; pin:string; prefix_nodes:list string; prefix_edges:list edge;
  boundaries:list datum; placements:list holding
}
type packet = {
  workflow:string; datums:list datum; holdings:list holding;
  nodes:list string; edges:list edge; recovery:option opening
}
type observation = {
  packets:list packet; uploads:list (string * string); departures:list (string * string)
}

let admissible (d:datum) = d.witness <> None || (-1 <= d.credit && d.credit <= 1)
let bound (ds:list datum) (h:holding) =
  L.existsb (fun (d:datum) -> d.identity = h.datum_id) ds
let placed (hs:list holding) (d:datum) =
  L.existsb (fun (h:holding) -> h.datum_id = d.identity) hs
let produced (p:packet) =
  L.for_all admissible p.datums && L.for_all (bound p.datums) p.holdings &&
  L.for_all (placed p.holdings) p.datums

let digest = "supplied-photo"
let component_id = "00000000-0000-4000-8000-000000000011"
let defect_id = "00000000-0000-4000-8000-000000000012"
let prefix = ["class";"unit";"vehicle-a"]
let path = component_id :: defect_id :: prefix
let last_edge = (component_id,defect_id)
let prefix_edges = [("class","unit");("unit","vehicle-a")]
let route = [last_edge;("class","unit");("unit","vehicle-a");("vehicle-a",component_id)]
let workflow_id = "current-inspection"
let departure = (workflow_id,workflow_id)
let original : opening = {
  cut="vehicle-a";pin="current-pin";prefix_nodes=prefix;prefix_edges=prefix_edges;
  boundaries=[{identity="opening";author="worker-a";created_at="2026-11-18T08:00:00.000Z";
               note=None;photos=[];credit=0;witness=Some "worker-a@example.invalid"}];
  placements=[{node="class";datum_id="opening"}]
}

let bools = vector boolean
let strings = vector text
let nullable = one_of [text.shape;JStr "null"]
let optional_text = function None -> JNull | Some n -> JStr n
let pair (a b:string) : codec (string * string) = {
  shape=record_of [(a,text.shape);(b,text.shape)] [];
  encode=(fun (x,y) -> JObj [(a,JStr x);(b,JStr y)])
}
let datum_codec : codec datum = {
  shape=record_of [("id",text.shape);("createdBy",text.shape);("createdAt",text.shape);
    ("note",nullable);("photos",strings.shape);("delta",integer.shape);("witness",nullable)] [];
  encode=(fun (d:datum) -> JObj [("id",JStr d.identity);("createdBy",JStr d.author);
    ("createdAt",JStr d.created_at);("note",optional_text d.note);("photos",strings.encode d.photos);
    ("delta",JInt d.credit);("witness",optional_text d.witness)])
}
let holding_codec : codec holding = {
  shape=record_of [("node",text.shape);("datum",text.shape)] [];
  encode=(fun h -> JObj [("node",JStr h.node);("datum",JStr h.datum_id)])
}
let edges_codec = vector (pair "parent" "child")
let data_codec = vector datum_codec
let placements_codec = vector holding_codec
let recovery_codec : codec opening = {
  shape=record_of [("cut",text.shape);("configurationId",text.shape);("nodes",strings.shape);
    ("edges",edges_codec.shape);("datums",data_codec.shape);("holdings",placements_codec.shape)] [];
  encode=(fun o -> JObj [("cut",JStr o.cut);("configurationId",JStr o.pin);
    ("nodes",strings.encode o.prefix_nodes);("edges",edges_codec.encode o.prefix_edges);
    ("datums",data_codec.encode o.boundaries);("holdings",placements_codec.encode o.placements)])
}
let packet_codec : codec packet = {
  shape=record_of [("workflow",text.shape);("datums",data_codec.shape);
    ("holdings",placements_codec.shape);("nodes",strings.shape);("edges",edges_codec.shape);
    ("recovery",one_of [recovery_codec.shape;JStr "null"])] [];
  encode=(fun p -> JObj [("workflow",JStr p.workflow);("datums",data_codec.encode p.datums);
    ("holdings",placements_codec.encode p.holdings);("nodes",strings.encode p.nodes);
    ("edges",edges_codec.encode p.edges);
    ("recovery",(match p.recovery with None -> JNull | Some o -> recovery_codec.encode o))])
}
let uploads_codec = vector (pair "workflow" "photo")
let departures_codec = vector (pair "workflow" "marker")
let result : codec observation = {
  shape=record_of [("packets",array_of packet_codec.shape);("uploads",uploads_codec.shape);
    ("departures",departures_codec.shape)] [];
  encode=(fun o -> JObj [("packets",arr packet_codec.encode o.packets);
    ("uploads",uploads_codec.encode o.uploads);("departures",departures_codec.encode o.departures)])
}
