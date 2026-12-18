module Streams
open Conformance
open FStar.List.Tot
module L = FStar.List.Tot
module T = FStar.Tactics

(* A public observation snapshot contains a prefix and a separate detail
   stream. The two are intentionally observed before any client-side join. *)
type work = {
  root:string;dispatch:string;detail:string;runtime:string;selected_view:string;
  stages:list string;subject:string;members:list string;requested:bool;known:bool
}
let current = {root="north";dispatch="route";detail="fault";runtime="source-a";selected_view="outside";
               stages=["entry";"review"];subject="alice";members=["bob"];requested=false;known=false}
let full (q:work) = q.requested || L.mem q.subject q.members
let prefix_nodes (q:work) = [q.root;q.dispatch]
let all_nodes (q:work) = [q.root;q.dispatch;q.detail]
let config_ids (q:work) = ["project-type";"dispatch-type";"detail-type"] @ all_nodes q
let cropped (q:work) = ["project-type";"dispatch-type"] @ prefix_nodes q
let work_codec : codec work = {
  shape=record_of [("root",text.shape);("dispatch",text.shape);("detail",text.shape);("runtime",text.shape);
    ("view",text.shape);("stages",array_of text.shape);("subject",text.shape);("members",array_of text.shape);
    ("requested",boolean.shape);("known",boolean.shape)] [];
  encode=(fun q -> JObj [("root",JStr q.root);("dispatch",JStr q.dispatch);("detail",JStr q.detail);("runtime",JStr q.runtime);
    ("view",JStr q.selected_view);("stages",arr JStr q.stages);("subject",JStr q.subject);("members",arr JStr q.members);
    ("requested",JBool q.requested);("known",JBool q.known)])
}
type advertised = {cut:string;configuration:string;nodes:list string;partial_config:option (list string)}
type scope_result = {pins:list (string & list string);joined:list advertised;partial:list advertised;
                     details:list (list string);after_members:list (list string)}
let projection (q:work) (included:option (list string)) =
  {cut=q.dispatch;configuration=q.runtime;nodes=prefix_nodes q;partial_config=included}
let access (q:work) (o:scope_result) =
  if full q then
    o.pins = (if q.known then [] else [(q.runtime,config_ids q)]) &&
    o.joined = [projection q None] && o.partial = [] && o.details = [all_nodes q]
  else o.pins = [] && o.joined = [] && o.partial = [projection q (Some (cropped q))] && o.details = []
let no_join (q:work) (o:scope_result) = o.after_members = [q.members]
let read_only (q:work) = q.requested && not (L.mem q.subject q.members)
let scope_valid (q:work) (o:scope_result) = access q o && no_join q o
let scope_witness (q:work) : o:scope_result{scope_valid q o} =
  {pins=(if full q && not q.known then [(q.runtime,config_ids q)] else []);
   joined=(if full q then [projection q None] else []);
   partial=(if full q then [] else [projection q (Some (cropped q))]);
   details=(if full q then [all_nodes q] else []);after_members=[q.members]}
