module GroupDraft
open FStar.List.Tot
open Conformance
module L = FStar.List.Tot
module C = LocalCatalogue
module T = FStar.Tactics

(* One local history, ending after creation, a content or path change,
   completion, an independent saved addition, or a selective clear.
   Each new path allocates a fresh pair of nodes per occurrence. *)
type version = {component:string; defect:string; severity:string; copies:list (string * string)}
type content = {time:string; note:option string; images:list int}
type finish = | Keep | Remove | Complete | Add : content -> finish | RemoveAddition : content -> finish
type history = {
  context:C.context; actor:string; role:int; point:list int; initial:version;
  edit:option content; revision:option version; last:finish
}
type contribution = {
  author:string; value:content; credit:option int; witness:option string; terminals:list string
}
type snapshot = {
  nodes:list string; edges:list (list string); kinds:list string; severity:list string;
  locations:list (list int); evidence:list contribution;
  rows:list string; quantities:list int; pins:list string; catalogue:list (list string)
}

let selected (h:history) = match h.revision with None -> h.initial | Some r -> r
let authorised (h:history) = h.role=0 && Policy.active {pin=h.context.policy;position=h.role}
let submitted (h:history) = match h.last with Keep | Remove -> false | _ -> true
let clearing (h:history) = match h.last with Remove | RemoveAddition _ -> true | _ -> false
let present (h:history) = authorised h && h.last <> Remove
let paths (h:history) = if present h then (selected h).copies else []
let opening (h:history) = {
  author="peer";value={time="2026-02-01T00:00:00.000Z";note=None;images=[]};
  credit=Some 0;witness=Some "peer@example.invalid";terminals=[h.context.root]}
let empty = {time="2026-02-01T00:00:01.000Z";note=None;images=[]}
let retained (h:history) =
  let local (v:content) (d:option int) =
    {author=h.actor;value=v;credit=d;witness=None;terminals=L.map snd (paths h)} in
  if not (present h) then [opening h] else
  let saved = match h.edit with None -> empty | Some change -> change in
  let extra = match h.last with Add v -> [local v None] | _ -> [] in
  opening h::local saved (if submitted h then Some 1 else None)::extra
let structure (h:history) =
  let root = h.context.root in
  let cut = h.context.dispatch in
  let path = selected h in
  L.concatMap (fun (branch,item) ->
    [(branch,cut,path.component,"medium",[]);(item,branch,path.defect,path.severity,h.point)]) (paths h)
  @ [(root,"",root,"medium",[]);(cut,root,cut,"medium",[])]
let ids (h:history) = L.map (fun (node,_,_,_,_) -> node) (structure h)
let edges (h:history) = L.concatMap (fun (node,parent,_,_,_) ->
  if parent="" then [] else [[parent;node]]) (structure h)
let names (h:history) = L.map (fun (_,_,name,_,_) -> name) (structure h)
let severities (h:history) = L.map (fun (_,_,_,level,_) -> level) (structure h)
let locations (h:history) = L.map (fun (_,_,_,_,point) -> point) (structure h)
let statuses (h:history) = if not (present h) then [] else
  [match h.last with Complete | RemoveAddition _ -> "Pending Sync" | _ -> "Saved"]
let quantities (h:history) : list int = if present h then [L.length (paths h)] else []
let pins (h:history) = match paths h with [] -> [] | (_,item)::_ -> if h.point=[] then [] else [item]
let catalogue (h:history) = if not (authorised h) then [] else [L.map (fun b -> b.C.parent.key) (C.options h.context)]
let correct (h:history) (o:snapshot) =
  o.nodes=ids h && o.edges=edges h && o.kinds=names h &&
  o.severity=severities h && o.locations=locations h && o.evidence=retained h &&
  o.rows=statuses h && o.quantities=quantities h && o.pins=pins h && o.catalogue=catalogue h
let witness (h:history) : o:snapshot{correct h o} = {
  nodes=ids h;edges=edges h;kinds=names h;severity=severities h;
  locations=locations h;evidence=retained h;rows=statuses h;
  quantities=quantities h;pins=pins h;catalogue=catalogue h}
let unique (h:history) (a b:snapshot)
  : Lemma (requires (correct h a /\ correct h b)) (ensures (a == b)) = ()

