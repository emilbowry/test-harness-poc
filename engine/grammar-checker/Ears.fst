module Ears
open FStarC.Effect
open Text
open Runtime
open Host
module S = FStar.String
module M = FStarC.List
module L = FStar.List.Tot

type attributes = list (string & string)
type node = {key:string; ancestors:list string; form:string; refs:list string; sentence:string}
type frame = {id:string; attrs:attributes; position:string; previous:nat}

let rec attributes_of (acc:attributes) (source:string) : ML attributes =
  if trim source = "" then acc else
  let k,rest = split "=" (trim source) in
  let k = trim k in
  let rest = trim rest in
  let q = take 1 rest in
  demand (q="\"" || q="'") "Expected quoted attribute";
  let v,tail = split q (drop 1 rest) in
  demand (lookup k acc = None && nonempty k) ("Duplicate attribute " ^ k);
  demand (tail="" || trim (take 1 tail)="") "Expected attribute separator";
  attributes_of ((k,v)::acc) tail

let letter c = (code c>=65 && code c<=90) || (code c>=97 && code c<=122) || c='_'
let identifier s =
  match chars_of s with
  | [] -> false
  | h::t -> letter h && L.for_all (fun c -> letter c || digit c || c='-' || c='.') t

let chop n s = if S.length s > n then take (S.length s - n) s else ""
let position (parent:string) (previous:nat) (number:string) : ML nat =
  demand (starts parent number && ends "." number) ("Invalid index " ^ number);
  let n = natural (drop (S.length parent) (chop 1 number)) in
  demand (n > previous && number=parent ^ show n ^ ".") ("Invalid index " ^ number);
  n

let roles = [("When","event");("While","state");("If","condition");("Where","feature")]
let parse_line line =
  let line = if L.mem (take 2 line) ["- ";"* ";"+ "] then trim (drop 2 line) else line in
  let num,prose = split " " line in
  let bare = if starts "**" num && ends "**" num then drop 2 (chop 2 num) else num in
  let intro,_ = split " " (trim prose) in
  demand (ends "." prose && (intro="The" || Some? (lookup intro roles))) "Expected an EARS sentence";
  bare,trim prose,(if intro="The" then "Basic" else intro)

let rec fence_size (c:string) (s:string) : ML nat =
  if starts c s then 1 + fence_size c (drop 1 s) else 0

let rec scan (acc:list node) (stack:list frame) (opened:bool) (fence:string)
             (blank:bool) (i:nat) (xs:list string) : ML (list node) =
  match xs with
  | [] ->
    demand (opened && stack=[] && acc<>[]) "Expected one complete requirements tree";
    L.rev acc
  | line::rest ->
    let loc = "line " ^ show i ^ ": " in
    let t = trim line in
    let next a b c d = scan a b c d (t="") (i+1) rest in
    let indented = starts "    " line || starts "\t" line in
    if fence<>"" then
      let end_ = starts fence t && not indented && fence_size (take 1 fence) t = S.length t in
      next acc stack opened (if end_ then "" else fence)
    else if not indented && (starts "```" t || starts "~~~" t) then
      next acc stack opened (take (fence_size (take 1 t) t) t)
    else if t="" || starts ">" t || indented then next acc stack opened ""
    else if starts "<requirement" t || starts "</requirement" t then (
      demand (t=line) (loc ^ "Structural tags must be unindented");
      if t="<requirements>" then (
        demand (not opened) (loc ^ "Only one requirements tree is allowed");
        next acc [{id="";attrs=[];previous=0;position=""}] true "")
      else if t="</requirements>" then (
        demand (L.length stack=1 && acc<>[]) (loc ^ "Empty or unbalanced tree");
        next acc [] opened "")
      else if t="</requirement>" then (
        match stack with
        | h::p::ps ->
          demand (h.position<>"") (loc ^ "Missing sentence");
          next acc (p::ps) opened ""
        | _ -> failwith (loc ^ "Unexpected end tag"))
      else (
        let parent = first stack in
        demand ((parent.id="" || parent.position<>"") && starts "<requirement " t && ends ">" t)
          (loc ^ "Invalid requirement tag or missing parent sentence");
        let attrs = attributes_of [] (drop 13 (chop 1 t)) in
        let id = find "id" attrs in
        demand (identifier id && not (L.existsb (fun n -> n.key=id) acc)) (loc ^ "Invalid or duplicate ID " ^ id);
        next acc ({id;attrs;previous=0;position=""}::stack) opened ""))
    else match stack with
    | [] -> next acc stack opened ""
    | [_] -> demand (acc=[] && starts "# " line) (loc ^ "Unexpected prose"); next acc stack opened ""
    | child::parent::anc ->
      demand (child.position="") (loc ^ "Expected child or end tag");
      demand (blank && trim (first rest)="") (loc ^ "Expected blank lines around sentence");
      let pos,prose,form = parse_line line in
      let n = position parent.position parent.previous pos in
      let slots = if form="Basic" then ["variable_1";"variable_2"] else ["variable_1";"variable_2";"variable_3"] in
      let refs = M.map (fun slot -> find slot child.attrs) slots in
      demand (L.length child.attrs=1+L.length slots && L.for_all identifier refs) (loc ^ "Invalid variable slots");
      let parents = L.rev (L.filter nonempty (L.map (fun p -> p.id) (parent::anc))) in
      let item = {key=child.id;ancestors=parents;form;refs;sentence=prose} in
      next (item::acc) ({child with position=pos}::{parent with previous=n}::anc) opened ""

let parse_document source = scan [] [] false "" false 1 (lines (replace "\r\n" "\n" source))
