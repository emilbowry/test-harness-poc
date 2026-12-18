module Suite
open Conformance
open Report
open ExportCodec
open Examples
module L = FStar.List.Tot

let available_report (q:query) = q.selected <> None
let any (f:evidence -> Tot bool) (q:query) =
  L.existsb (fun b -> L.existsb (fun (_,e) -> f e) (placements q b)) (included q)
let grouped (q:query) = L.existsb (fun b -> quantity q b > 1) (included q)
let omitted (q:query) = acquired q && L.existsb (fun b ->
  placements q b <> [] && not (eligible q b)) q.branches
let by_device = any (fun e -> not (witnessed e))
let submitted = any witnessed
let rows (q:query) = ledger q <> []

let top_branch = {top=primary;underneath=[scratch]}
let settled_two = checked [{finding with posted=Shared 2}]
let exact_lag = checked [{finding with clock=[4;0;0]}]
let lag_at_boundary = checked [finding;{finding with clock=[4;0;0];posted=Shared 0}]
let lag_with_draft = checked [finding;private_note]
let lag_with_after = checked [finding;{repair with clock=[5;0;1]}]
let lag_child_under_top = checked [{finding with posted=Shared 2}; {finding with places=[child]}]
let valid_fields_checked : bool =
  let q = fresh [finding] in
  let r : report = {path=dispatch q; views=subtitle q; current=now q; rows=ledger q} in
  valid q (Some r) &&
  not (valid q (Some {r with path="other"})) &&
  not (valid q (Some {r with views="other"})) &&
  not (valid q (Some {r with current="other"})) &&
  not (valid q (Some {r with rows=[]}))
let held_four : list Report.photo = [[4]]
let held_four_one : list Report.photo = [[4];[1]]

let specs : specification query (option report) = {
  title="reportContent";
  extent="A retained catalogue, current publication, concrete graph, root history, placements and photos through SQLite. The report retains each original witnessed phase across a closure observation.";
  input=stimulus;output=content;
  valid=valid;answer=witness;unique=unique;
  controls=[
    ("failure differs from empty report",
      not (valid (fresh []) None) &&
      not (valid without (witness (fresh []))) &&
      not (valid without (Some {path=dispatch without;views=subtitle without;current=now without;rows=ledger without})));
    ("valid rejects altered path, views, current phase and rows", valid_fields_checked);
    ("witnessed distinguishes shared from local work",
      witnessed finding && not (witnessed private_note) && not (witnessed pending));
    ("lagging child under occupied top makes branch ineligible",
      not (eligible lag_child_under_top top_branch));
    ("zero is pending", status (Pending 0) = "Pending sync" && status Draft = "Saved");
    ("non-shared deltas contribute zero", sum_deltas [private_note] = 0 && sum_deltas [pending] = 0 && sum_deltas [finding] = 1);
    ("witnessed phases follow key order", L.map (fun r -> r.attributed) (ledger reviewed) =
      L.map Policy.stage_key standard.stages);
    ("four distinct witnessed phases", L.map (fun r -> r.attributed) (ledger stage_four) =
      L.map Policy.stage_key renamed.stages);
    ("closed preserves earlier labels", ledger closed = ledger reviewed && now closed = "Closed");
    ("pending uses the current stage", when_written (service [local_repair]) local_repair = "service");
    ("exact opening boundary attributes to new visit", when_written same_instant {finding with clock=[2;0;0]} = "service");
    ("before any root boundary attributes to stage zero", when_written (sample 1 [second 1;finding]) finding = "opening");
    ("empty branch is ineligible", not (eligible (fresh []) top_branch));
    ("no root boundaries allows witnessed branch", eligible (sample 0 [finding]) top_branch);
    ("closed lagging branch remains eligible", eligible {lagging with closed_at=Some [9;0;0]} top_branch);
    ("browsing lagging branch remains eligible", eligible browsing top_branch);
    ("local draft rescues lagging branch", eligible lag_with_draft top_branch);
    ("post-boundary witnessed rescues lagging branch", eligible lag_with_after top_branch);
    ("boundary-instant zero does not rescue lagging branch", not (eligible lag_at_boundary top_branch));
    ("exact boundary finding below role lags", not (eligible exact_lag top_branch));
    ("branch meeting role with empty child is eligible", eligible settled_two top_branch);
    ("selection changes with viewer", L.length (ledger lagging) = 2 && L.length (ledger browsing) = 3);
    ("quantity counts siblings", L.map (fun r -> r.quantity) (ledger pair) = [2;2]);
    ("placements retain locations", L.map (fun r -> r.place) (ledger repeated) = ["Grid 7";""]);
    ("first entry orders items", L.map (fun r -> r.note) (ledger sequence) = ["Second outlet";"Abrasion";"Checked twice"]);
    ("reversed creation orders newer primary before older secondary",
      L.map (fun r -> r.note) (ledger reversed_creation) =
        ["Newer primary";"Updated primary";"Earlier secondary";"Latest secondary"]);
    ("missing photo leaves no gap", pictures_in (available [[2];[3]]) photo = [[3];[2]] && pictures_in (available []) photo = []);
    ("arbitrary photo bytes follow digest order and dedup",
      pictures_in {(fresh [other_photo]) with held=held_four} other_photo = [[4]] &&
      pictures_in {(fresh [arbitrary_photo]) with held=held_four_one} arbitrary_photo = [[1];[4]]);
    ("leading meta stripped while malformed or embedded kept",
      note_text review.raw_note = "  Good\n✓" &&
      note_text plain.raw_note = "Keep [[META {\"verdict\":\"pass\"}]] as text" &&
      note_text (Some "[[META {bad}]]x") = "[[META {bad}]]x")
  ];
  fixtures=Examples.fixtures
}

