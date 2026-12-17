module XmlReader
open FStarC.Effect
open FStar.List.Tot
open Text
open Runtime
open Host
open Domain
module L = FStar.List.Tot
module M = FStarC.List
module S = FStar.String
module OS = OperatingSystem

let example = "requirements/submission.xml"
let schema = "engine/grammar-checker/grammar.rng"
type element = {tag:string; key:string; attrs:Ears.attributes; parents:list string; prose:string}
let attr e k = Text.trim (find k e.attrs)
let optional e k = Text.trim (or_else "" (lookup k e.attrs))

// libxml2 checks the closed schema and canonicalises XML syntax. Only the
// requirements tree supplies ancestry. IDREF edges are resolved separately.
let parse_xml file =
  demand (not (has "<!DOCTYPE" (read file))) "DOCTYPE is outside the grammar";
  let xml = OS.with_file (fun copy ->
    write copy (read file);
    run "xmllint" ["--nonet";"--noout";"--relaxng";schema;copy] 15;
    output "xmllint" ["--nonet";"--c14n";copy]) in
  let parse_tag (frames,parts) chunk =
    if starts "!" chunk || not (has ">" chunk) then frames,parts else
    let tag,body = split ">" chunk in
    if starts "/" tag then (
      if tag="/requirement" || tag="/requirements" then
        (match frames with | _::xs -> xs,parts | _ -> failwith "Unbalanced XML")
      else frames,parts)
    else
      let tag,raw = split " " tag in
      let attrs = Ears.attributes_of [] raw in
      let key = find "id" attrs in
      demand (Ears.identifier key && lookup key parts=None) ("Invalid or duplicate ID " ^ key);
      let parents = L.rev (L.map (fun (k,_,_) -> k) frames) in
      let entry = {tag;key;attrs;parents;prose=Text.trim body} in
      let frames = if tag="requirements" then [(key,"",0)] else if tag="requirement" then (
        match frames with
        | (p,index,num)::tail ->
          let pos = attr entry "index" in
          let n = Ears.position index num pos in
          (key,pos,0)::(p,index,n)::tail
        | [] -> failwith "Missing root") else frames in
      frames,(key,entry)::parts in
  let _,rev_parts = M.fold_left parse_tag ([],[]) (S.split ['<'] xml) in
  L.rev rev_parts

let resolve file =
  let parts = parse_xml file in
  let children e = L.filter (fun (_,x) -> x.parents=e.parents @ [e.key]) parts in
  let child e kind = snd (first (L.filter (fun (_,x) -> x.tag=kind) (children e))) in
  let rec chase (trail:list string) (e:element) : ML (element & list string) =
    demand (not (mem e.key trail)) ("Cyclic reference " ^ e.key);
    let ids = e.key::trail in
    let ref_ = optional e "ref" in
    if ref_="" then e,L.rev ids else
    let next = find ref_ parts in
    demand (next.tag=e.tag) ("Wrong reference type at " ^ e.key);
    chase ids next in
  let origin_of e mods objects actions : origin =
    {requirement_id=e.key;ancestors=e.parents;modifier_ids=mods;object_ids=objects;action_ids=actions} in
  let rec shape (id kind:string) : ML (list origin & nat) =
    let e = find id parts in
    demand (e.tag="requirement") (id ^ " is not a requirement");
    let obj,objs = chase [] (child e "object") in
    let op,ops = chase [] (child e "action") in
    demand (attr op "kind"=kind && optional obj "type"="" && (snd (first (children e))).tag="object")
      ("Expected unconditional " ^ kind ^ " at " ^ id);
    let chain,_ = if kind="Text" then [],0
      else shape (attr op "input") (if kind="Length" then "Trim" else "Text") in
    (origin_of e [] objs ops)::chain,(if kind="Length" then natural (attr op "max") else 0) in
  let clause (_,e) =
    if e.tag<>"requirement" then None else
    let obj,objs = chase [] (child e "object") in
    let op,ops = chase [] (child e "action") in
    let kind = attr op "kind" in
    if mem kind ["Text";"Trim";"Length"] then (let _ = shape e.key kind in None)
    else
      let lead,mods = chase [] (snd (first (children e))) in
      let guard,mods,prefix =
        if lead.tag="object" then "Basic",[],"The" else
        let form = find lead.tag ["state","While";"event","When";"feature","Where";"condition","If"] in
        form ^ " " ^ attr lead "kind",mods,form ^ " " ^ lead.prose ^ ", the" in
      let chain,bound = shape (attr obj "type") "Length" in
      let prose = prefix ^ " " ^ obj.prose ^ " shall " ^ op.prose ^ "." in
      Some (origin_of e mods objs ops,chain,bound,guard,attr obj "kind",kind,prose) in
  let rows = M.filter_map clause parts in
  demand (rows<>[]) "No behavioural requirements"; rows

let origin_literal (o:origin) =
  "{requirement_id=" ^ quoted o.requirement_id ^ ";ancestors=" ^ strings o.ancestors ^
  ";modifier_ids=" ^ strings o.modifier_ids ^ ";object_ids=" ^ strings o.object_ids ^
  ";action_ids=" ^ strings o.action_ids ^ "}"

// Constructor names come from the closed Relax NG vocabulary. Raw prose is excluded.
let data rows =
  let render (row:origin & list origin & nat & string & string & string & string) =
    let o,chain,n,g,owner,action,_ = row in
    match chain with
    | [bound;clean;raw] ->
      "{origin=" ^ origin_literal o ^ ";shape={alphabet=" ^ origin_literal raw ^
      ";normalisation=" ^ origin_literal clean ^ ";cardinality=" ^ origin_literal bound ^
      ";maximum=" ^ show n ^ "};subject_of=" ^ owner ^ ";trigger=" ^ g ^ ";observation=" ^ action ^ "}"
    | _ -> failwith "Incomplete shape chain" in
  "module Source\nopen Generate\nopen Domain\nlet clauses : list clause = [\n" ^
  join ";\n" (M.map render rows) ^ "\n]\n"
