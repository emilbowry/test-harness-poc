module Draft
open Conformance
module L = FStar.List.Tot

type authority = | ReadOnly | Private | Decide | Verdict
type access = { rights:authority; costs:bool }
type form = { writes:bool; breakdown:bool }
let fields (a:access) (o:form) =
  o.writes = (a.rights <> ReadOnly) && o.breakdown = (a.costs && a.rights = Decide)
let options (a:access) : o:form{fields a o} =
  match a.rights with
  | ReadOnly -> {writes=false;breakdown=false}
  | Decide -> {writes=true;breakdown=a.costs}
  | _ -> {writes=true;breakdown=false}
let fixed (a:access) (v w:form) : Lemma (requires (fields a v /\ fields a w)) (ensures (v == w)) = ()
let offered : specification access form = {
  title="editorFields";extent="Breakdown and Save visibility for each supplied editor authority with the effective cost preference captured at entry";
  input={shape=record_of [("readOnly",boolean.shape);("costs",boolean.shape);("controls",array_of text.shape)] [];
    encode=(fun a -> JObj [("readOnly",JBool (a.rights = ReadOnly));("costs",JBool a.costs);
      ("controls",arr JStr (match a.rights with Decide -> ["complete"] | Verdict -> ["pass";"fail"] | _ -> []))])};
  output={shape=record_of [("writes",boolean.shape);("breakdown",boolean.shape)] [];
    encode=(fun o -> JObj [("writes",JBool o.writes);("breakdown",JBool o.breakdown)])};
  valid=fields;answer=options;unique=fixed;
  fixtures=L.concatMap (fun (k,r) -> [(k ^ "/enabled",{rights=r;costs=true});(k ^ "/off",{rights=r;costs=false})])
    [("read",ReadOnly);("private",Private);("decide",Decide);("verdict",Verdict)];
  controls=[("no breakdown with verdicts",not (options {rights=Verdict;costs=true}).breakdown);
    ("private saving is independent of costs",(options {rights=Private;costs=false}).writes)]
}

(* A synthetic publication seeds an actual writable finding through the
   wizard and observation ports. Its role ids do not determine the laws. *)
let publication = "{\"publicationId\":\"published-blue\",\"configuration\":{\"entryId\":\"class\",\"entryViewDomains\":[[]],\"constituentIndices\":[],\"views\":[{\"id\":\"regime\",\"values\":[{\"id\":\"routine\"}]}],\"kinds\":[\"class\",\"unit\",\"vehicle\",\"component\"],\"entities\":[{\"id\":\"type-class\",\"category\":\"type\",\"kind\":\"class\",\"children\":[{\"childKind\":\"unit\",\"members\":[{\"id\":\"type-unit\"}],\"ordered\":false}]},{\"id\":\"class\",\"category\":\"term\",\"kind\":\"class\",\"typeId\":\"type-class\",\"nominal_id\":\"class\",\"children\":[{\"childKind\":\"unit\",\"members\":[{\"id\":\"unit\"}],\"ordered\":false}]},{\"id\":\"type-unit\",\"category\":\"type\",\"kind\":\"unit\",\"children\":[{\"childKind\":\"vehicle\",\"members\":[{\"id\":\"type-vehicle\"}],\"ordered\":false}]},{\"id\":\"unit\",\"category\":\"term\",\"kind\":\"unit\",\"typeId\":\"type-unit\",\"nominal_id\":\"unit\",\"children\":[{\"childKind\":\"vehicle\",\"members\":[{\"id\":\"vehicle-a\"}],\"ordered\":false}]},{\"id\":\"type-vehicle\",\"category\":\"type\",\"kind\":\"vehicle\",\"children\":[{\"childKind\":\"component\",\"members\":[{\"id\":\"door\"}],\"ordered\":false}]},{\"id\":\"vehicle-a\",\"category\":\"term\",\"kind\":\"vehicle\",\"typeId\":\"type-vehicle\",\"nominal_id\":\"vehicle-a\",\"children\":[]},{\"id\":\"door\",\"category\":\"type\",\"kind\":\"component\",\"children\":[],\"nominal_id\":\"door\"}],\"semanticNames\":[[\"class\",\"Group Alpha\"],[\"unit\",\"Set A\"],[\"vehicle-a\",\"vehicle-a\"],[\"door\",\"Door\"],[\"routine\",\"Routine\"],[\"opening\",\"Opening\"],[\"service\",\"Service\"],[\"check\",\"Check\"]],\"workConfigurations\":[[\"blue\",{\"dispatchKind\":\"vehicle\",\"roles\":[\"opening\",\"service\",\"check\"],\"capabilities\":[[\"opening\",{\"commit\":true,\"propagate\":true}],[\"service\",{\"commit\":true,\"propagate\":false}],[\"check\",{\"commit\":true,\"propagate\":true}]],\"workerAccountCaps\":[[\"opening\",2],[\"service\",2],[\"check\",2]],\"photosPerWorkerPerEntity\":4}]]}}"
open Amount