module T = FStar.Tactics
open FStar.List.Tot

(* Check each report column independently after the ledger has been aligned.
   The expected row determines which observations apply. A corrupted status
   cannot change the duties for its author or its stage. *)
let missing_photo (q:query) = any (fun e -> L.length (dedup e.references) > L.length (pictures_in q e)) q
type column = | Representative | GroupSize | Saved | Unsent | LocalAuthor | LocalStage | SharedStatus | Witness | CreationStage | ItemPath | Severity | Grid | Blank | CreationTime | Note | LocalPhotos | OmitMissing
let applies (q:query) (c:column) (r:row) =
  match c with
  | Representative -> grouped q && r.quantity > 1
  | GroupSize -> true
  | Saved -> r.state = "Saved"
  | Unsent -> r.state = "Pending sync"
  | LocalAuthor -> r.state <> "Submitted"
  | LocalStage -> r.state <> "Submitted"
  | SharedStatus -> r.state <> "Saved" && r.state <> "Pending sync"
  | Witness -> r.state = "Submitted"
  | CreationStage -> r.state = "Submitted"
  | ItemPath -> true
  | Severity -> true
  | Grid -> r.place <> ""
  | Blank -> r.place = ""
  | CreationTime -> true
  | Note -> true
  | LocalPhotos -> true
  | OmitMissing -> missing_photo q
let agrees (q:query) (c:column) (r v:row) =
  match c with
  | Representative -> v.item = "" || v.item = r.item
  | GroupSize -> v.quantity = r.quantity
  | Saved -> v.state = r.state
  | Unsent -> v.state = r.state
  | LocalAuthor -> v.author = r.author
  | LocalStage -> v.attributed = r.attributed
  | SharedStatus -> v.state = r.state
  | Witness -> v.author = r.author
  | CreationStage -> v.attributed = r.attributed
  | ItemPath -> if grouped q && r.quantity > 1 && r.item <> "" then v.item <> "" else v.item = r.item
  | Severity -> v.severity = r.severity
  | Grid -> v.place = r.place
  | Blank -> v.place = r.place
  | CreationTime -> v.timestamp = r.timestamp
  | Note -> v.note = r.note
  | LocalPhotos -> if missing_photo q then L.filter (fun p -> p <> []) v.photos = r.photos else v.photos = r.photos
  | OmitMissing -> not (L.mem [] v.photos)