let words = vector text
let number_list = vector integer
let images = vector number_list
let paths_codec = vector words
let nullable = one_of [text.shape;JStr "null"]
let opt = function None -> JNull | Some name -> JStr name
let content_shape = record_of [("createdAt",text.shape);("note",nullable);("photos",images.shape)] []
let payload (v:content) = [
  ("createdAt",JStr v.time);("note",opt v.note);("photos",images.encode (L.map (fun n -> [n]) v.images))]
let step_shape = record_of [
  ("roleIndex",integer.shape);("action",text.shape);("node",text.shape);("location",number_list.shape);
  ("catalogueSelections",words.shape);("nodeIDs",paths_codec.shape);("severity",text.shape);
  ("control",text.shape);("createdAt",text.shape);("content",content_shape);("parentNode",text.shape)]
  ["node";"location";"catalogueSelections";"nodeIDs";"severity";"control";"createdAt";"content";"parentNode"]
let fields (v:version) = [
  ("catalogueSelections",words.encode [v.component;v.defect]);("severity",JStr v.severity);
  ("nodeIDs",paths_codec.encode (L.map (fun (a,b) -> [a;b]) v.copies))]
let target (v:version) = ("node",JStr (match v.copies with [] -> "" | (_,item)::_ -> item))
let commands (h:history) =
  let step (action:string) (args:list (string * json)) =
    JObj (("roleIndex",JInt h.role)::("action",JStr action)::args) in
  let content (v:content) = ("content",JObj (payload v)) in
  let create = step "editorCreate" (("parentNode",JStr h.context.dispatch)::
    ("location",number_list.encode h.point)::content empty::fields h.initial) in
  let edit = match h.edit with None -> [] | Some v -> [step "edit" [target h.initial;content v]] in
  let revise = match h.revision with None -> [] | Some v ->
    [step "editorReviseSaved" (target h.initial::fields v)] in
  let final = target (selected h) in
  let submit = if submitted h then [step "performAction"
    [final;("control",JStr "complete");("createdAt",JStr "2026-02-01T00:00:03.000Z")]] else [] in
  let add = match h.last with Add v | RemoveAddition v -> [step "save" [final;content v]] | _ -> [] in
  let remove = if clearing h then [step "deleteItem" [final]] else [] in
  [create] @ edit @ revise @ submit @ add @ remove
let input : codec history = {
  shape=record_of [("context",C.catalogue.shape);("actor",text.shape);("roleIndex",integer.shape);
    ("opening",record_of [("id",text.shape);("createdBy",text.shape);("createdAt",text.shape);
      ("delta",integer.shape);("witness",text.shape);("photos",images.shape);("note",nullable)] []);
    ("steps",array_of step_shape)] [];
  encode=(fun h -> let r=opening h in JObj [
    ("context",C.catalogue.encode h.context);("actor",JStr h.actor);("roleIndex",JInt h.role);
    ("opening",JObj ([("id",JStr "first");("createdBy",JStr r.author);("delta",JInt 0);
      ("witness",opt r.witness)] @ payload r.value));("steps",JArr (commands h))])
}
let record_shape = record_of [("author",text.shape);("content",content_shape);
  ("credit",one_of [integer.shape;JStr "null"]);("witness",nullable);("terminals",words.shape)] []
let record (r:contribution) = JObj [("author",JStr r.author);("content",JObj (payload r.value));
  ("credit",(match r.credit with None -> JNull | Some n -> JInt n));("witness",opt r.witness);
  ("terminals",words.encode r.terminals)]
let output : codec snapshot = {
  shape=record_of [("nodes",words.shape);("edges",paths_codec.shape);("kinds",words.shape);("severity",words.shape);
    ("locations",images.shape);("evidence",array_of record_shape);("rows",words.shape);
    ("quantities",number_list.shape);("pins",words.shape);("catalogue",paths_codec.shape)] [];
  encode=(fun o -> JObj [("nodes",words.encode o.nodes);("edges",paths_codec.encode o.edges);
    ("kinds",words.encode o.kinds);("severity",words.encode o.severity);("locations",images.encode o.locations);
    ("evidence",arr record o.evidence);("rows",words.encode o.rows);("quantities",number_list.encode o.quantities);
    ("pins",words.encode o.pins);("catalogue",paths_codec.encode o.catalogue)])
}

let pair : history = {
  context=C.alternate;actor="worker";role=0;point=[1;2;0];edit=None;revision=None;last=Keep;
  initial={component="seat";defect="tear";severity="low";copies=[("a1","a2");("b1","b2")]}}
