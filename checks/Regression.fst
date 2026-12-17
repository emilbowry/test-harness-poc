module Regression
open FStarC.Effect
open FStar.List.Tot
open Text
open Host
open Runtime
open Ears
open Tagged
module L = FStar.List.Tot
module M = FStarC.List
module U = FStarC.Util
module R = TaggedReader
module X = XmlReader

let change s before after =
  let a,b = split before s in a ^ after ^ b

let rejects name (f:unit -> ML unit) =
  let rejected = try (f (); false) with | _ -> true in
  demand rejected ("Unexpectedly accepted " ^ name)

let rec insert (item:node) (xs:list node) : Tot (list (list node)) (decreases xs) =
  match xs with
  | [] -> [[item]]
  | h::t -> (item::xs)::L.map (fun rest -> h::rest) (insert item t)

let rec permutations (xs:list node) : Tot (list (list node)) =
  match xs with | [] -> [[]] | h::t -> L.concatMap (insert h) (permutations t)

let markdown () =
  let small = read R.short_path in
  let base = R.resolve false small in
  let trial = R.resolve true (read R.trial_path) in
  let all = parse_document small in
  let children path = L.filter (fun n -> n.ancestors=path) all in
  let rec render sib parents index nodes : ML string =
    let one (pair:nat & node) =
      let pos,n = pair in
      let id = n.key in
      let idx = index ^ show pos ^ "." in
      let attrs = L.rev (L.map (fun (p:nat & string) -> let i,k = p in "variable_" ^ show i ^ "=" ^ quoted k) (enumerate 1 n.refs)) in
      let path = parents @ [id] in
      let sub = if id="decide" then sib else children path in
      "<requirement " ^ join " " attrs ^ " id=" ^ quoted id ^ ">\n\n- **" ^ idx ^ "** " ^ n.sentence ^
      "\n\n" ^ render sib path idx sub ^ "</requirement>\n" in
    join "" (M.map one (enumerate 1 nodes)) in
  let roots = permutations (children []) in
  let groups = permutations (children ["decide"]) in
  demand (L.length roots * L.length groups=240) "Unexpected number of permutations";
  M.iter (fun perm -> M.iter (fun sib ->
    let doc = "<requirements>\n\n" ^ render sib [] "" perm ^ "</requirements>\n" in
    demand (R.resolve false doc=base) "Sibling order changed resolution") groups) roots;
  let quoted_doc = "> <requirements>\n\n~~~md\n" ^ small ^ "\n~~~\n\n`<requirement id=\"x\">`\n\n" in
  demand (R.resolve false (quoted_doc ^ small)=base && R.resolve false (replace "**" "" small)=base)
    "Markdown decoration changed parsing";
  demand (L.length base=8 && L.length Vocabulary.shared + L.length Vocabulary.small=15 &&
    L.length trial=35 && L.length (Vocabulary.names true)=63) "Unexpected vocabulary";
  let site rows id = (first (L.filter (fun r -> r.site.uid=id) rows)).site in
  demand ((site base "classify").links=["gate","clean"] &&
          (site base "decide").links=["edit","draft-text"] &&
          find "argument" (site base "clean").arguments="decide" &&
          find "argument" (site base "standalone").arguments="standalone" &&
          find "interval" (site base "repeat").arguments="pending" &&
          find "submitted" (site trial "payload").arguments="dispatch" &&
          (site trial "payload").links=["send-clean","clean"] &&
          mem ("submit-rule","pending") (site trial "enable-submit").links &&
          not (L.existsb (fun s -> s.site.uid="payload") base)) "Unexpected scope or dependency";
  let bad doc = rejects "invalid Markdown" (fun () -> let _ = R.resolve false doc in ()) in
  bad (small ^ small);
  M.iter (fun (a,b) -> bad (change small a b))
    [("id=\"recover\"","id=\"decide\"");("id=\"recover\"","id=\"edit\"");("1.1.","2.1.");("1.2.","1.1.");
     ("variable_2=\"gate\"","variable_3=\"gate\"");("variable_1=\"edit\"","variable_1=\"waiting\"");
     ("variable_3=\"retain\"","variable_3=\"typo\"");("id=\"draft-text\"","id=\"another-type\"");
     ("one to five","one to six");(">\n\n- **1.",">\n- **1.");("id=\"clean\"","id=\"other\"")];
  let a,b = split "<requirement id=\"repeat\"" small in
  let orphan = a ^ "</requirement>\n<requirement id=\"repeat\"" ^
    change b "</requirement>\n</requirement>" "</requirement>" in
  bad (replace "**5.** The" "**6.** The" (replace "**4.** Where" "**5.** Where"
      (replace "**3.** If" "**4.** If" (replace "**2.1.**" "**3.**" orphan))));
  print "Checked 240 sibling permutations, two vocabularies and 13 negative cases.";
  base,trial

let xml () =
  let original = read X.example in
  let parse s = OperatingSystem.with_file (fun f -> write f s; X.data (X.resolve f)) in
  let data = parse original in
  let start,tail = split "<requirement id=\"enable\"" original in
  let forms,raw = split "<requirement id=\"raw-format\"" tail in
  let shape,stop = split "</requirements>" raw in
  let reindex s i j = replace ("index=\"" ^ show i ^ ".") ("index=\"" ^ show j ^ ".") s in
  let forms = M.fold_left (fun s i -> reindex s i (i+1)) forms [4;3;2;1] in
  let moved = start ^ "<requirement id=\"raw-format\"" ^ reindex shape 5 1 ^
    "<requirement id=\"enable\"" ^ forms ^ "</requirements>" ^ stop in
  demand (parse moved=data) "Reordering changed references";
  let changed = parse (change original "max=\"5\"" "max=\"4\"") in
  demand (changed=replace "maximum=5" "maximum=4" data && changed<>data) "Bound failed to propagate";
  let linked = parse (change original "id=\"failed-form\" ref=\"form\"" "id=\"failed-form\" ref=\"pending-form\"") in
  demand (has (strings ["failed-form";"pending-form";"form"]) linked) "Lost reference chain";
  M.iter (fun (a,b) ->
    let bad = change original a b in
    rejects a (fun () -> let _ = parse bad in ()))
    [("id=\"pending-form\"","id=\"form\"");("ref=\"form\"","ref=\"missing\"");
     ("ref=\"form\"","ref=\"edit\"");("type=\"entry-format\"","type=\"clean-format\"");
     ("input=\"raw-format\"","input=\"entry-format\"");("ref=\"form\"","ref=\"draft-form\"");
     ("index=\"5.1.\"","index=\"1.1.\"");("index=\"2.\"","index=\"1.\"");("id=\"edit\"","")];
  print "Checked XML reordering, bound propagation, chained uses and nine invalid documents.";
  data