let rec differs (q:query) (c:column) (xs ys:list row)
  : Tot (b:bool{b ==> L.existsb (applies q c) xs}) (decreases xs) =
  match xs,ys with
  | x::xt,y::yt -> (applies q c x && not (agrees q c x y)) || differs q c xt yt
  | _ -> false
let rec without_placeholders (ps:list (list int)) : Lemma
  (requires (not (L.mem [] ps))) (ensures (L.filter (fun p -> p <> []) ps == ps)) (decreases ps) =
  match ps with [] -> () | _::t -> without_placeholders t
let rec columns_exact (q:query) (xs ys:list row) : Lemma
  (requires (L.length xs == L.length ys /\ (forall (c:column). not (differs q c xs ys))))
  (ensures (xs == ys)) (decreases xs) =
  match xs,ys with
  | [],[] -> ()
  | x::xt,y::yt ->
    let check (c:column) : Lemma
      (ensures (applies q c x ==> agrees q c x y)) =
      assert (not (differs q c (x::xt) (y::yt))) in
    check Representative;
    check GroupSize;
    check Saved;
    check Unsent;
    check LocalAuthor;
    check LocalStage;
    check SharedStatus;
    check Witness;
    check CreationStage;
    check ItemPath;
    check Severity;
    check Grid;
    check Blank;
    check CreationTime;
    check Note;
    check LocalPhotos;
    check OmitMissing;
    (if missing_photo q then without_placeholders y.photos);
    assert (x == y);
    let rest (c:column) : Lemma (not (differs q c xt yt)) =
      assert (not (differs q c xs ys)) in
    FStar.Classical.forall_intro rest;
    columns_exact q xt yt