let edited = {pair with edit=Some {time="2026-02-01T00:00:02.000Z";note=Some "Revised";images=[31]}}
let revision : version = {component="door";defect="crack";severity="high";copies=[("c1","c2");("d1","d2")]}
let revised = {edited with revision=Some revision}
let addition = {time="2026-02-01T00:00:04.000Z";note=Some "Again";images=[42]}
let spec : specification history snapshot = {
  title="groupDraft";extent="Local creation, content and structural changes, completion, additions and selective removal";
  input=input;output=output;valid=correct;answer=witness;unique=unique;
  fixtures=[
    ("new",pair);("single",{pair with initial={pair.initial with copies=[("a1","a2")]}});
    ("unplaced",{pair with point=[]});("read-only",{pair with role=1});
    ("extended",{pair with context={C.alternate with policy=C.extended}});
    ("revise-content",edited);("revise-structure",{pair with revision=Some revision});
    ("revise-both",revised);("clear-pair",{pair with last=Remove});
    ("clear-revised",{revised with last=Remove});("complete-edited",{revised with last=Complete});
    ("add-on-established",{revised with last=Add addition});
    ("keep-submitted",{revised with last=RemoveAddition addition})];
  controls=[
    ("one draft shared by both occurrences",L.length (retained revised)=2 &&
      L.length (paths revised)=2);
    ("clearing a later draft keeps the submitted edit",retained {revised with last=RemoveAddition addition}
      = retained {revised with last=Complete})]
}

let evidence_law (r:rule) (on:history -> Tot bool) : clause history snapshot = {
  requirement=r;enabled=on;holds=(fun h o -> o.evidence=retained h);
  violate=(fun h o -> {o with evidence=opening h::o.evidence})}
let always (_:history) = true
let laws : list (clause history snapshot) = [
  {requirement=Ears.r_5_3_7;enabled=always;holds=(fun h o -> o.quantities=quantities h && o.nodes=ids h);
    violate=(fun _ o -> {o with quantities=1::o.quantities})};
  {requirement=Ears.r_5_3_10;enabled=always;holds=(fun h o -> o.locations=locations h);
    violate=(fun _ o -> {o with locations=[]::o.locations})};
  {requirement=Ears.r_5_3_12;enabled=always;holds=(fun h o -> o.severity=severities h);
    violate=(fun _ o -> {o with severity="low"::o.severity})};
  {requirement=Ears.r_5_9_5;enabled=always;holds=(fun h o -> o.edges=edges h && o.kinds=names h);
    violate=(fun _ o -> {o with kinds="unknown"::o.kinds})};
  {requirement=Ears.r_5_9_2;enabled=always;holds=(fun h o -> o.rows=statuses h);
    violate=(fun _ o -> {o with rows="Saved"::o.rows})};
  {requirement=Ears.r_4_8_9;enabled=always;holds=(fun h o -> o.pins=pins h && o.catalogue=catalogue h);
    violate=(fun _ o -> {o with pins="extra"::o.pins})};
  evidence_law Ears.r_5_9_1 (fun h -> not (authorised h));
  evidence_law Ears.r_5_3_8 (fun h -> authorised h && h.last=Keep && h.edit=None);
  evidence_law Ears.r_5_9_3 (fun h -> authorised h && h.last=Keep && h.edit<>None);
  evidence_law Ears.r_5_9_7 (fun h -> authorised h && h.last=Complete);
  evidence_law Ears.r_5_9_4 (fun h -> authorised h && (match h.last with Add _ -> true | _ -> false));
  evidence_law Ears.r_4_8_7 (fun h -> authorised h && h.last=Remove);
  evidence_law Ears.r_4_8_8 (fun h -> authorised h && (match h.last with RemoveAddition _ -> true | _ -> false))]
let complete (h:history) (o:snapshot)
  : Lemma (requires (clauses_hold laws h o)) (ensures (correct h o)) =
  expand_tests laws h o;
  assert (each_test laws h o ==> correct h o) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test;`%evidence_law;`%always;`%correct]];T.smt ())
let consistent (h:history) : Lemma (ensures (clauses_hold laws h (witness h))) =
  expand_tests laws h (witness h);
  assert (each_test laws h (witness h)) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test;`%evidence_law;`%always;`%witness]];T.smt ())
let operation = distinguish spec laws complete consistent
