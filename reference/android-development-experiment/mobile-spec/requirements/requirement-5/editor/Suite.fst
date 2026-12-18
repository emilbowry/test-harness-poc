module Suite
open FStar.List.Tot
open Conformance
open Editor
module L = FStar.List.Tot
module N = Notes

let words = vector text
let photos = vector integer
let optional_int = one_of [integer.shape; JStr "null"]
module C = LocalCatalogue
module A = Amount
let nullable = one_of [text.shape;JStr "null"]
let entry_shape = record_of [
  ("root",boolean.shape); ("id",text.shape); ("createdBy",text.shape); ("createdAt",text.shape);
  ("photos",photos.shape); ("note",text.shape); ("delta",integer.shape); ("witness",text.shape);
  ("verdict",nullable)
] ["delta";"witness"]
let optional (v:option string) = match v with None -> JNull | Some x -> JStr x
let entry (r:record_entry) =
  let minute = (if r.minute < 10 then "0" else "") ^ string_of_int r.minute in
  JObj ([("root",JBool r.root);("id",JStr r.value.id);("createdBy",JStr r.author);
         ("createdAt",JStr ("2026-01-01T00:" ^ minute ^ ":00.000Z"));
         ("photos",photos.encode r.value.photos);("note",JStr r.value.note);
         ("verdict",optional r.verdict)] @
         (match r.submitted_delta with None -> [] | Some d -> [("delta",JInt d)]) @
         (if r.witnessed then [("witness",JStr (r.author ^ "@example.invalid"))] else []))
let editor_input : codec form = {
  shape=record_of [
    ("context",C.catalogue.shape);("path",words.shape);("existing",words.shape);("severity",text.shape);("create",boolean.shape);
    ("actor",text.shape);("entries",array_of entry_shape);("role",integer.shape);("copies",integer.shape);
    ("members",words.shape);("edits",one_of [photos.shape;JStr "null"])] [];
  encode=(fun q -> JObj [
    ("context",C.catalogue.encode q.context);("actor",JStr q.actor);
    ("path",words.encode (if q.create then q.chosen else []));
    ("existing",words.encode (if q.create then ["seat";"tear"] else q.chosen));("severity",JStr q.severity);("create",JBool q.create);
    ("entries",arr entry q.entries);("role",JInt q.position);
    ("copies",JInt q.count);("members",words.encode q.members);
    ("edits",(match q.edits with None -> JNull | Some ps -> photos.encode ps))])
}
let evidence_codec : codec evidence = {
  shape=record_of [("id",text.shape);("note",text.shape);("photos",photos.shape)] [];
  encode=(fun e -> JObj [("id",JStr e.id);("note",JStr e.note);("photos",photos.encode e.photos)])
}
let field_codec : codec field = {
  shape=record_of [("options",words.shape);("selected",text.shape)] [];
  encode=(fun f -> JObj [("options",words.encode f.options);("selected",JStr f.selected)])
}
let editor_output : codec view = {
  shape=record_of [
    ("showSeverity",boolean.shape);("showQuantity",boolean.shape);
    ("rawSubmissions",array_of evidence_codec.shape);("catalogue",array_of field_codec.shape);("changeSeverity",boolean.shape);
    ("severities",words.shape);("fixedSeverity",text.shape);
    ("changeQuantity",boolean.shape);("quantity",integer.shape);("readOnly",boolean.shape);
    ("editable",array_of evidence_codec.shape); ("submitted",array_of evidence_codec.shape);
    ("allowance",integer.shape);("remaining",integer.shape);("addPhoto",boolean.shape);
    ("draft",photos.shape)] [];
  encode=(fun v -> JObj [
    ("showSeverity",JBool v.show_severity);("showQuantity",JBool v.show_quantity);
    ("rawSubmissions",arr evidence_codec.encode v.raw_submissions);
    ("catalogue",arr field_codec.encode v.catalogue);("changeSeverity",JBool v.change_severity);
    ("severities",words.encode v.severities);("fixedSeverity",JStr v.fixed_severity);
    ("changeQuantity",JBool v.change_quantity);("quantity",JInt v.quantity);
    ("readOnly",JBool v.read_only);("editable",arr evidence_codec.encode v.editable);
    ("submitted",arr evidence_codec.encode v.submitted);("allowance",JInt v.allowance);
    ("remaining",JInt v.remaining);("addPhoto",JBool v.add_photo);("draft",photos.encode v.draft)])
}