let rec app_for_all (#a:Type0) (p:a -> Tot bool) (l1 l2:list a)
  : Lemma (requires (L.for_all p l1 /\ L.for_all p l2))
          (ensures (L.for_all p (L.append l1 l2))) (decreases l1) =
  match l1 with [] -> () | _::tl -> app_for_all p tl l2
let rec line_list_nonempty (q:query) (b:branch) (ps:list (node * evidence))
  : Lemma (ensures (L.for_all (fun (r:row) -> not (L.mem ([] <: list int) r.photos)) (L.map (line q b) ps)))
          (decreases ps) =
  match ps with
  | [] -> ()
  | (_,e)::t -> pictures_nonempty q e; line_list_nonempty q b t
let rec ledger_nonempty_aux (q:query) (bs:list branch)
  : Lemma (ensures (L.for_all (fun (r:row) -> not (L.mem ([] <: list int) r.photos))
                      (L.concatMap (fun b -> L.map (line q b) (placements q b)) bs)))
          (decreases bs) =
  match bs with
  | [] -> ()
  | b::t ->
    line_list_nonempty q b (placements q b);
    ledger_nonempty_aux q t;
    app_for_all (fun (r:row) -> not (L.mem ([] <: list int) r.photos))
      (L.map (line q b) (placements q b))
      (L.concatMap (fun b -> L.map (line q b) (placements q b)) t)
let rec differs_refl (q:query) (c:column) (xs:list row)
  : Lemma (requires (L.for_all (fun (r:row) -> not (L.mem ([] <: list int) r.photos)) xs))
          (ensures (not (differs q c xs xs))) (decreases xs) =
  match xs with
  | [] -> ()
  | r::t -> without_placeholders r.photos; differs_refl q c t

(* A row added from a different scope, an extra copy of a quantity group
   and an excluded representative are distinct selection errors. Check
   placement order before attributing individual columns to a contribution. *)
let branch_rows (q:query) (b:branch) = L.map (line q b) (placements q b)
let clocks (xs:list row) = L.map (fun r -> r.timestamp) xs
let groups_reversed (q:query) = L.concatMap (branch_rows q) (L.rev (included q))
let entries_reversed (q:query) = L.concatMap (fun b -> L.rev (branch_rows q b)) (included q)
(* Timestamp equality preserves ties. Compare multiplicities, then check
   whether each item's time multiset still occupies its original interval.
   Moving a row between groups differs from permuting rows within one. *)
let same_times (xs ys:list row) =
  let a,b = clocks xs,clocks ys in
  L.length a = L.length b && L.for_all (fun stamp ->
    L.length (L.filter (fun x -> x = stamp) a) = L.length (L.filter (fun x -> x = stamp) b)) a
let rec split_group (expected actual:list row) : Tot (list row * list row) (decreases expected) =
  match expected,actual with
  | _::rest,r::rs -> let group,tail = split_group rest rs in (r::group,tail)
  | _ -> [],actual
let rec group_intervals (q:query) (bs:list branch) (observed:list row) : Tot bool (decreases bs) =
  match bs with
  | [] -> observed = []
  | b::rest ->
    let expected = branch_rows q b in
    let group,tail = split_group expected observed in
    same_times expected group && group_intervals q rest tail
let outside (q:query) = L.filter (held_at (next_id q.acquired.path)) q.contributions
let excluded (q:query) = L.concatMap (branch_rows q) (L.filter (fun b -> not (eligible q b)) q.branches)
type selection = | Outside | Filtered | Duplicated | Ineligible | ItemOrder | Placements | EntryOrder
let active (q:query) (issue:selection) = acquired q && (match issue with
  | Outside -> outside q <> []
  | Filtered -> q.grid <> [] && ledger q <> []
  | Duplicated -> grouped q
  | Ineligible -> excluded q <> []
  | ItemOrder -> clocks (groups_reversed q) <> clocks (ledger q)
  | Placements -> true
  | EntryOrder -> clocks (entries_reversed q) <> clocks (ledger q))
let alignment (q:query) (ys:list row) : d:option selection{acquired q ==> (match d with None -> L.length (ledger q) == L.length ys | Some k -> active q k)} =
  let xs = ledger q in
  if L.length ys > L.length xs then
    if active q Outside && L.existsb (fun y -> L.existsb (fun e ->
      y.timestamp = instant e.clock && y.author = credit e && y.note = note_text e.raw_note) (outside q)) ys then Some Outside
    else if active q Ineligible && L.existsb (fun y -> L.mem y (excluded q)) ys then Some Ineligible
    else if active q Duplicated && L.existsb (fun y -> y.quantity > 1 && L.mem y xs) ys then Some Duplicated
    else Some Placements
  else if L.length ys < L.length xs then
    if active q Filtered then Some Filtered else Some Placements
  else if clocks ys = clocks xs || not (same_times xs ys) then None
  else if active q ItemOrder && not (group_intervals q (included q) ys) then Some ItemOrder
  else if active q EntryOrder then Some EntryOrder
  else None
let change (f:report -> Tot report) (v:option report) = match v with None -> None | Some r -> Some (f r)
let every (p:report -> Tot bool) (v:option report) = match v with None -> true | Some r -> p r
let structure (rule_id:rule) (k:selection) (bad:query -> list row -> Tot (list row)) : clause query (option report) =
  {requirement=rule_id;enabled=(fun q -> active q k);
   holds=(fun q -> every (fun r -> alignment q r.rows <> Some k));
   violate=(fun q -> change (fun r -> {r with rows=bad q r.rows}))}
let field (rule_id:rule) (c:column) (bad:row -> Tot row) : clause query (option report) =
  {requirement=rule_id;enabled=(fun q -> L.existsb (applies q c) (ledger q));
   holds=(fun q -> every (fun r -> alignment q r.rows <> None || not (differs q c (ledger q) r.rows)));
   violate=(fun q -> change (fun r -> {r with rows=L.map (fun x -> if applies q c x then bad x else x) r.rows}))}

let report_laws : list (clause query (option report)) = [
  {requirement=Ears.r_10_3_1;enabled=acquired;holds=(fun _ v -> v <> None);violate=(fun _ _ -> None)};
  {requirement=Ears.r_10_3_2;enabled=preview;holds=(fun _ v -> match v with None -> false | Some r -> r.rows=[]);
   violate=(fun _ -> change (fun r -> {r with rows=ledger reviewed}))};
  {requirement=Ears.r_10_3_3;enabled=(fun q -> q.selected=None);holds=(fun _ v -> v=None);
   violate=(fun _ _ -> witness (fresh []))};
  structure Ears.r_10_3_4 Outside (fun q xs -> xs @ L.map (fun e -> line q {top=primary;underneath=[]} (primary,e)) (outside q));
  structure Ears.r_10_3_5 Filtered (fun q _ ->
    L.concatMap (branch_rows q) (L.filter (fun b -> L.mem (list_row q b) (visible q)) (included q)));
  structure Ears.r_10_4_1 Duplicated (fun _ xs -> xs @ L.filter (fun r -> r.quantity > 1) xs);
  structure Ears.r_10_4_3 Ineligible (fun q xs -> xs @ excluded q);
  structure Ears.r_10_4_4 ItemOrder (fun q _ -> groups_reversed q);
  structure Ears.r_10_4_5 Placements (fun q xs -> match xs with
    | [] -> ledger reviewed
    | h::t -> if active q Filtered then h::xs else t);
  structure Ears.r_10_4_6 EntryOrder (fun q _ -> entries_reversed q);
  {requirement=Ears.r_10_5_1;enabled=available_report;holds=(fun q -> every (fun r -> r.path = dispatch q));
   violate=(fun _ -> change (fun r -> {r with path=""}))};
  {requirement=Ears.r_10_5_2;enabled=available_report;holds=(fun q -> every (fun r -> r.views = subtitle q));
   violate=(fun _ -> change (fun r -> {r with views=""}))};
  {requirement=Ears.r_10_5_3;enabled=available_report;holds=(fun q -> every (fun r -> r.current = now q));
   violate=(fun _ -> change (fun r -> {r with current=""}))};
  field Ears.r_10_4_2 Representative (fun r -> {r with item="Outlet · Paint Scratch"});
  field Ears.r_10_4_7 GroupSize (fun r -> {r with quantity=r.quantity+1});
  field Ears.r_10_5_4 Saved (fun r -> {r with state="Pending sync"});
  field Ears.r_10_5_5 Unsent (fun r -> {r with state="Saved"});
  field Ears.r_10_5_6 LocalAuthor (fun r -> {r with author=""});
  field Ears.r_10_5_7 LocalStage (fun r -> {r with attributed=""});
  field Ears.r_10_5_8 SharedStatus (fun r -> {r with state="Saved"});
  field Ears.r_10_5_9 Witness (fun r -> {r with author=""});
  field Ears.r_10_5_10 CreationStage (fun r -> {r with attributed=""});
  field Ears.r_10_5_11 ItemPath (fun r -> {r with item=""});
  field Ears.r_10_5_12 Severity (fun r -> {r with severity=""});
  field Ears.r_10_5_13 Grid (fun r -> {r with place=""});
  field Ears.r_10_5_14 Blank (fun r -> {r with place="Grid 1"});
  field Ears.r_10_5_15 CreationTime (fun r -> {r with timestamp=""});
  field Ears.r_10_5_16 Note (fun r -> {r with note=r.note ^ "!"});
  field Ears.r_10_5_17 LocalPhotos (fun r -> {r with photos=[[11]]});
  field Ears.r_10_5_18 OmitMissing (fun r -> {r with photos=[]::r.photos})
]
let all_fields (q:query) (ys:list row) =
  (not (L.existsb (applies q Representative) (ledger q)) || not (differs q Representative (ledger q) ys)) &&
  (not (L.existsb (applies q GroupSize) (ledger q)) || not (differs q GroupSize (ledger q) ys)) &&
  (not (L.existsb (applies q Saved) (ledger q)) || not (differs q Saved (ledger q) ys)) &&
  (not (L.existsb (applies q Unsent) (ledger q)) || not (differs q Unsent (ledger q) ys)) &&
  (not (L.existsb (applies q LocalAuthor) (ledger q)) || not (differs q LocalAuthor (ledger q) ys)) &&
  (not (L.existsb (applies q LocalStage) (ledger q)) || not (differs q LocalStage (ledger q) ys)) &&
  (not (L.existsb (applies q SharedStatus) (ledger q)) || not (differs q SharedStatus (ledger q) ys)) &&
  (not (L.existsb (applies q Witness) (ledger q)) || not (differs q Witness (ledger q) ys)) &&
  (not (L.existsb (applies q CreationStage) (ledger q)) || not (differs q CreationStage (ledger q) ys)) &&
  (not (L.existsb (applies q ItemPath) (ledger q)) || not (differs q ItemPath (ledger q) ys)) &&
  (not (L.existsb (applies q Severity) (ledger q)) || not (differs q Severity (ledger q) ys)) &&
  (not (L.existsb (applies q Grid) (ledger q)) || not (differs q Grid (ledger q) ys)) &&
  (not (L.existsb (applies q Blank) (ledger q)) || not (differs q Blank (ledger q) ys)) &&
  (not (L.existsb (applies q CreationTime) (ledger q)) || not (differs q CreationTime (ledger q) ys)) &&
  (not (L.existsb (applies q Note) (ledger q)) || not (differs q Note (ledger q) ys)) &&
  (not (L.existsb (applies q LocalPhotos) (ledger q)) || not (differs q LocalPhotos (ledger q) ys)) &&
  (not (L.existsb (applies q OmitMissing) (ledger q)) || not (differs q OmitMissing (ledger q) ys))
let check_fields (q:query) (ys:list row) : Lemma
  (requires (all_fields q ys /\ L.length (ledger q) == L.length ys))
  (ensures (ledger q == ys)) =
  let all (c:column) : Lemma (not (differs q c (ledger q) ys)) =
    match c with
    | Representative -> ()
    | GroupSize -> ()
    | Saved -> ()
    | Unsent -> ()
    | LocalAuthor -> ()
    | LocalStage -> ()
    | SharedStatus -> ()
    | Witness -> ()
    | CreationStage -> ()
    | ItemPath -> ()
    | Severity -> ()
    | Grid -> ()
    | Blank -> ()
    | CreationTime -> ()
    | Note -> ()
    | LocalPhotos -> ()
    | OmitMissing -> () in
  FStar.Classical.forall_intro all;
  columns_exact q (ledger q) ys

let report_complete (q:query) (v:option report)
  : Lemma (requires clauses_hold report_laws q v) (ensures valid q v) =
  expand_tests report_laws q v;
  assert (each_test report_laws q v ==> every (fun r -> alignment q r.rows <> None || all_fields q r.rows) v) by
    (T.norm [iota;zeta;delta_only [`%report_laws;`%each_test;`%enabled_test;`%field;`%every;`%all_fields]]; T.smt ());
  assert (each_test report_laws q v ==> every (fun r ->
    not (acquired q) || alignment q r.rows = None) v) by
    (T.norm [iota;zeta;delta_only [`%report_laws;`%each_test;`%enabled_test;`%structure;`%every]]; T.smt ());
  assert (each_test report_laws q v ==> (match v with
    | None -> q.selected == None
    | Some r -> q.selected <> None /\ r.path == dispatch q /\ r.views == subtitle q /\
       r.current == now q /\ (acquired q \/ r.rows == []))) by
    (T.norm [iota;zeta;delta_only [`%report_laws;`%each_test;`%enabled_test;`%every]]; T.smt ());
  match v with
  | None -> ()
  | Some r -> if acquired q then check_fields q r.rows
              else assert (included q == [])

let report_consistent (q:query)
  : Lemma (ensures clauses_hold report_laws q (witness q)) =
  expand_tests report_laws q (witness q);
  ledger_nonempty_aux q (included q);
  let no_diff (c:column) : Lemma (not (differs q c (ledger q) (ledger q))) =
    differs_refl q c (ledger q) in
  FStar.Classical.forall_intro no_diff;
  assert (alignment q (ledger q) == None);
  assert (not (acquired q) ==> included q == []);
  assert (each_test report_laws q (witness q)) by
    (T.norm [iota;zeta;delta_only [`%report_laws;`%each_test;`%enabled_test;`%field;`%structure;`%every]]; T.smt ())

type comparison = {all:list listed; shown:list listed; payload:option report}
let combined (q:query) (c:comparison) =
  c.all = unfiltered q && c.shown = visible q && valid q c.payload
let both (q:query) : c:comparison{combined q c} =
  {all=unfiltered q;shown=visible q;payload=witness q}
let only (q:query) (x y:comparison)
  : Lemma (requires combined q x /\ combined q y) (ensures x == y) =
  unique q x.payload y.payload
let listing = vector ({shape=record_of [("title",text.shape);("quantity",integer.shape);("grid",integer.shape);("index",nullable integer.shape)] [];
  encode=(fun (v:listed) -> JObj [("title",JStr v.label);("quantity",JInt v.count);("grid",JInt v.cell);
    ("index",(match v.index with None -> JNull | Some i -> JInt i))])})
let observation : codec comparison = {
  shape=record_of [("all",listing.shape);("shown",listing.shape);("content",content.shape)] [];
  encode=(fun c -> JObj [("all",listing.encode c.all);("shown",listing.encode c.shown);("content",content.encode c.payload)])
}
let list_spec : specification query comparison = {
  title="listAndReport";extent="Unfiltered list, grid selection, report and lagging items viewed under two roles on the same persisted store.";
  input=stimulus;output=observation;valid=combined;answer=both;unique=only;
  controls=[
    ("grid one excludes the earlier outlet", L.map (fun r -> r.cell) (visible sequence) = [1] &&
      L.map (fun r -> r.cell) (unfiltered sequence) = [1;7]);
    ("reversed creation assigns ascending indices",
      L.map (fun r -> r.index) (unfiltered reversed_creation) = [Some 2;Some 1]);
    ("one quantity representative", unfiltered pair = [{label="Outlet";count=2;cell=7;index=Some 1}]);
    ("losing an item cannot pass", not (combined browsing {(both browsing) with all=[]}))
  ];fixtures=Examples.pairs
}
let list_laws : list (clause query comparison) = [
  {requirement=Ears.r_10_3_5;enabled=(fun _ -> true);
   holds=(fun q c -> c.shown = visible q && valid q c.payload);
   violate=(fun _ c -> if c.shown <> c.all then {c with shown=c.all} else {c with payload=None})};
  {requirement=Ears.r_10_4_2;enabled=grouped;
   holds=(fun q c -> c.all = unfiltered q);
   violate=(fun _ c -> {c with all=[]})};
  {requirement=Ears.r_10_4_3;enabled=(fun q -> not (grouped q));
   holds=(fun q c -> c.all = unfiltered q);
   violate=(fun _ c -> {c with all=[]})}
]
let list_complete (q:query) (c:comparison)
  : Lemma (requires clauses_hold list_laws q c) (ensures combined q c) =
  expand_tests list_laws q c;
  assert (each_test list_laws q c ==> combined q c) by
    (T.norm [iota;zeta;delta_only [`%list_laws;`%each_test;`%enabled_test]]; T.smt ())
let list_consistent (q:query)
  : Lemma (ensures clauses_hold list_laws q (both q)) =
  expand_tests list_laws q (both q);
  assert (each_test list_laws q (both q)) by
    (T.norm [iota;zeta;delta_only [`%list_laws;`%each_test;`%enabled_test]]; T.smt ())

type restart = {
  editing:option (string * list (list int)); snapshot:option report;
  retained:list (string * bool); due:list (string * int * string)
}
type edit_request = {setup:query;complete:bool;replacement:string;images:list (list int)}
let visit_history (c:edit_request) = {c.setup with contributions=
  (if c.complete then pending else {private_note with places=[child]})::c.setup.contributions}
let unchanged (c:edit_request) (r:restart) =
  valid (visit_history c) r.snapshot &&
  r.retained = [(private_words, not c.complete)] &&
  (if c.complete then r.editing = None && r.due = [(private_words,1,instant private_note.clock)]
   else r.editing = Some (c.replacement,c.images) && r.due = [])
let after (c:edit_request) : r:restart{unchanged c r} =
  {editing=(if c.complete then None else Some (c.replacement,c.images));
   snapshot=witness (visit_history c);
   retained=[(private_words,not c.complete)];
   due=(if c.complete then [(private_words,1,instant private_note.clock)] else [])}
let exclusive (c:edit_request) (a b:restart)
  : Lemma (requires unchanged c a /\ unchanged c b) (ensures a == b) =
  unique (visit_history c) a.snapshot b.snapshot
let edit_input : codec edit_request = {
  shape=record_of [("setup",stimulus.shape);("node",text.shape);("note",text.shape);
    ("replacement",text.shape);("photos",photos.shape);("at",text.shape);("next",text.shape);("complete",boolean.shape)] [];
  encode=(fun c -> JObj [("setup",stimulus.encode c.setup);("node",JStr child);
    ("note",JStr private_words);("replacement",JStr c.replacement);("photos",photos.encode c.images);
    ("at",JStr (instant private_note.clock));("next",JStr (instant [1;0;5]));("complete",JBool c.complete)])
}
let reopened : codec restart = {
  shape=record_of [
    ("editing",nullable (record_of [("note",text.shape);("photos",photos.shape)] []));
    ("content",content.shape);
    ("retained",array_of (record_of [("note",text.shape);("editable",boolean.shape)] []));
    ("due",array_of (record_of [("note",text.shape);("delta",integer.shape);("at",text.shape)] []))] [];
  encode=(fun r -> JObj [
    ("editing",(match r.editing with
      | None -> JNull
      | Some (n,p) -> JObj [("note",JStr n);("photos",photos.encode p)]));
    ("content",content.encode r.snapshot);
    ("retained",arr (fun (n,e) -> JObj [("note",JStr n);("editable",JBool e)]) r.retained);
    ("due",arr (fun (n,d,t) -> JObj [("note",JStr n);("delta",JInt d);("at",JStr t)]) r.due)])
}
let edit (q:query) (complete:bool) =
  {setup=q;complete;replacement="Unsaved replacement";images=[[4]]}
let resume : specification edit_request restart = {
  title="resumeExport";extent="Save, present an unsaved replacement or Complete, export, exit and reopen. Observe retained editor work and the next unsent delivery plan.";
  input=edit_input;output=reopened;valid=unchanged;answer=after;unique=exclusive;
  controls=[
    ("completed note still due", (let c=edit (fresh []) true in not (unchanged c {(after c) with due=[]})));
    ("private evidence survives", (let c=edit (fresh []) false in not (unchanged c {(after c) with retained=[]})))
  ];
  fixtures=L.concatMap (fun (key,q) -> [(key ^ "/editor-open",edit q false);(key ^ "/completed-offline",edit q true)])
    (with_pins [("save",fresh [])])
}
let resume_laws : list (clause edit_request restart) = [
  {requirement=Ears.r_10_3_6;enabled=(fun _ -> true);
   holds=(fun c r -> r.editing = (if c.complete then None else Some (c.replacement,c.images)) &&
                     valid (visit_history c) r.snapshot);
   violate=(fun c r -> {r with editing=(if c.complete then Some (c.replacement,c.images) else None)})};
  {requirement=Ears.r_10_3_9;enabled=(fun _ -> true);
   holds=(fun c r -> r.retained = [(private_words, not c.complete)] &&
                     r.due = (if c.complete then [(private_words,1,instant private_note.clock)] else []));
   violate=(fun _ r -> {r with retained=[]})}
]
let resume_complete (q:edit_request) (r:restart)
  : Lemma (requires clauses_hold resume_laws q r) (ensures unchanged q r) =
  expand_tests resume_laws q r;
  assert (each_test resume_laws q r ==> unchanged q r) by
    (T.norm [iota;zeta;delta_only [`%resume_laws;`%each_test;`%enabled_test]]; T.smt ())
let resume_consistent (q:edit_request)
  : Lemma (ensures clauses_hold resume_laws q (after q)) =
  expand_tests resume_laws q (after q);
  assert (each_test resume_laws q (after q)) by
    (T.norm [iota;zeta;delta_only [`%resume_laws;`%each_test;`%enabled_test]]; T.smt ())
let operations = [
  distinguish specs report_laws report_complete report_consistent;
  distinguish list_spec list_laws list_complete list_consistent;
  distinguish resume resume_laws resume_complete resume_consistent
]
