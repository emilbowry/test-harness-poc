module ExportCodec
open Conformance
open Report
open FStar.List.Tot
module L = FStar.List.Tot

let photos = vector (vector integer)
let nullable (s:json) = one_of [s;JStr "null"]
let event_shape = record_of [("at",text.shape);("owner",text.shape);
  ("witness",nullable text.shape);("delta",nullable integer.shape);("note",nullable text.shape);
  ("places",array_of text.shape);("references",photos.shape)] []
let record_at (e:evidence) =
  let who = match e.posted with Shared _ -> JStr (e.person ^ "@example.invalid") | _ -> JNull in
  let d = match e.posted with Shared i | Pending i -> JInt i | Draft -> JNull in
  let note = match e.raw_note with None -> JNull | Some s -> JStr s in
  JObj [("at",JStr (instant e.clock));("owner",JStr e.person);
    ("witness",who);("delta",d);("note",note);("places",arr JStr e.places);
    ("references",photos.encode (L.map widen_photo e.references))]

let entity_shape = record_of [("id",text.shape);("kind",text.shape);("category",text.shape);
  ("nominal_id",text.shape);("typeId",text.shape);
  ("children",array_of (record_of [("childKind",text.shape);("ordered",boolean.shape);
    ("members",array_of (record_of [("id",text.shape)] []))] []))] ["nominal_id";"typeId"]
let entity (id kind:string) (nominal:bool) (parent:option string) (children:string * list string) =
  let child_kind,ids = children in
  let edges = if ids = [] then [] else
    [JObj [("childKind",JStr child_kind);("ordered",JBool false);
      ("members",arr (fun key -> JObj [("id",JStr key)]) ids)]] in
  let alias_fields = if nominal then [("nominal_id",JStr id)] else [] in
  let fields = match parent with
    | Some typ -> [("category",JStr "term");("typeId",JStr typ)]
    | None -> [("category",JStr "type")] in
  JObj (fields @ alias_fields @ [("id",JStr id);("kind",JStr kind);("children",JArr edges)])
let graph_shape = record_of [
  ("policy",Pin.policy.shape);("dispatchKind",text.shape);("kinds",array_of text.shape);
  ("entryId",text.shape);("entities",array_of entity_shape);
  ("names",array_of (array_of text.shape));("views",array_of (array_of text.shape))] []
let pairs (xs:list (string * string)) = arr (fun (k,v) -> JArr [JStr k;JStr v]) xs
(* A two-level address with any number of available dispatch targets and a
   two-level finding template. Current and acquired catalogues are separate. *)
let first_id (xs:list (string * string)) = match xs with [] -> "" | (v,_)::_ -> v
let next_id (xs:list (string * string)) = match xs with [] -> "" | _::rest -> first_id rest
let configuration (c:catalogue) =
  let project = first_id c.path in let unit = next_id c.path in
  let component = first_id c.labels in let defect = next_id c.labels in
  let typ id kind = entity id kind false None ("",[]) in
  let entries = [
    typ "type-root" "class";
    entity project "class" true (Some "type-root") ("unit",[unit]);
    typ "type-unit" "unit";
    entity unit "unit" true (Some "type-unit") ("Vehicle",L.map fst c.vehicles);
    typ "type-vehicle" "Vehicle"] @
    L.map (fun (id,_) -> entity id "Vehicle" true (Some "type-vehicle") ("component",[component])) c.vehicles @
    [entity component "component" true None ("defect",[defect]);
     entity defect "defect" true None ("",[])] in
  JObj [("policy",Pin.policy.encode c.pin);("dispatchKind",JStr "Vehicle");
    ("kinds",arr JStr ["class";"unit";"Vehicle";"component";"defect"]);
    ("entryId",JStr project);("entities",JArr entries);
    ("names",pairs (c.path @ c.vehicles @ c.labels));("views",pairs c.views)]
let node_shape = record_of [("id",text.shape);("nominal",text.shape);
  ("severity",text.shape);("position",nullable (array_of integer.shape))] []
let encode_node (n:node) =
  let point = match n.position with Unplaced -> JNull | Located x y -> JArr [JInt x;JInt y] in
  JObj [("id",JStr n.id);("nominal",JStr n.nominal);("severity",JStr n.level);("position",point)]
let supply (q:query) =
  let path = L.map fst q.acquired.path @ [origin q] in
  let base_nodes = L.map (fun id -> {id;nominal=id;position=Unplaced;level="Low"}) path in
  let edges = [(root q,next_id q.acquired.path);(next_id q.acquired.path,origin q)] @
    L.concatMap (fun b -> (origin q,b.top.id)::L.map (fun n -> b.top.id,n.id) b.underneath) q.branches in
  JObj [("acquired",configuration q.acquired);("published",configuration q.published);
    ("hierarchy",arr JStr path);("views",arr (fun (_,v) -> JStr v) q.acquired.views);
    ("nodes",arr encode_node (base_nodes @ L.concatMap nodes q.branches));("edges",pairs edges);
    ("subject",JStr "worker-a");("origin",JStr (origin q));("role",JInt q.role);
    ("selected",(match q.selected with None -> JNull | Some v -> JStr v));
    ("closedAt",(match q.closed_at with None -> JNull | Some t -> JStr (instant t)));
    ("grid",arr JStr q.grid);("events",arr record_at q.contributions);("held",photos.encode (L.map widen_photo q.held))]
let stimulus : codec query = {
  shape=record_of [("acquired",graph_shape);("published",graph_shape);
    ("hierarchy",array_of text.shape);("views",array_of text.shape);
    ("nodes",array_of node_shape);("edges",array_of (array_of text.shape));
    ("subject",text.shape);("origin",text.shape);("role",integer.shape);
    ("selected",nullable text.shape);("closedAt",nullable text.shape);
    ("grid",array_of text.shape);("events",array_of event_shape);("held",photos.shape)] [];
  encode=supply
}
let row_shape = record_of [("item",text.shape);("quantity",integer.shape);("phase",text.shape);
  ("severity",text.shape);("status",text.shape);("location",text.shape);("createdAt",text.shape);
  ("author",text.shape);("note",text.shape);("photos",photos.shape)] []
let encode_row (r:row) =
  JObj [("item",JStr r.item);("quantity",JInt r.quantity);("phase",JStr r.attributed);
    ("severity",JStr r.severity);("status",JStr r.state);("location",JStr r.place);
    ("createdAt",JStr r.timestamp);("author",JStr r.author);("note",JStr r.note);("photos",photos.encode r.photos)]
let content : codec (option report) = {
  shape=nullable (record_of [("title",text.shape);("subtitle",text.shape);("phase",text.shape);
    ("rows",array_of row_shape)] []);
  encode=(fun (v:option report) -> match v with None -> JNull | Some v ->
    JObj [("title",JStr v.path);("subtitle",JStr v.views);("phase",JStr v.current);
      ("rows",arr encode_row v.rows)])
}
