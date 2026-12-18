module Client
open FStar.Mul
open FStar.List.Tot
open Feedback
module L = FStar.List.Tot

(* Text edits have an independently calculated UTF-16 width. No readiness,
   validity, capacity or expected state travels on the input wire. *)
type entry = | Account | Paragraph | Repeat : token -> nat -> bool -> entry
let email = "worker@example.invalid"
let paragraph = "one\ntwo"
let glyph (g:token) = match g with
  | Letter -> "x" | Astral -> "😀" | Combining -> "é" | Whitespace -> " \t\n"
let rec repeat_text (s:string) (n:nat) : Tot string (decreases n) =
  if n = 0 then "" else
  let half = repeat_text s (n / 2) in
  half ^ half ^ (if n % 2 = 0 then "" else s)
let original (e:entry) = match e with
  | Account -> email | Paragraph -> paragraph
  | Repeat g n trailing -> repeat_text (glyph g) n ^ (if trailing then " " else "")
let units (e:entry) : nat = match e with
  | Account -> 22 | Paragraph -> 7
  | Repeat g n trailing -> n * width g + (if trailing then 1 else 0)
let blank (e:entry) = match e with
  | Repeat g n _ -> g = Whitespace || n = 0
  | _ -> false
let empty = Repeat Letter 0 false
type draft = { kind:kind; name:entry; title:entry; details:entry; steps:entry; expected:entry; actual:entry }
let initial : draft = {kind=Bug;name=empty;title=empty;details=empty;steps=empty;expected=empty;actual=empty}
let edit (d:draft) (f:field) (e:entry) = match f with
  | Name -> {d with name=e} | Title -> {d with title=e} | Description -> {d with details=e}
  | Steps -> {d with steps=e} | Expected -> {d with expected=e} | Actual -> {d with actual=e}
  | Client -> d
let contents (d:draft) = L.map original [d.name;d.title;d.details;d.steps;d.expected;d.actual]
let missing_common (d:draft) = blank d.name || blank d.title || blank d.details
let missing_bug (d:draft) = d.kind = Bug && (blank d.steps || blank d.expected || blank d.actual)
let ready (d:draft) = not (missing_common d || missing_bug d)
let exceeds_short (d:draft) = units d.name > limit Name || units d.title > limit Title
let exceeds_long (d:draft) = L.existsb (fun e -> units e > limit Description) [d.details;d.steps;d.expected;d.actual]
let within_limits (d:draft) = not (exceeds_short d || exceeds_long d)
let kind_name (k:kind) = match k with Bug -> "bug" | Feature -> "feature" | General -> "general"

(* The importer sees an ordered batch of load outcomes. The harness supplies
   image conversion results, not a camera or a real image encoder. *)
type image = | LoadError | Unreadable | JpegData : octet -> nat -> image
let octets (p:image) : list nat = match p with
  | JpegData marker _ -> [255;216;255;marker]
  | _ -> []
let size (p:image) = match p with JpegData _ zeros -> 4+zeros | _ -> 0
type issue = | Clear | ReadError | LoadingError | LengthError | Retry
(* Platform-neutral semantic issue categories. Adapters map native user copy
   strictly onto these categories without baking English prose into laws. *)
let issue_code (i:issue) = match i with
  | Clear -> "none"
  | ReadError -> "select-another-image"
  | LoadingError -> "retry-selection"
  | LengthError -> "length-limit"
  | Retry -> "retry-send"
let rec import_result (batch:list image) : Tot issue =
  match batch with
  | [] -> Clear | LoadError::_ -> LoadingError | Unreadable::_ -> ReadError
  | p::tail -> if size p > 600000 then ReadError else import_result tail
let rec limits (batch:list image) : Tot (list int) =
  match batch with
  | [] | LoadError::_ | Unreadable::_ -> []
  | p::tail -> 600000::(if size p > 600000 then [] else limits tail)
let rec without (index:nat) (photos:list image) : Tot (list image) (decreases photos) =
  match photos with
  | [] -> [] | h::t -> if index = 0 then t else h::without (index-1) t

type response = | Ref : string -> response | Missing | Malformed | Numeric
type reply = { status:nat; payload:response }
type action =
  | Appear
  | Edit : f:field{f <> Client} -> entry -> action
  | Choose : kind -> action
  | Import : list image -> action
  | Remove : nat -> action
  | Send : reply -> action
  | Another
type history = list action
type posted = { submitted:draft; attached:list image }
type state = { form:draft; photos:list image; error:issue; receipt:option string;
               posts:list posted; compression:list int }
