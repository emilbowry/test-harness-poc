module Feedback
open FStar.Mul
module L = FStar.List.Tot
module P = FStar.List.Tot.Properties
module S = FStar.String
module C = FStar.Char

(* Change one field on an otherwise complete submission. A hidden field is
   optional in content only. Every field must be supplied as a string. *)
type kind = | Bug | Feature | General
type field = | Name | Title | Description | Steps | Expected | Actual | Client
type token = | Letter | Astral | Combining | Whitespace
type value =
  | Absent
  | NullValue
  | Number
  | Run : glyph:token -> count:nat -> space:bool -> value
type sample = { category:kind; column:field; content:value }

let mandatory (k:kind) (f:field) =
  match f with
  | Name | Title | Description -> true
  | Steps | Expected | Actual -> k = Bug
  | Client -> false

let limit (f:field) : nat =
  match f with
  | Name | Title -> 200
  | Client -> 1000
  | Description | Steps | Expected | Actual -> 10000

(* A supplementary scalar and e with a combining accent have equal UTF-16
   widths. The whitespace sample is a space followed by a tab and newline. *)
let width (g:token) : nat =
  match g with Letter -> 1 | Astral | Combining -> 2 | Whitespace -> 3

(* Shared by the client-to-service compatibility proof and this decoder. *)
let missing_text (k:kind) (f:field) (blank:bool) = mandatory k f && blank
let excessive (f:field) (units:nat) = units > limit f
let accepted_text (k:kind) (f:field) (blank:bool) (units:nat) =
  not (missing_text k f blank) && not (excessive f units)

let invalid (s:sample) =
  match s.content with
  | Run g n _ -> missing_text s.category s.column (n = 0 || g = Whitespace)
  | _ -> true
let too_long (s:sample) =
  match s.content with
  | Run g n extra -> excessive s.column (n * width g + (if extra then 1 else 0))
  | _ -> false
let retained_units (v:value) =
  match v with Run g n _ -> if g = Whitespace then 0 else n * width g | _ -> 0

(* Two independent observations. Invalid text must fail at the contract
   boundary and must never produce a message ready for delivery. *)
type observation = { decoded:bool; composed:bool; retained:int }
let conforms (s:sample) (o:observation) =
  o.decoded = (not (invalid s) && not (too_long s)) &&
  o.composed = o.decoded &&
  o.retained = (if o.decoded then retained_units s.content else -1)
let reject = {decoded=false;composed=false;retained=(-1)}
let decide (s:sample) : o:observation{conforms s o} =
  match s.content with
  | Run g n extra ->
    if ((g = Whitespace || n = 0) && mandatory s.category s.column) ||
       n * width g + (if extra then 1 else 0) > limit s.column
    then reject
    else {decoded=true;composed=true;retained=if g = Whitespace then 0 else n * width g}
  | _ -> reject
let unique_field (s:sample) (a b:observation)
  : Lemma (requires (conforms s a /\ conforms s b)) (ensures (a == b)) = ()

(* A valid report is described by its raw text (which may include outer
   whitespace) and ordered attachments. The report boundary normalises
   outer ASCII whitespace (spaces, tabs, CR, LF) consistently with
   services/feedback and compares the full decoded request and attachment bytes. *)
let is_space (c:S.char) : Tot bool =
  let k = C.int_of_char c in k = 32 || k = 9 || k = 10 || k = 13

let rec drop_spaces (xs:list S.char) : Tot (list S.char) (decreases xs) =
  match xs with
  | c::rest -> if is_space c then drop_spaces rest else c::rest
  | [] -> []

let trim_text (s:string) : Tot string =
  S.string_of_list (L.rev (drop_spaces (L.rev (drop_spaces (S.list_of_string s)))))

let rec lemma_drop_spaces_idempotent (xs:list S.char)
  : Lemma (ensures (drop_spaces (drop_spaces xs) == drop_spaces xs)) (decreases xs) =
  match xs with
  | c::rest -> if is_space c then lemma_drop_spaces_idempotent rest else ()
  | [] -> ()