let advertised_codec : codec advertised = {
  shape=record_of [("cut",text.shape);("configuration",text.shape);("nodes",array_of text.shape);
    ("partialConfig",one_of [array_of text.shape;JStr "null"])] [];
  encode=(fun p -> JObj [("cut",JStr p.cut);("configuration",JStr p.configuration);("nodes",arr JStr p.nodes);
    ("partialConfig",(match p.partial_config with None -> JNull | Some ids -> arr JStr ids))])
}
let scope_laws : list (clause work scope_result) = [
  {requirement=Ears.r_13_6_6;enabled=full;holds=(fun q o -> access q o && (read_only q || no_join q o));
   violate=(fun _ o -> {o with details=[]})};
  {requirement=Ears.r_13_6_7;enabled=(fun q -> not (full q));holds=scope_valid;
   violate=(fun _ o -> {o with partial=[]})};
  {requirement=Ears.r_13_6_8;enabled=read_only;holds=no_join;violate=(fun q o -> {o with after_members=[q.subject::q.members]})}
]
let scopes : specification work scope_result = {
  title="leaseScope";extent="Unjoined, joined and explicitly requested work, with and without a known runtime pin.";
  input=work_codec;
  output={shape=record_of [("pins",array_of (record_of [("id",text.shape);("entities",array_of text.shape)] []));
    ("joined",array_of advertised_codec.shape);("partial",array_of advertised_codec.shape);
    ("details",array_of (array_of text.shape));("afterMembers",array_of (array_of text.shape))] [];
    encode=(fun o -> JObj [
      ("pins",arr (fun (id,es) -> JObj [("id",JStr id);("entities",arr JStr es)]) o.pins);
      ("joined",arr advertised_codec.encode o.joined);("partial",arr advertised_codec.encode o.partial);
      ("details",arr (arr JStr) o.details);("afterMembers",arr (arr JStr) o.after_members)])};
  valid=scope_valid;answer=scope_witness;unique=(fun q a b ->
    match full q with true -> () | false -> ());
  controls=[("interest grants detail without membership",read_only {current with requested=true})];
  fixtures=[("advertise-only",current);("requested",{current with requested=true});
    ("member",{current with members=["alice"]});("member-already-has-pin",{current with members=["alice"];known=true});
    ("requested-already-has-pin",{current with requested=true;known=true})]
}
let all_scopes (q:work) (o:scope_result) :
  Lemma (requires (clauses_hold scope_laws q o)) (ensures (scope_valid q o)) =
  assert (clauses_hold scope_laws q o ==> scope_valid q o) by
    (T.norm [iota;zeta;delta_only [`%scope_laws;`%scope_valid;`%clauses_hold;`%enabled_test;`%clause_tests;`%L.for_all;`%L.map]];T.smt ())
let scopes_consistent (q:work) :
  Lemma (ensures (clauses_hold scope_laws q (scope_witness q))) =
  expand_tests scope_laws q (scope_witness q)

(* A held photo read is released by the test environment only after the
   first tick and an independent notification have had a turn to finish. *)
type change = | Keep | Replace | Close
type picture = {digest:string;bytes:list int}
type pending = {
  source:(w:work{L.mem w.subject w.members});picture_id:string;message_id:string;reference:(refs:list string{Cons? refs});available:list picture;
  during:change
}
type datum_evidence = {
  de_id:string;de_author:string;de_created_at:string;de_witness:string;
  de_note:option string;de_photos:list string;de_delta:int
}
type fact = {workflow:string;node_ids:list string;relations:list (string & string);holdings:list (string & string);
             datums:list datum_evidence;images:list (list int)}
type frames = {
  prefix_datums:list (list datum_evidence);prefix_holdings:list (list (string & string));
  finished:bool;notifications:list string;before:list (list fact);after:list (list fact)
}
let opening_datum : datum_evidence = {
  de_id="opening";de_author="workflow@visaris.system";de_created_at="2026-01-01T01:00:00.000Z";
  de_witness="workflow@visaris.system";de_note=None;de_photos=[];de_delta=0
}
let picture_datum (q:pending) : datum_evidence = {
  de_id=q.picture_id;de_author="bob";de_created_at="2026-01-01T01:00:01.000Z";
  de_witness="bob@example.invalid";de_note=Some "photo report";de_photos=q.reference;de_delta=1
}
let message_datum (q:pending) : datum_evidence = {
  de_id=q.message_id;de_author="bob";de_created_at="2026-01-01T01:00:02.000Z";
  de_witness="bob@example.invalid";de_note=Some "text report";de_photos=[];de_delta=1
}
let empty : fact = {workflow="current";node_ids=[];relations=[];holdings=[];datums=[];images=[]}
let rec distinct (seen:list string) (xs:list string) : Tot (list string) (decreases xs) = match xs with
  | [] -> []
  | h::tl -> if L.mem h seen then distinct seen tl else h::distinct (h::seen) tl
let rec photo (digest:string) (ps:list picture) : option (list int) = match ps with
  | [] -> None | p::tl -> if p.digest = digest then Some p.bytes else photo digest tl
let rec fetch_all (ids:list string) (ps:list picture) : option (list (list int)) =
  match ids with
  | [] -> Some []
  | h::tl ->
    (match photo h ps,fetch_all tl ps with Some image,Some rest -> Some (image::rest) | _ -> None)
let immediate (q:pending) = L.map (fun f -> [f]) [
  {empty with node_ids=[q.source.detail]};
  {empty with relations=[(q.source.dispatch,q.source.detail)]};
  {empty with holdings=[(q.source.dispatch,q.picture_id)]};
  {empty with holdings=[(q.source.detail,q.message_id)]};
  {empty with datums=[message_datum q]}
]
let released (q:pending) =
  match fetch_all (distinct [] q.reference) q.available with
  | None -> []
  | Some photos -> [[{empty with datums=[picture_datum q];images=photos}]]
let changed (q:pending) = q.during <> Keep
let atomic (q:pending) (o:frames) = o.prefix_datums=[[opening_datum]] &&
  o.prefix_holdings=[[(q.source.root,"opening")]] && (changed q || o.after = released q)
let responsive (q:pending) (o:frames) = o.finished && o.notifications=["another-visit"]
let fresh_context (q:pending) (o:frames) = not (changed q) || o.after=[]
let individual (q:pending) (o:frames) = o.before = immediate q
let frames_valid (q:pending) (o:frames) = atomic q o && responsive q o && fresh_context q o && individual q o
let expected_frames (q:pending) : o:frames{frames_valid q o} =
  {prefix_datums=[[opening_datum]];prefix_holdings=[[(q.source.root,"opening")]];
   finished=true;notifications=["another-visit"];before=immediate q;after=(if changed q then [] else released q)}
let pair_shape (a b:string) = record_of [(a,text.shape);(b,text.shape)] []
let pair_json (a b:string) (x:string & string) = JObj [(a,JStr (fst x));(b,JStr (snd x))]
let hold_shape = pair_shape "node" "datum"
let holding = pair_json "node" "datum"
let pic_codec : codec picture = {
  shape=record_of [("id",text.shape);("bytes",array_of integer.shape)] [];
  encode=(fun p -> JObj [("id",JStr p.digest);("bytes",arr JInt p.bytes)])
}
let datum_ev_codec : codec datum_evidence = {
  shape=record_of [("id",text.shape);("createdBy",text.shape);("createdAt",text.shape);
    ("witness",text.shape);("note",one_of [text.shape;JStr "null"]);("photos",array_of text.shape);("delta",integer.shape)] [];
  encode=(fun d -> JObj [("id",JStr d.de_id);("createdBy",JStr d.de_author);("createdAt",JStr d.de_created_at);
    ("witness",JStr d.de_witness);("note",(match d.de_note with None -> JNull | Some s -> JStr s));
    ("photos",arr JStr d.de_photos);("delta",JInt d.de_delta)])
}
let fact_codec : codec fact = {
  shape=record_of [("workflow",text.shape);("nodes",array_of text.shape);("relations",array_of (pair_shape "parent" "child"));
    ("holdings",array_of hold_shape);("datums",array_of datum_ev_codec.shape);("photos",array_of (array_of integer.shape))] [];
  encode=(fun f -> JObj [("workflow",JStr f.workflow);("nodes",arr JStr f.node_ids);("relations",arr (pair_json "parent" "child") f.relations);
    ("holdings",arr holding f.holdings);("datums",arr datum_ev_codec.encode f.datums);("photos",arr (arr JInt) f.images)])
}
let frame_laws : list (clause pending frames) = [
  {requirement=Ears.r_13_6_9;enabled=(fun _ -> true);holds=atomic;violate=(fun q o -> {o with prefix_datums=[[picture_datum q]]})};
  {requirement=Ears.r_13_6_10;enabled=(fun _ -> true);holds=responsive;violate=(fun _ o -> {o with finished=false})};
  {requirement=Ears.r_13_6_11;enabled=changed;holds=fresh_context;violate=(fun q o -> {o with after=released q})};
  {requirement=Ears.r_13_6_14;enabled=(fun _ -> true);holds=individual;violate=(fun _ o -> {o with before=[]})}
]
let first_photo = {digest="red";bytes=[1;2;3]}
let picture_query : pending = {
  source={current with members=["alice"]};picture_id="image-report";message_id="text-report";
  reference=["red";"blue";"red"];available=[first_photo;{digest="blue";bytes=[17;44]}];during=Keep
}
let frame_spec : specification pending frames = {
  title="observationFrames";extent="Pending evidence reads, independent factual units, atomic image delivery and superseded sessions.";
  input={shape=record_of [("source",work_codec.shape);("pictureId",text.shape);("messageId",text.shape);
    ("reference",array_of text.shape);("available",array_of pic_codec.shape);("during",text.shape)] [];
    encode=(fun q -> JObj [("source",work_codec.encode q.source);("pictureId",JStr q.picture_id);("messageId",JStr q.message_id);
      ("reference",arr JStr q.reference);("available",arr pic_codec.encode q.available);
      ("during",JStr (match q.during with Keep -> "keep" | Replace -> "replace" | Close -> "close"))])};
  output={shape=record_of [("prefixDatums",array_of (array_of datum_ev_codec.shape));("prefixHoldings",array_of (array_of hold_shape));
    ("finished",boolean.shape);("notifications",array_of text.shape);
    ("before",array_of (array_of fact_codec.shape));("after",array_of (array_of fact_codec.shape))] [];
    encode=(fun o -> JObj [("prefixDatums",arr (arr datum_ev_codec.encode) o.prefix_datums);("prefixHoldings",arr (arr holding) o.prefix_holdings);
      ("finished",JBool o.finished);("notifications",arr JStr o.notifications);
      ("before",arr (arr fact_codec.encode) o.before);("after",arr (arr fact_codec.encode) o.after)])};
  valid=frames_valid;answer=expected_frames;unique=(fun _ _ _ -> ());
  controls=[("all distinct images are required",released picture_query =
      [[{empty with datums=[picture_datum picture_query];images=[[1;2;3];[17;44]]}]] &&
      released {picture_query with available=[first_photo]} = [])];
  fixtures=[("slow-photos",picture_query);("missing-photo",{picture_query with available=[first_photo]});
    ("connection-replaced",{picture_query with during=Replace});("workflow-completed",{picture_query with during=Close})]
}
let all_frames (q:pending) (o:frames) :
  Lemma (requires (clauses_hold frame_laws q o)) (ensures (frames_valid q o)) =
  assert (clauses_hold frame_laws q o ==> frames_valid q o) by
    (T.norm [iota;zeta;delta_only [`%frame_laws;`%frames_valid;`%fresh_context;`%clauses_hold;`%enabled_test;`%clause_tests;`%L.for_all;`%L.map]];T.smt ())
let frames_consistent (q:pending) :
  Lemma (ensures (clauses_hold frame_laws q (expected_frames q))) =
  expand_tests frame_laws q (expected_frames q)
let operations = [
  distinguish scopes scope_laws all_scopes scopes_consistent;
  distinguish frame_spec frame_laws all_frames frames_consistent
]