let opening (minute:nat) (delta:int) : record_entry =
  {root=true;author="cohort";minute;submitted_delta=Some delta;witnessed=true;verdict=None;
   value={id="opening-" ^ string_of_int minute;note="";photos=[]}}
let local_draft : record_entry =
  {root=false;author="worker";minute=1;submitted_delta=None;witnessed=false;verdict=None;
   value={id="local";note="Seat cushion";photos=[11;12]}}
let first = {local_draft with author="peer";witnessed=true;submitted_delta=Some 1;
  value={id="initial";note="Seat cushion";photos=[21;22]}}
let repair = {first with author="worker";minute=3;
  value={id="repair";note="Repaired";photos=[31;32]}}
let failure = {first with author="checker";minute=5;submitted_delta=Some (-1);verdict=Some "fail";
  value={id="review";note="Still loose";photos=[41]}}
let saved : form = {
  context=C.alternate;severity="high";chosen=["seat";"tear"];create=false;count=1;
  members=["worker"];actor="worker";position=0;entries=[opening 0 0;local_draft];edits=None}
let fresh = {saved with create=true;chosen=[]}
let copies = {saved with count=2}
let pending = {saved with entries=[opening 0 0;{local_draft with submitted_delta=Some 1}]}
let peer = {saved with entries=[opening 0 0;first];members=["worker";"peer"]}
let viewer = {peer with entries=[opening 0 1;first;opening 2 0];members=["other"]}
let returned = {saved with position=1;entries=[
    opening 0 1;first;opening 2 1;repair;opening 4 (-1);failure;opening 6 0]}
let changing (q:form) (images:list int) = {q with edits=Some images}
let choosing (path:list string) = {fresh with chosen=path}
let cases = [
  ("new-beside-saved",fresh);
  ("without-severity",{fresh with context={C.alternate with selected="secondary"}});
  ("single-defect",choosing ["seat"]);
  ("selected-defect",choosing ["seat";"tear"]);
  ("unnamed-choice",choosing ["door"]);
  ("select-unnamed",choosing ["door";"crack"]);
  ("three-entries-same-image",changing fresh [13;13;13]);
  ("reopen-saved",saved);("alternate-severity",{saved with severity="low"});
  ("retained",changing saved [11;12]);
  ("one-removed",changing saved [12]);
  ("both-removed",changing saved []);
  ("last-slot",changing saved [11;12;13]);
  ("reopen-linked-pair",copies);
  ("linked-pair-retained",changing copies [11;12]);
  ("linked-pair-removed",changing copies [11]);
  ("pending",pending);
  ("colleague",peer);
  ("read-only-after-handover",viewer);
  ("return-after-failed-verdict",returned);
  ("new-photo-on-return",changing returned [51]);
  ("reversed-storage",{returned with entries=L.rev returned.entries});
  ("alternate-order",{fresh with context={C.base with policy=C.extended;cap=5}});
  ("no-slots",{fresh with context={C.alternate with cap=0}});
  ("over-allowance",changing {fresh with context={C.alternate with cap=1}} [13;14])
]
let repeat_visit (q:form) = L.length (openings q) > q.position + 1 && available q
let submitted (q:form) = not (revise q)
let editing (q:form) = private_draft q && q.edits <> None
let editor : specification form view = {
  title="editor";extent="Catalogue and evidence for one worker, including a quantity pair, a pending submission and a second service visit";
  input=editor_input;output=editor_output;valid=allowed;answer=present;unique=Editor.unique;fixtures=cases;
  controls=[
    ("saved pair costs two slots",(present (changing copies [11;12])).remaining = 1);
    ("removing one restores one slot",(present (changing saved [11])).remaining = 2);
    ("duplicate images still fill the allowance",not (present (changing fresh [13;13;13])).add_photo);
    ("pending is not a draft",(present pending).editable = [] &&
                              (present pending).remaining = 1);
    ("prior photos are retained without spending a slot",
       L.length (present returned).submitted = 3 && (present returned).remaining = 3);
    ("sole option still unchosen",(present (choosing ["seat"])).catalogue =
       [{options=["Seating";"Door"];selected="Seating"};{options=["Tear"];selected=""}])
  ]
}