type report = {
  selected:kind; reporter:string; title:string; description:string;
  steps:string; expected:string; actual:string; client:string; photos:list string
}
let normalize_report (r:report) : Tot report = {
  r with
  reporter = trim_text r.reporter;
  title = trim_text r.title;
  description = trim_text r.description;
  steps = trim_text r.steps;
  expected = trim_text r.expected;
  actual = trim_text r.actual;
  client = trim_text r.client
}
type delivery = { received:report; attachments:list string }
let preserves (r:report) (d:delivery) =
  let n = normalize_report r in
  d.received.selected = n.selected &&
  d.received.reporter = n.reporter && d.received.title = n.title &&
  d.received.description = n.description && d.received.steps = n.steps &&
  d.received.expected = n.expected && d.received.actual = n.actual &&
  d.received.client = n.client && d.received.photos = n.photos &&
  d.attachments = n.photos
let deliver (r:report) : d:delivery{preserves r d} =
  {received=normalize_report r;attachments=r.photos}
let unique_delivery (r:report) (a b:delivery)
  : Lemma (requires (preserves r a /\ preserves r b)) (ensures (a == b)) =
  assert (a.received == b.received)

(* A concrete finite byte string, optionally followed by zero padding. Every
   supported signature ends in a nonzero octet, so right-padding cannot
   complete a truncated signature. The Base64 failures bypass byte encoding. *)
type octet = n:nat{n < 256}
type mime_kind = | Jpeg | Png | Webp | Gif
type filename = | Ascii : length:nat -> filename | WithCr | WithLf
type payload = | Malformed | MissingPadding | Bytes : list octet -> nat -> payload
type photo_spec = { name:filename; mime:mime_kind; data:payload }
type attachment_case = list photo_spec
type attachment_observation = { att_decoded:bool; att_composed:bool; att_count:int }

let length_of (p:photo_spec) : nat =
  match p.data with Bytes xs n -> L.length xs + n | _ -> 0

let photo_format_ok (p:photo_spec) =
  (match p.name with Ascii n -> n <= 200 | _ -> false) &&
  p.mime <> Gif && length_of p > 0

let matching_signature (p:photo_spec) =
  match p.mime,p.data with
  | Jpeg, Bytes (255::216::255::_) _ -> true
  | Png, Bytes (137::80::78::71::13::10::26::10::_) _ -> true
  | Webp, Bytes (82::73::70::70::_::_::_::_::87::69::66::80::_) _ -> true
  | _ -> false

let rec total_bytes (ps:list photo_spec) : Tot nat =
  match ps with [] -> 0 | p::tail -> length_of p + total_bytes tail
let count_ok (ps:attachment_case) = L.length ps <= 5
let format_ok (ps:attachment_case) = L.for_all photo_format_ok ps
let budget_ok (ps:attachment_case) =
  L.for_all (fun p -> length_of p <= 750000) ps && total_bytes ps <= 3000000
let attachments_valid (ps:attachment_case) = count_ok ps && format_ok ps && budget_ok ps
let signatures (ps:attachment_case) = L.for_all matching_signature ps

let attachments_conforms (ps:attachment_case) (o:attachment_observation) =
  o.att_decoded = attachments_valid ps &&
  o.att_composed = (o.att_decoded && signatures ps) &&
  o.att_count = (if o.att_decoded then L.length ps else -1)

let decide_attachments (ps:attachment_case) : o:attachment_observation{attachments_conforms ps o} =
  if attachments_valid ps then {att_decoded=true;att_composed=signatures ps;att_count=L.length ps}
  else {att_decoded=false;att_composed=false;att_count=(-1)}

let unique_attachments (ps:attachment_case) (a b:attachment_observation)
  : Lemma (requires attachments_conforms ps a /\ attachments_conforms ps b) (ensures a == b) = ()

(* The supplied body is a complete valid text-only report, padded to the
   requested UTF-16 width. A malformed payload above the limit observes
   whether the size check took precedence over parsing. *)
type envelope = { units:nat; malformed:bool }
type body = e:envelope{e.units >= 256 /\ (e.malformed ==> e.units > 4200000)}
type result = { status:int; calls:nat; message:string }
let body_limit (request:body) = request.units <= 4200000
let accepted (r:result) = r.status = 200 && r.calls = 1 && r.message = ""
let oversized (r:result) = r.status = 400 && r.calls = 0 && r.message = "The report is too large."
let body_valid (request:body) (r:result) =
  if body_limit request then accepted r else oversized r
let respond (request:body) : r:result{body_valid request r} =
  if request.units > 4200000 then {status=400;calls=0;message="The report is too large."}
  else {status=200;calls=1;message=""}
let unique_body (request:body) (a b:result)
  : Lemma (requires body_valid request a /\ body_valid request b) (ensures a == b) = ()