type entry = {label:string; price:number}
type decision = | Keep | Dismiss | Discard
type history = {parts:list entry; hours:number; delete:option nat; note:string; erase:bool;
                resolution:decision; write_fails:bool}
let rec remove (#a:Type0) (i:nat) (xs:list a) : Tot (list a) (decreases xs) =
  match xs with [] -> [] | v::rest -> if i = 0 then rest else v::remove (i-1) rest
let kept (h:history) = match h.delete with None -> h.parts | Some i -> remove i h.parts
let billable (p:entry) = not (blank p.label)
let payable (h:history) = L.filter billable (kept h)
let permitted (h:history) = nonnegative h.hours && L.for_all (fun p -> nonnegative p.price) (kept h)
let invalid_fields (h:history) : list string =
  (if L.existsb (fun p -> not (nonnegative p.price)) (kept h) then ["cost"] else []) @
  (if not (nonnegative h.hours) then ["hours"] else [])
let attempting (h:history) = h.resolution <> Discard && permitted h
let committed (h:history) = attempting h && not h.write_fails
let prose (h:history) = if h.erase then "" else h.note

type action = | Note : string -> action | Append | Name : nat -> string -> action
            | Price : nat -> string -> action | Delete : nat -> action | Hours : string -> action
            | Close | Resolve : decision -> action | Save
let rec edits (i:nat) (xs:list entry) : Tot (list action) (decreases xs) =
  match xs with
  | [] -> []
  | e::es -> Append::Name i e.label::Price i (text_of e.price)::edits (i+1) es
let trace (h:history) =
  [Note h.note] @ edits 0 h.parts @ (match h.delete with Some i -> [Delete i] | _ -> []) @
  [Hours (text_of h.hours)] @ (if h.erase then [Note ""] else []) @ [Close;Resolve h.resolution] @
  (if h.resolution = Discard then [] else [Save])
let step (a:action) =
  let (cmd,index,value) = match a with
    | Note s -> "note",0,s | Append -> "append",0,""
    | Name i s -> "name",i,s | Price i s -> "price",i,s | Delete i -> "delete",i,""
    | Hours s -> "hours",0,s | Close -> "close",0,"" | Save -> "save",0,""
    | Resolve Keep -> "keep",0,"" | Resolve Discard -> "discard",0,"" | Resolve Dismiss -> "dismiss",0,"" in
  JObj [("command",JStr cmd);("index",JInt index);("value",JStr value)]

type evidence = {note_text:string; materials:list string; amounts:list string; time:string}
type restored_controls = {r_editable:bool; r_note:string; r_materials:list string; r_amounts:list string; r_time:string}
let restored_of (e:evidence) : restored_controls =
  {r_editable=true; r_note=e.note_text; r_materials=e.materials; r_amounts=e.amounts; r_time=e.time}
let original : evidence = {note_text="Original";materials=[];amounts=[];time=""}
let content (h:history) : evidence = {note_text=prose h;materials=L.map (fun e -> e.label) (payable h);
   amounts=L.map (fun e -> bits e.price) (payable h);time=bits h.hours}
let encode_evidence (e:evidence) = JObj [("note",JStr e.note_text);("materials",arr JStr e.materials);
                                         ("amounts",arr JStr e.amounts);("time",JStr e.time)]
let encode_restored (r:restored_controls) = JObj [
  ("editable",JBool r.r_editable);("note",JStr r.r_note);("materials",arr JStr r.r_materials);
  ("amounts",arr JStr r.r_amounts);("time",JStr r.r_time)]
let strings = array_of text.shape
let contributions = array_of (record_of [("note",text.shape);("materials",strings);
                                           ("amounts",strings);("time",text.shape)] [])
let restored_shape = record_of [("editable",boolean.shape);("note",text.shape);("materials",strings);
                                ("amounts",strings);("time",text.shape)] []
type result = {names:list string; prices:list string; hours_text:string; notes:string;
               initially_blank:list bool; confirm:bool; exits:list string;
               warns:bool; can_correct:bool; identified:list string;
               saved:list evidence; restored:restored_controls}
let visible (h:history) (o:result) =
  o.names = L.map (fun p -> p.label) (kept h) &&
  o.prices = L.map (fun p -> text_of p.price) (kept h) &&
  o.hours_text = text_of h.hours && o.notes = prose h &&
  o.initially_blank = L.map (fun _ -> true) h.parts && o.confirm
let expected_saved (h:history) = if committed h then content h else original
let expected_identified (h:history) =
  if h.resolution <> Discard && not (permitted h) then invalid_fields h else []
let allows (h:history) (o:result) =
  visible h o &&
  o.exits = (if h.resolution = Discard then ["discarded"] else if committed h then ["applied"] else []) &&
  o.warns = (h.resolution <> Discard && not (committed h)) &&
  o.can_correct = (h.resolution <> Discard && not (committed h)) &&
  o.identified = expected_identified h &&
  o.saved = [expected_saved h] &&
  o.restored = restored_of (expected_saved h)
let results (h:history) : o:result{allows h o} =
  let target = expected_saved h in
  let failing = h.resolution <> Discard && not (committed h) in
  {names=L.map (fun p -> p.label) (kept h);prices=L.map (fun p -> text_of p.price) (kept h);
   hours_text=text_of h.hours;notes=prose h;initially_blank=L.map (fun _ -> true) h.parts;confirm=true;
   exits=(match h.resolution with Discard -> ["discarded"] | _ -> if committed h then ["applied"] else []);
   warns=failing; can_correct=failing; identified=expected_identified h;
   saved=[target]; restored=restored_of target}
let only (h:history) (x y:result) : Lemma (requires (allows h x /\ allows h y)) (ensures (x == y)) = ()
let part (label:string) (price:number) = {label;price}
let base = {parts=[part "Bolt" zero;part "Tape" fraction];hours=fraction;delete=None;note=" top\nedge ";erase=false;
            resolution=Keep;write_fails=false}
let bad_numbers = [Decimal (-1) 0;Nan;Infinity;Decimal 1 400;MinusInfinity;Decimal (-23) (-1)]
let cases = [("materials",base);("remove-first",{base with delete=Some 0});
    ("remove-last",{base with delete=Some 1});("clear-notes",{base with erase=true});
    ("discard",{base with resolution=Discard});("dismiss",{base with resolution=Dismiss});
    ("offline-failure",{base with write_fails=true});("only-hours",{base with parts=[];hours=Decimal 137 (-2)});
    ("whole-hours",{base with hours=Decimal 12 0});
    ("cent",{base with parts=[part "Cable" (Decimal 1 (-2))]})] @
    L.map (fun (k,s) -> (k,{base with parts=part s fraction::base.parts}))
      [("empty","");("space","  ");("single-space"," ");("tab","\t");("newline","\n");
       ("unicode","  　");("mixed"," \t\r\n ")] @
    L.concatMap (fun n -> [("cost/" ^ text_of n,{base with parts=part "Cap" n::base.parts});
      ("hours/" ^ text_of n,{base with hours=n})]) bad_numbers

let edit : specification history result = {
  title="editBreakdown";extent="A writable item, draft edits, explicit discard resolution, field-specific validation warnings, persisted evidence and reopened editable controls";
  input={shape=record_of [("publication",text.shape);("vehicle",text.shape);("node",text.shape);("priorNote",text.shape);
      ("writeFails",boolean.shape);("steps",array_of (record_of [("command",text.shape);("index",integer.shape);("value",text.shape)] []))] [];
    encode=(fun h -> JObj [("publication",JStr publication);("vehicle",JStr "vehicle-a");
      ("node",JStr "00000000-0000-4000-8000-000000000011");
      ("priorNote",JStr original.note_text);("writeFails",JBool h.write_fails);("steps",arr step (trace h))])};
  output={shape=record_of [("names",strings);("prices",strings);("hours",text.shape);("notes",text.shape);
    ("blank",array_of boolean.shape);("confirm",boolean.shape);("exits",strings);
    ("warns",boolean.shape);("canCorrect",boolean.shape);("identified",strings);
    ("saved",contributions);("restored",restored_shape)] [];
    encode=(fun o -> JObj [("names",arr JStr o.names);("prices",arr JStr o.prices);("hours",JStr o.hours_text);
      ("notes",JStr o.notes);("blank",arr JBool o.initially_blank);("confirm",JBool o.confirm);
      ("exits",arr JStr o.exits);("warns",JBool o.warns);("canCorrect",JBool o.can_correct);
      ("identified",arr JStr o.identified);("saved",arr encode_evidence o.saved);
      ("restored",encode_restored o.restored)])};
  valid=allows;answer=results;unique=only;fixtures=cases;
  controls=[("removal leaves the other amount",(results {base with delete=Some 0}).prices = ["225e-2"]);
    ("reject overflow and accept finite decimals",nonnegative (Decimal 17 307) && not (nonnegative (Decimal 18 307)) &&
       nonnegative (Decimal 1 (-200)) && not (nonnegative (Decimal (-1) (-10))));
    ("non-ASCII whitespace and text",blank "   \r\n" && not (blank " a "));
    ("invalid hours identifies entry and remains editable",(let bad = {base with hours=Decimal (-1) 0} in
      (results bad).warns && (results bad).can_correct && (results bad).identified = ["hours"] &&
      (results bad).saved = [original] && (results bad).hours_text = "-1"));
    ("invalid cost identifies entry and remains editable",(let bad = {base with parts=part "Cap" Nan::base.parts} in
      (results bad).warns && (results bad).can_correct && (results bad).identified = ["cost"] &&
      (results bad).saved = [original]))]
}

module T = FStar.Tactics
let field_laws : list (clause access form) = [
  {requirement=Ears.r_5_4_3;enabled=(fun _ -> true);
   holds=(fun a o -> o.breakdown = (a.costs && a.rights = Decide) && (a.rights = ReadOnly || o.writes));
   violate=(fun _ o -> {o with breakdown=not o.breakdown})};
  {requirement=Ears.r_5_9_1;enabled=(fun a -> a.rights = ReadOnly);holds=(fun _ o -> not o.writes);
   violate=(fun _ o -> {o with writes=true})}]
let field_complete (x:access) (o:form) : Lemma (requires (clauses_hold field_laws x o)) (ensures (fields x o)) =
  expand_tests field_laws x o;
  assert (each_test field_laws x o ==> fields x o) by
    (T.norm [iota;zeta;delta_only [`%field_laws;`%each_test;`%enabled_test;`%fields]];T.smt ()); ()
let field_consistent (x:access) : Lemma (ensures (clauses_hold field_laws x (options x))) =
  expand_tests field_laws x (options x);
  assert (each_test field_laws x (options x)) by
    (T.norm [iota;zeta;delta_only [`%field_laws;`%each_test;`%enabled_test;`%options]];T.smt ()); ()
let offering = distinguish offered field_laws field_complete field_consistent

let rec zip_pairs (ms as_:list string) : Tot (list (string * string)) (decreases ms) =
  match ms, as_ with
  | m::mt, a::at -> (m,a) :: zip_pairs mt at
  | _, _ -> []
let nonblank_pairs (ms as_:list string) =
  L.filter (fun (m,_) -> not (blank m)) (zip_pairs ms as_)
let no_blank_names (ms as_:list string) =
  L.length ms = L.length as_ && L.for_all (fun m -> not (blank m)) ms
let rec zip_pairs_complete (ms as_ ms' as_':list string) : Lemma
  (requires (no_blank_names ms as_ /\ no_blank_names ms' as_' /\
             nonblank_pairs ms as_ == nonblank_pairs ms' as_'))
  (ensures (ms == ms' /\ as_ == as_')) (decreases ms) =
  match ms, as_, ms', as_' with
  | [], [], [], [] -> ()
  | _::mt, _::at, _::mt', _::at' -> zip_pairs_complete mt at mt' at'
  | _, _, _, _ -> ()
let rec filter_nonblank_map (xs:list entry) : Lemma
  (ensures (no_blank_names (L.map (fun e -> e.label) (L.filter billable xs))
                           (L.map (fun e -> bits e.price) (L.filter billable xs))))
  (decreases xs) =
  match xs with
  | [] -> ()
  | _::t -> filter_nonblank_map t

let ordered (h:history) (o:result) =
  o.names = L.map (fun p -> p.label) (kept h) && o.prices = L.map (fun p -> text_of p.price) (kept h)
let amounts_saved (h:history) (o:result) =
  o.restored.r_editable &&
  (match o.saved with
   | [e] ->
     nonblank_pairs e.materials e.amounts = nonblank_pairs (content h).materials (content h).amounts &&
     nonblank_pairs o.restored.r_materials o.restored.r_amounts = nonblank_pairs (content h).materials (content h).amounts
   | _ -> false)
let no_blanks_saved (o:result) =
  (match o.saved with [e] -> no_blank_names e.materials e.amounts | _ -> false) &&
  no_blank_names o.restored.r_materials o.restored.r_amounts
let time_saved (h:history) (o:result) =
  o.restored.r_time = (content h).time &&
  (match o.saved with [e] -> e.time = (content h).time | _ -> false)
let note_saved (h:history) (o:result) =
  o.restored.r_note = prose h &&
  (match o.saved with [e] -> e.note_text = prose h | _ -> false)
let all_saved (h:history) (o:result) :
  Lemma (requires (amounts_saved h o /\ no_blanks_saved o /\ time_saved h o /\ note_saved h o))
        (ensures (o.saved == [content h] /\ o.restored == restored_of (content h))) =
  filter_nonblank_map (kept h);
  match o.saved with
  | [e] ->
    zip_pairs_complete e.materials e.amounts (content h).materials (content h).amounts;
    zip_pairs_complete o.restored.r_materials o.restored.r_amounts (content h).materials (content h).amounts
  | _ -> ()
let unchanged (o:result) =
  o.warns && o.can_correct && o.exits = [] && o.saved = [original] && o.restored = restored_of original
let laws : list (clause history result) = [
  {requirement=Ears.r_5_4_1;enabled=(fun h -> not h.erase);holds=(fun h o -> o.notes = h.note);
   violate=(fun _ o -> {o with notes=" " ^ o.notes})};
  {requirement=Ears.r_5_4_2;enabled=(fun h -> h.erase);holds=(fun _ o -> o.notes = "");
   violate=(fun _ o -> {o with notes="stale"})};
  {requirement=Ears.r_5_4_4;enabled=(fun h -> h.parts <> []);
   holds=(fun h o -> o.initially_blank = L.map (fun _ -> true) h.parts);
   violate=(fun _ o -> {o with initially_blank=[]})};
  {requirement=Ears.r_5_4_5;enabled=(fun h -> h.delete <> None);holds=ordered;
   violate=(fun _ o -> {o with names="stale"::o.names})};
  {requirement=Ears.r_5_4_7;enabled=committed;holds=amounts_saved;
   violate=(fun _ o -> {o with restored={o.restored with
     r_materials="extra"::o.restored.r_materials; r_amounts="0"::o.restored.r_amounts}})};
  {requirement=Ears.r_5_4_8;enabled=committed;holds=time_saved;
   violate=(fun _ o -> {o with restored={o.restored with r_time="invalid"}})};
  {requirement=Ears.r_5_4_9;enabled=(fun h -> h.resolution <> Discard && not (permitted h));
   holds=(fun h o -> unchanged o && o.identified = invalid_fields h);
   violate=(fun _ o -> {o with identified=[]})};
  {requirement=Ears.r_5_4_10;enabled=(fun h -> committed h && kept h <> payable h);
   holds=(fun _ o -> no_blanks_saved o);
   violate=(fun _ o -> {o with
     saved=L.map (fun e -> {e with materials=" "::e.materials; amounts="0"::e.amounts}) o.saved;
     restored={o.restored with r_materials=" "::o.restored.r_materials; r_amounts="0"::o.restored.r_amounts}})};
  {requirement=Ears.r_5_9_3;enabled=committed;
   holds=(fun h o -> note_saved h o && (kept h <> payable h || no_blanks_saved o));
   violate=(fun h o -> {o with saved=[{(content h) with note_text="stale" ^ prose h}]})};
  {requirement=Ears.r_5_9_11;enabled=(fun h -> attempting h && h.write_fails);
   holds=(fun _ o -> unchanged o && o.identified = []);violate=(fun _ o -> {o with warns=false})};
  {requirement=Ears.r_5_9_12;enabled=committed;
   holds=(fun _ o -> not o.warns && not o.can_correct && o.identified = [] && o.exits = ["applied"]);
   violate=(fun _ o -> {o with exits=[]})};
  {requirement=Ears.r_5_10_3;enabled=(fun _ -> true);
   holds=(fun h o -> o.confirm && (h.parts <> [] || o.initially_blank = []));
   violate=(fun _ o -> {o with confirm=false})};
  {requirement=Ears.r_5_10_4;enabled=(fun h -> h.resolution <> Discard);
   holds=(fun h o -> o.hours_text = text_of h.hours && (h.delete <> None || ordered h o));
   violate=(fun _ o -> {o with hours_text=""})};
  {requirement=Ears.r_5_10_5;enabled=(fun h -> h.resolution = Discard);
   holds=(fun h o -> o.exits = ["discarded"] && not o.warns && not o.can_correct && o.identified = [] &&
     o.saved = [original] && o.restored = restored_of original &&
     o.hours_text = text_of h.hours && (h.delete <> None || ordered h o));
   violate=(fun _ o -> {o with saved=[]})}]
let complete (h:history) (o:result) : Lemma (requires (clauses_hold laws h o)) (ensures (allows h o)) =
  expand_tests laws h o;
  assert (each_test laws h o ==>
    (committed h ==> (amounts_saved h o && no_blanks_saved o && time_saved h o && note_saved h o))) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test;`%committed]]; T.smt ());
  assert (each_test laws h o ==>
    (visible h o &&
     o.exits = (if h.resolution = Discard then ["discarded"] else if committed h then ["applied"] else []) &&
     o.warns = (h.resolution <> Discard && not (committed h)) &&
     o.can_correct = (h.resolution <> Discard && not (committed h)) &&
     o.identified = expected_identified h &&
     (committed h || (o.saved = [original] && o.restored = restored_of original)))) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test;`%visible;`%ordered;
                                 `%prose;`%attempting;`%committed;`%unchanged;`%expected_identified]];
     T.smt ());
  if committed h then all_saved h o else ()
let consistent (h:history) : Lemma (ensures (clauses_hold laws h (results h))) =
  filter_nonblank_map (kept h);
  expand_tests laws h (results h);
  assert (each_test laws h (results h)) by
    (T.norm [iota;zeta;delta_only [`%laws;`%each_test;`%enabled_test;`%results;`%amounts_saved;
                                 `%no_blanks_saved;`%time_saved;`%note_saved;`%unchanged;
                                 `%ordered;`%prose;`%attempting;`%committed;`%expected_saved;
                                 `%expected_identified;`%restored_of;`%content]];T.smt ()); ()
let operation = distinguish edit laws complete consistent