let start : state = {form=initial;photos=[];error=Clear;receipt=None;posts=[];compression=[]}
let update (s:state) (a:action) : state =
  let d = s.form in
  match a with
  | Appear -> if units d.name = 0 then {s with form={d with name=Account}} else s
  | Edit f v -> {s with form=edit d f v}
  | Choose k -> {s with form={d with kind=k}}
  | Import [] -> s
  | Import batch ->
    let error = import_result batch in
    {s with photos=(if error = Clear then s.photos @ batch else s.photos); error;
            compression=s.compression @ limits batch}
  | Remove i -> {s with photos=without i s.photos}
  | Another -> {s with receipt=None}
  | Send r ->
    if not (ready d) then s else if not (within_limits d) then {s with error=LengthError} else
    let sent = {s with posts=s.posts @ [{submitted=d;attached=s.photos}]} in
    match r.payload,r.status with
    | Ref refno,200 ->
      {sent with form={initial with name=d.name;kind=d.kind};photos=[];error=Clear;receipt=Some refno}
    | _ -> {sent with error=Retry}

(* Send is permitted even on non-ready drafts so 8.3.5's blank-field guard
   inside submit() is reachable and testable independently of button disablement. *)
let enabled (s:state) (a:action) : bool =
  if s.receipt <> None then a = Another else
  match a with
  | Appear | Choose _ | Send _ -> true
  | Edit f _ -> f = Name || f = Title || f = Description || s.form.kind = Bug
  | Import batch -> L.length s.photos < 5 && L.length s.photos + L.length batch <= 5
  | Remove n -> n < L.length s.photos
  | Another -> false
let rec legal_from (s:state) (xs:history) : Tot bool (decreases xs) =
  match xs with [] -> true | h::t -> enabled s h && legal_from (update s h) t
let legal (xs:history) = legal_from start xs
let after (xs:history) = L.fold_left update start xs

(* Every text entry meeting the client gate (including client metadata within
   its 1,000 UTF-16 unit limit) meets the shared request decoder's presence and
   untrimmed size rules. Hidden fields still travel. *)
let required_entry (k:kind) (f:field) (v:entry) =
  accepted_text k f (blank v) (units v)
let text_accepted (d:draft) (client_units:nat) =
  required_entry d.kind Name d.name && required_entry d.kind Title d.title &&
  required_entry d.kind Description d.details && required_entry d.kind Steps d.steps &&
  required_entry d.kind Expected d.expected && required_entry d.kind Actual d.actual &&
  accepted_text d.kind Client false client_units
let raw_text_units (d:draft) (client_units:nat) : nat =
  units d.name + units d.title + units d.details +
  units d.steps + units d.expected + units d.actual + client_units
let client_to_decoder (d:draft) (client_units:nat)
  : Lemma (requires (ready d /\ within_limits d /\ client_units <= limit Client))
          (ensures (text_accepted d client_units /\ raw_text_units d client_units <= 41400)) =
  assert_norm (exceeds_long d ==
    (units d.details > 10000 || (units d.steps > 10000 ||
    (units d.expected > 10000 || (units d.actual > 10000 || false)))))

(* The service consumes this concrete image model. Every successful client
   import contributes exactly one JPEG of at most 600000 bytes. Numbered
   filenames photo-1.jpg through photo-5.jpg each span eleven ASCII units. *)
let encoded_image (p:image) : photo_spec =
  let data = match p with
    | JpegData marker n -> Bytes [255;216;255;marker] n
    | _ -> Bytes [] 0 in
  {name=Ascii 11;mime=Jpeg;data}
let produced_image (p:image) = match p with JpegData _ n -> n + 4 <= 600000 | _ -> false
let import_to_service (p:image)
  : Lemma (requires (produced_image p))
          (ensures (photo_format_ok (encoded_image p) /\ matching_signature (encoded_image p) /\
                    length_of (encoded_image p) <= 600000)) =
  match p with
  | JpegData marker n -> assert_norm (length_of (encoded_image (JpegData marker n)) == 4+n)
  | _ -> ()
let rec image_bounds (ps:list image)
  : Lemma (requires (L.for_all produced_image ps))
    (ensures (let encoded = L.map encoded_image ps in
              L.length encoded == L.length ps /\ format_ok encoded /\ signatures encoded /\
              L.for_all (fun p -> length_of p <= 750000) encoded /\
              total_bytes encoded <= 600000 * L.length ps)) (decreases ps) =
  match ps with [] -> () | p::tail -> import_to_service p; image_bounds tail
let photos_to_service (ps:list image)
  : Lemma (requires (L.length ps <= 5 /\ L.for_all produced_image ps))
    (ensures (let encoded = L.map encoded_image ps in attachments_valid encoded /\ signatures encoded)) =
  image_bounds ps

(* Prefix plus full length is a lossless encoding: the only elided bytes
   are a trailing run of zeros. Unexpected nonzero bytes remain visible. *)
type photo = { leading:list nat; length:nat }
let projection (p:image) : photo =
  let leading = match p with JpegData 0 _ -> [255;216;255] | _ -> octets p in
  {leading;length=size p}
let projected (s:state) = L.map projection s.photos
let rec attachment_numbers (i:nat) (ps:list image) : Tot (list int) (decreases ps) =
  match ps with [] -> [] | _::tail -> i :: attachment_numbers (i+1) tail
let rec names (i:nat) (ps:list image) : Tot (list string) (decreases ps) =
  match ps with [] -> [] | _::tail -> ("photo-" ^ string_of_int i ^ ".jpg")::names (i+1) tail