(* Each catalogue law governs the same path under a different editing
   condition. Don't infer a selected child from a singleton option list. *)
let branch_children (q:form) = match q.chosen with
  | [] -> []
  | key::_ ->
    match L.find (fun b -> b.C.parent.key = key) (C.options q.context) with
    | Some b -> b.C.children
    | None -> []
let single_choice (q:form) = L.length (branch_children q) = 1 && L.length q.chosen = 1
let unnamed (q:form) = L.existsb (fun c -> c.C.label = None) (branch_children q)
let new_choice (q:form) = revise q && creating q && q.chosen <> []
let catalogue_law (r:rule) (p:form -> Tot bool) : clause form view = {
  requirement=r;enabled=p;holds=(fun q o -> o.catalogue = levels q);
  violate=(fun _ o -> {o with catalogue={options=[];selected="unknown"}::o.catalogue})
}
let remaining_law (r:rule) (p:form -> Tot bool) : clause form view = {
  requirement=r;enabled=p;holds=(fun q o -> o.remaining + charged q = q.context.cap);
  violate=(fun _ o -> {o with remaining=o.remaining+1})
}
let saved_images (q:form) = L.concatMap (fun r -> r.value.photos) (private_items q)
let removal (q:form) = L.length (changes q) < L.length (saved_images q)
let group (q:form) = private_draft q && q.count > 1
let reopening (q:form) = private_draft q && available q
let editable_law (q:form) (o:view) =
  o.editable = (if available q then values (private_items q) else [])
let always (_:form) = true
let editor_laws : list (clause form view) = [
  {requirement=Ears.r_5_1_2;enabled=reopening;holds=editable_law;
    violate=(fun _ o -> {o with editable=[]})};
  {requirement=Ears.r_5_1_3;enabled=always;holds=(fun q o ->
      o.read_only = not (available q) && (reopening q || editable_law q o) &&
      o.raw_submissions = values (if available q then prior q else items q));
    violate=(fun _ o -> {o with raw_submissions=first.value::o.raw_submissions})};
  catalogue_law Ears.r_5_2_1 (fun q -> new_choice q && not (unnamed q || single_choice q));
  catalogue_law Ears.r_5_2_2 (fun q -> revise q && creating q && q.chosen = []);
  catalogue_law Ears.r_5_2_3 (fun q -> new_choice q && unnamed q && not (single_choice q));
  catalogue_law Ears.r_5_2_4 (fun q -> new_choice q && single_choice q);
  catalogue_law Ears.r_5_2_10 submitted;
  catalogue_law Ears.r_5_9_13 (fun q -> revise q && not (creating q));
  {requirement=Ears.r_5_3_2;enabled=(fun q -> revise q && severity_enabled q);
    holds=(fun q o -> o.show_severity && o.change_severity && o.severities=["low";"medium";"high"]
      && o.fixed_severity=q.severity);
    violate=(fun _ o -> {o with severities=[]})};
  {requirement=Ears.r_5_3_3;enabled=(fun q -> submitted q && severity_enabled q);
    holds=(fun q o -> o.show_severity && o.fixed_severity=q.severity && o.severities=["low";"medium";"high"]);
    violate=(fun _ o -> {o with fixed_severity=o.fixed_severity ^ "!"})};
  {requirement=Ears.r_5_3_4;enabled=always;
    holds=(fun q o -> o.show_quantity=severity_enabled q &&
       o.change_quantity=(creating q && revise q && severity_enabled q) &&
       (group q || o.quantity=(if private_draft q then q.count else 1)));
    violate=(fun _ o -> {o with change_quantity=not o.change_quantity})};
  {requirement=Ears.r_5_3_9;enabled=group;holds=(fun q o -> o.quantity=q.count);
    violate=(fun _ o -> {o with quantity=1})};
  {requirement=Ears.r_5_3_11;enabled=(fun q -> not (severity_enabled q));
    holds=(fun _ o -> not o.show_severity && not o.change_severity && o.severities=[] && o.fixed_severity="");
    violate=(fun _ o -> {o with show_severity=true})};
  {requirement=Ears.r_5_3_13;enabled=(fun q -> submitted q && severity_enabled q);
    holds=(fun _ o -> not o.change_severity);violate=(fun _ o -> {o with change_severity=true})};
  remaining_law Ears.r_5_5_2 (fun q -> not (creating q || repeat_visit q || editing q));
  remaining_law Ears.r_5_5_3 creating;
  remaining_law Ears.r_5_5_4 (fun q -> not (creating q || repeat_visit q || removal q) && editing q);
  {requirement=Ears.r_5_5_5;enabled=always;holds=(fun q o -> o.draft=changes q);
    violate=(fun _ o -> {o with draft=1::o.draft})};
  remaining_law Ears.r_5_5_6 (fun q -> not (creating q) && repeat_visit q);
  {requirement=Ears.r_5_5_7;enabled=always;holds=(fun q o -> o.allowance=q.context.cap &&
      (charged q >= q.context.cap || o.add_photo=available q));
    violate=(fun _ o -> {o with allowance=o.allowance+1})};
  {requirement=Ears.r_5_5_8;enabled=(fun q -> charged q >= q.context.cap);holds=(fun _ o -> not o.add_photo);
    violate=(fun _ o -> {o with add_photo=true})};
  remaining_law Ears.r_5_5_9 (fun q -> not (creating q || repeat_visit q) && editing q && removal q);
  {requirement=Ears.r_5_7_4;enabled=always;holds=(fun q o ->
      L.map (fun r -> r.id) o.submitted = L.map (fun r -> r.id) (review q) &&
      (repeat_visit q || o.submitted = review q));
    violate=(fun _ o -> {o with submitted=(match o.submitted with
      | [] -> [first.value] | h::t -> {h with id=h.id ^ "!"}::t)})};
  {requirement=Ears.r_5_7_12;enabled=repeat_visit;
    holds=(fun q o -> L.map (fun r -> (r.note,r.photos)) o.submitted =
                      L.map (fun r -> (r.note,r.photos)) (review q));
    violate=(fun _ o -> {o with submitted=L.map (fun r -> {r with photos=1::r.photos}) o.submitted})}
]
module T = FStar.Tactics
let rec evidence_equal (xs ys:list evidence) : Lemma
    (requires (L.map (fun r -> r.id) xs == L.map (fun r -> r.id) ys /\
               L.map (fun r -> (r.note,r.photos)) xs == L.map (fun r -> (r.note,r.photos)) ys))
    (ensures (xs == ys)) (decreases xs) =
  match xs,ys with
  | [],[] -> ()
  | x::xs,y::ys -> evidence_equal xs ys
let complete_editor (q:form) (v:view)
  : Lemma (requires (clauses_hold editor_laws q v)) (ensures (allowed q v)) =
  expand_tests editor_laws q v;
  assert (each_test editor_laws q v ==>
    (v.submitted == review q \/
     (L.map (fun r -> r.id) v.submitted == L.map (fun r -> r.id) (review q) /\
      L.map (fun r -> (r.note,r.photos)) v.submitted == L.map (fun r -> (r.note,r.photos)) (review q)))) by
      (T.norm [iota;zeta;delta_only [`%editor_laws;`%each_test;`%enabled_test;`%always]];T.smt ());
  (if v.submitted <> review q then evidence_equal v.submitted (review q));
  assert (v.submitted == review q);
  assert ((each_test editor_laws q v /\ v.submitted == review q) ==> allowed q v) by
    (T.norm [iota;zeta;delta_only [`%editor_laws;`%each_test;`%enabled_test;`%catalogue_law;
      `%remaining_law;`%always;`%submitted;`%new_choice;`%editable_law;`%allowed]];T.smt ())
let consistent_editor (q:form)
  : Lemma (ensures (clauses_hold editor_laws q (present q))) =
  expand_tests editor_laws q (present q);
  assert (each_test editor_laws q (present q)) by
    (T.norm [iota;zeta;delta_only [`%editor_laws;`%each_test;`%enabled_test;`%catalogue_law;
      `%remaining_law;`%always;`%submitted;`%new_choice;`%editable_law;`%present;`%allowed]];T.smt ())

open Notes
let notes_input : codec N.submission = {
  shape=record_of [("prose",nullable);("hours",nullable);
    ("materials",array_of (record_of [("name",text.shape);("price",text.shape)] []))] [];
  encode=(fun (q:N.submission) -> JObj [("prose",(if q.remove_text then JNull else JStr q.text));
    ("hours",(match q.hours with None -> JNull | Some n -> JStr (A.text_of n)));
    ("materials",arr (fun m -> JObj [("name",JStr m.N.name);("price",JStr (A.text_of m.N.price))]) q.materials)])
}
let notes_output : codec N.restored = {
  shape=record_of [("prose",text.shape);("names",words.shape);("costs",words.shape);("time",nullable)] [];
  encode=(fun o -> JObj [("prose",JStr o.prose);("names",words.encode o.names);
                          ("costs",words.encode o.costs);("time",optional o.time)])
}
let sample : N.request = {text="  Refitted\n lower fastening  ";remove_text=false;
  materials=[{name="Fixing";price=A.Decimal 25 (-1)};{name="Washer";price=A.Decimal 25 (-2)}];
  hours=Some (A.Decimal 15 (-1))}
let amounts : list (string * N.request) = [
  ("materials-and-time",sample);
  ("prose-only",{sample with materials=[];hours=None});
  ("time-only",{sample with remove_text=true;materials=[]});
  ("materials-only",{sample with remove_text=true;hours=None});
  ("zero",{sample with materials=[{name="Spare";price=A.zero}];hours=Some A.zero});
  ("quoted-name",{sample with materials=[{name="Bracket \"}]]\"";price=A.Decimal 175 (-2)}]});
  ("rounded",{sample with materials=[{name="Small";price=A.Decimal 1 (-1)}];hours=Some (A.Decimal 21 (-2))})]
let notes : specification N.submission N.restored = {
  title="breakdown";extent="Reopen admitted materials and independent time with binary64 precision";
  input=notes_input;output=notes_output;valid=N.keeps;answer=N.reopen;unique=N.unique;
  fixtures=L.concatMap #(string * N.request) #(string * N.submission) (fun (k,q) -> if N.eligible q then [(k,(q <: N.submission))] else []) amounts;
  controls=[
    ("expected valid submissions",L.for_all (fun (_,q) -> N.eligible q) amounts);
    ("negative and nonfinite costs and hours cannot be submitted",L.for_all (fun n ->
       not (N.eligible {sample with hours=Some n}) &&
       not (N.eligible {sample with materials=[{name="Fixing";price=n}]}))
        [A.Decimal (-1) 0;A.Nan;A.Infinity;A.MinusInfinity;A.Decimal 1 400]);
    ("whitespace-only materials cannot be submitted",not (N.eligible
      {sample with materials=[{name="\t\n ";price=A.zero}]}));
    ("the decimal tenth rounds to the nearest binary64 value",
      A.bits (A.Decimal 1 (-1)) = "4591870180066957722")
  ]
}
let note_clauses : list (clause N.submission N.restored) = [
  {requirement=Ears.r_5_4_1;enabled=(fun _ -> true);holds=N.prose_law;
    violate=(fun _ o -> {o with prose=o.prose ^ " "})};
  {requirement=Ears.r_5_4_7;enabled=(fun _ -> true);holds=N.cost_law;
    violate=(fun _ o -> {o with costs="0"::o.costs})};
  {requirement=Ears.r_5_4_8;enabled=(fun _ -> true);holds=N.time_law;
    violate=(fun _ o -> {o with time=if o.time = None then Some "0" else None})}]
let complete_notes (x:N.submission) (v:N.restored)
  : Lemma (requires (clauses_hold note_clauses x v)) (ensures (N.keeps x v)) =
  assert_norm (clauses_hold note_clauses x v ==
    ((not true || N.prose_law x v) && ((not true || N.cost_law x v) &&
      ((not true || N.time_law x v) && true))))
let consistent_notes (x:N.submission)
  : Lemma (ensures (clauses_hold note_clauses x (N.reopen x))) =
  let v = N.reopen x in
  assert_norm (clauses_hold note_clauses x v ==
    ((not true || N.prose_law x v) && ((not true || N.cost_law x v) &&
      ((not true || N.time_law x v) && true))))
let operations = [GroupDraft.operation;distinguish editor editor_laws complete_editor consistent_editor;distinguish notes note_clauses complete_notes consistent_notes]
