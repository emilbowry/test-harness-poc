module Compatibility
open FStar.Mul
open FStar.List.Tot
open Feedback
open Client
module L = FStar.List.Tot

(* Base64 encoding of n bytes uses 4 * ceil(n / 3) ASCII characters without
   slash escaping. JSON structural overhead is at most 128 units for the
   report object plus 64 units per photo entry (<= 448 units for 5 photos). *)
let base64_units (n:nat) : nat = 4 * ((n + 2) / 3)
let rec base64_total (ps:list image) : Tot nat (decreases ps) =
  match ps with [] -> 0 | p::tail -> base64_units (size p) + base64_total tail
let envelope_overhead (photo_count:nat) : nat = 128 + 64 * photo_count

(* Support assumption on JSON serialization across the client-to-service
   boundary: the client metadata string fits within Feedback.limit Client
   (1,000 UTF-16 units), Base64 encoding emits standard unescaped ASCII
   characters, and JSON escaping of the 7 text fields expands raw UTF-16 units
   by at most 4x (covering all ordinary text plus 100% 2x escapes like \n,
   \", \\, up to 165,600 units). *)
let serialized_units (p:posted) (escaped_text_units:nat) : nat =
  envelope_overhead (L.length p.attached) + base64_total p.attached + escaped_text_units

let body_of (units:nat) : body =
  {units = (if units >= 256 then units else 256); malformed = false}

(* Histories generate their own submissions. An invalid selection, late
   failure, removal or retry must never break the next request's invariants,
   including the Client 1,000-unit field bound and the 4,200,000-unit request
   envelope bound under the documented JSON-escaping assumption. *)
let bounded (ps:list image) = L.length ps <= 5 && L.for_all produced_image ps
let consumable (client_units:nat) (p:posted) =
  let photos = L.map encoded_image p.attached in
  text_accepted p.submitted client_units &&
  raw_text_units p.submitted client_units <= 41400 &&
  attachments_valid photos && signatures photos &&
  base64_total p.attached <= 4000000 &&
  L.length p.attached <= 5
let invariant (client_units:nat) (s:state) =
  bounded s.photos && L.for_all (consumable client_units) s.posts

let rec imported (ps:list image) : Lemma
  (requires (import_result ps = Clear))
  (ensures (L.for_all produced_image ps)) (decreases ps) =
  match ps with [] -> () | JpegData _ _::t -> imported t | _ -> ()

let rec remove_bounded (n:nat) (ps:list image) : Lemma
  (requires (L.for_all produced_image ps))
  (ensures (L.for_all produced_image (without n ps) /\ L.length (without n ps) <= L.length ps))
  (decreases ps) =
  match ps with [] -> () | _::t -> if n = 0 then () else remove_bounded (n-1) t

let rec base64_bound (ps:list image) : Lemma
  (requires (L.for_all produced_image ps))
  (ensures (base64_total ps <= 800000 * L.length ps))
  (decreases ps) =
  match ps with
  | [] -> ()
  | p::tail ->
    assert (size p <= 600000);
    assert (base64_units (size p) <= 800000);
    base64_bound tail

let body_within_limit (p:posted) (client_units:nat) (escaped_text_units:nat) : Lemma
  (requires (consumable client_units p /\
             escaped_text_units <= 4 * raw_text_units p.submitted client_units))
  (ensures (body_limit (body_of (serialized_units p escaped_text_units)))) =
  assert (envelope_overhead (L.length p.attached) <= 448);
  assert (base64_total p.attached <= 4000000);
  assert (escaped_text_units <= 165600);
  assert (serialized_units p escaped_text_units <= 4166048)

(* Explicit boundary witness for the newly documented escaping assumption:
   without bounding control-character escaping (\uXXXX, 6x expansion), five
   600,000-byte JPEGs (4,000,000 Base64 units) plus 40,400 legal text units
   expanded 6x (242,400 units) exceed Feedback.body_limit (4,200,000). *)
let worst_case_control_escaping_exceeds_body_limit ()
  : Lemma (ensures (not (body_limit (body_of (envelope_overhead 5 + 5 * base64_units 600000 + 6 * 40400))))) =
  assert_norm (envelope_overhead 5 + 5 * base64_units 600000 + 6 * 40400 == 4242848)

let step (client_units:nat) (s:state) (a:action) : Lemma
  (requires (client_units <= limit Client /\ invariant client_units s /\ enabled s a))
  (ensures (invariant client_units (update s a))) =
  match a with
  | Import [] -> ()
  | Import batch ->
    if import_result batch = Clear then (
      imported batch;
      L.for_all_append produced_image s.photos batch;
      L.append_length s.photos batch
    ) else ()
  | Remove i -> remove_bounded i s.photos
  | Send r ->
    if ready s.form && within_limits s.form then (
      client_to_decoder s.form client_units;
      photos_to_service s.photos;
      base64_bound s.photos;
      let p = {submitted=s.form;attached=s.photos} in
      assert (consumable client_units p);
      L.for_all_append (consumable client_units) s.posts [p];
      match r.payload,r.status with Ref _,200 -> () | _ -> ()
    ) else ()
  | _ -> ()

let rec preserved (client_units:nat) (s:state) (xs:history) : Lemma
  (requires (client_units <= limit Client /\ invariant client_units s /\ legal_from s xs))
  (ensures (invariant client_units (L.fold_left update s xs))) (decreases xs) =
  match xs with [] -> () | h::t -> step client_units s h; preserved client_units (update s h) t

let emitted_reports_accepted (xs:history) (client_units:nat) : Lemma
  (requires (legal xs /\ client_units <= limit Client))
  (ensures (L.for_all (consumable client_units) (after xs).posts)) =
  preserved client_units start xs
