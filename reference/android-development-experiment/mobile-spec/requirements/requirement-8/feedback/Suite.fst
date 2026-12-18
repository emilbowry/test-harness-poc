module Suite
open FStar.List.Tot
open Conformance
open Feedback
module L = FStar.List.Tot

let kind_name (k:kind) = match k with Bug -> "bug" | Feature -> "feature" | General -> "general"
let field_name (f:field) = match f with
  | Name -> "name" | Title -> "title" | Description -> "description"
  | Steps -> "steps" | Expected -> "expected" | Actual -> "actual" | Client -> "client"
let glyph_text (g:token) = match g with
  | Letter -> "x" | Astral -> "😀" | Combining -> "é" | Whitespace -> " \t\n"

let fields = [(Bug,Name);(Feature,Title);(General,Description);(Bug,Client)] @
  L.concatMap (fun k -> [(k,Steps);(k,Expected);(k,Actual)]) [Bug;Feature;General]

let samples ((k,f):kind * field) =
  let max = limit f in
  let half = max / 2 in
  let near = if max = 0 then 0 else max - 1 in
  L.map (fun (key,v) -> (kind_name k ^ "/" ^ field_name f ^ "/" ^ key,
                         {category=k;column=f;content=v})) [
    ("absent",Absent);("null",NullValue);("number",Number);
    ("empty",Run Letter 0 false);("whitespace",Run Whitespace 1 false);
    ("one-below",Run Letter near false);("at-limit",Run Letter max false);
    ("one-above",Run Letter (max+1) false);("with-space",Run Letter near true);
    ("trailing-overflow",Run Letter max true);
    ("astral-limit",Run Astral half false);("astral-over",Run Astral (half+1) false);
    ("combining-limit",Run Combining half false);("combining-over",Run Combining (half+1) false)]
let field_trials = L.concatMap samples fields

let encode_sample (s:sample) =
  let (variant,unit_text,count,space) = match s.content with
    | Run g n extra -> ("text",glyph_text g,n,extra)
    | Absent -> ("omit","",0,false)
    | NullValue -> ("null","",0,false)
    | Number -> ("number","",0,false) in
  JObj [("kind",JStr (kind_name s.category));("field",JStr (field_name s.column));
        ("variant",JStr variant);("unit",JStr unit_text);("count",JInt count);("space",JBool space)]

let example (k:kind) (f:field) (v:value) = decide {category=k;column=f;content=v}
let gates : specification sample observation = {
  title="feedbackField";
  extent="Contract and message acceptance for one changed field in a valid report. Lengths in original UTF-16 units.";
  input={shape=record_of [("kind",text.shape);("field",text.shape);("variant",text.shape);
          ("unit",text.shape);("count",integer.shape);("space",boolean.shape)] [];
         encode=encode_sample};
  output={shape=record_of [("decoded",boolean.shape);("composed",boolean.shape);
                           ("retained",integer.shape)] [];
          encode=(fun o -> JObj [("decoded",JBool o.decoded);("composed",JBool o.composed);
                                 ("retained",JInt o.retained)])};
  valid=conforms; answer=decide; unique=unique_field;
  controls=[
    ("hidden steps must exist",not (example General Steps Absent).composed);
    ("hidden blank accepted",(example Feature Actual (Run Whitespace 1 false)).decoded);
    ("bug blank rejected",not (example Bug Expected (Run Whitespace 1 false)).decoded);
    ("name inclusive",(example Bug Name (Run Astral 100 false)).retained = 200);
    ("trailing unit counts",not (example Bug Title (Run Letter 200 true)).composed);
    ("hidden astral overflow",not (example General Steps (Run Astral 5001 false)).composed);
    ("client boundary",(example General Client (Run Letter 999 true)).retained = 999 &&
                       not (example General Client (Run Letter 1001 false)).decoded)];
  fixtures=field_trials
}

(* Opaque JPEG-signature byte strings at the mail service boundary. Their
   distinct bytes expose reordering, omission and deduplication. *)
let first = "/9j/AQ=="
let second = "/9j/Ag=="
let base = {selected=Bug;reporter=" \tTest worker\n ";title=" \tCannot load\n ";
            description=" \tOpen Work\nSelect a unit\n ";steps=" \tPress Load\n ";
            expected=" \tChecklist\n ";actual=" \tSpinner\n ";client=" \t2.0 (17); TestOS\n ";
            photos=[second;first]}
let outer_spaces = {selected=Bug;reporter=" Alice ";title=" Trim title ";
                    description="  Line one\nLine two  ";steps="  Step 1  ";
                    expected="  Done  ";actual="  Blank  ";client="  2.0 (17); SampleOS  ";
                    photos=[first]}
let general = {base with selected=General;photos=[first;second;first]}
let feature = {base with selected=Feature;steps=" \t\n ";expected=" \t\n ";actual=" \t\n ";photos=[]}

let rec images (n:nat) (items:list string) : Tot (list json) (decreases items) =
  match items with
  | [] -> []
  | x::tail -> JObj [("name",JStr ("photo-" ^ string_of_int n ^ ".jpg"));
                     ("contentType",JStr "image/jpeg");("base64",JStr x)] :: images (n+1) tail
let packet (r:report) =
  JObj [("kind",JStr (kind_name r.selected));("title",JStr r.title);("name",JStr r.reporter);
        ("description",JStr r.description);("steps",JStr r.steps);("expected",JStr r.expected);
        ("actual",JStr r.actual);("client",JStr r.client);("photos",JArr (images 1 r.photos))]
let shape = record_of [
    ("kind",text.shape);("title",text.shape);("name",text.shape);("description",text.shape);
    ("steps",text.shape);("expected",text.shape);("actual",text.shape);("client",text.shape);
    ("photos",array_of (record_of [("name",text.shape);("contentType",text.shape);
                                   ("base64",text.shape)] []))] []
let reports : specification report delivery = {
  title="feedbackReport"; extent="Complete decoded request with outer-whitespace normalisation and ordered MIME attachment bytes";
  input={shape=shape;encode=packet};
  output={shape=record_of [("received",shape);("attachments",array_of text.shape)] [];
          encode=(fun d -> JObj [("received",packet d.received);
                                 ("attachments",arr JStr d.attachments)])};
  valid=preserves;answer=deliver;unique=unique_delivery;
  controls=[
    ("outer whitespace trimmed", (deliver outer_spaces).received.reporter = "Alice" &&
      (deliver outer_spaces).received.title = "Trim title");
    ("hidden steps preserved",not (preserves general {(deliver general) with
         received={(normalize_report general) with steps=""}}));
    ("preserve attachment order",not (preserves base {(deliver base) with attachments=[first;second]}));
    ("retain repeated images",not (preserves general {(deliver general) with attachments=[first;second]}))];
  fixtures=[("bug",base);("outer-spaces",outer_spaces);("general-hidden-text",general);("feature-blank",feature);
            ("feature-hidden-text",{base with selected=Feature;photos=[first]});
            ("general-blank",{feature with selected=General;photos=[first;second;first;second;first]})]
}
let mime_str (m:mime_kind) = match m with
  | Jpeg -> "image/jpeg" | Png -> "image/png" | Webp -> "image/webp" | Gif -> "image/gif"
let encode_photo_spec (p:photo_spec) =
  let unit_text,count = match p.name with
    | Ascii n -> "a",n | WithCr -> "a\rb",1 | WithLf -> "a\nb",1 in
  let xs,padding,raw = match p.data with
    | Bytes xs n -> xs,n,JNull
    | Malformed -> [],0,JStr "!???"
    | MissingPadding -> [],0,JStr "/9g" in
  JObj [("unit",JStr unit_text);("count",JInt count);("contentType",JStr (mime_str p.mime));
        ("octets",arr (fun (n:octet) -> JInt n) xs);("padding",JInt padding);("raw",raw)]

let jpeg (padding:nat) : photo_spec = {name=Ascii 5;mime=Jpeg;data=Bytes [255;216;255] padding}
let ok_jpeg = jpeg 0
let ok_png = {ok_jpeg with mime=Png;data=Bytes [137;80;78;71;13;10;26;10] 0}
let ok_webp = {ok_jpeg with mime=Webp;data=Bytes [82;73;70;70;9;11;0;0;87;69;66;80] 0}
let max_photo = jpeg 749997
let over_photo = jpeg 749998
let six_hundred_k = jpeg 599997
let six_hundred_k_plus_one = jpeg 599998

let attachment_fixtures : list (string * attachment_case) = [
  ("empty-list", []);
  ("three-supported-types", [ok_jpeg;ok_png;ok_webp]);
  ("five-photos-accepted", [ok_jpeg;ok_png;ok_webp;ok_jpeg;ok_png]);
  ("six-photos-rejected", [ok_jpeg;ok_png;ok_webp;ok_jpeg;ok_png;ok_webp]);
  ("unsupported-mime", [{ok_jpeg with mime=Gif}]);
  ("filename-at-limit", [{ok_jpeg with name=Ascii 200}]);
  ("filename-over-limit", [{ok_jpeg with name=Ascii 201}]);
  ("filename-cr", [{ok_jpeg with name=WithCr}]);
  ("filename-lf", [{ok_jpeg with name=WithLf}]);
  ("empty-base64", [{ok_jpeg with data=Bytes [] 0}]);
  ("bad-base64", [{ok_jpeg with data=Malformed}]);
  ("missing-padding", [{ok_jpeg with data=MissingPadding}]);
  ("one-byte-jpeg", [{ok_jpeg with data=Bytes [255] 0}]);
  ("two-byte-jpeg", [{ok_jpeg with data=Bytes [255;216] 0}]);
  ("corrupt-jpeg-first", [{ok_jpeg with data=Bytes [0;216;255] 0}]);
  ("corrupt-jpeg-middle", [{ok_jpeg with data=Bytes [255;0;255] 0}]);
  ("corrupt-jpeg-last", [{ok_jpeg with data=Bytes [255;216;0] 0}]);
  ("png-truncated", [{ok_png with data=Bytes [137;80;78;71;13;10;26] 0}]);
  ("png-labelled-jpeg", [ok_jpeg;{ok_png with mime=Jpeg}]);
  ("webp-truncated", [{ok_webp with data=Bytes [82;73;70;70;0;0;0;0;87;69;66] 0}]);
  ("webp-missing-riff", [{ok_webp with data=Bytes [0;0;0;0;0;0;0;0;87;69;66;80] 0}]);
  ("single-photo-at-limit", [max_photo]);
  ("single-photo-over-limit", [over_photo]);
  ("four-photos-at-total-limit", [max_photo;max_photo;max_photo;max_photo]);
  ("five-photos-at-total-limit", [six_hundred_k;six_hundred_k;six_hundred_k;six_hundred_k;six_hundred_k]);
  ("five-photos-over-total-limit", [six_hundred_k_plus_one;six_hundred_k;six_hundred_k;six_hundred_k;six_hundred_k])
]

let attachment_spec : specification attachment_case attachment_observation = {
  title="feedbackAttachments";
  extent="Decode count, media, name, encoding and byte budgets before the independent image signature check.";
  input={shape=array_of (record_of [("unit",text.shape);("count",integer.shape);("contentType",text.shape);
                                  ("octets",array_of integer.shape);("padding",integer.shape);
                                  ("raw",one_of [JStr "null";text.shape])] []);
         encode=(fun ps -> arr encode_photo_spec ps)};
  output={shape=record_of [("decoded",boolean.shape);("composed",boolean.shape);("count",integer.shape)] [];
          encode=(fun o -> JObj [("decoded",JBool o.att_decoded);("composed",JBool o.att_composed);("count",JInt o.att_count)])};
  valid=attachments_conforms;answer=decide_attachments;unique=unique_attachments;
  controls=[
    ("six photos rejected even when tiny", not (decide_attachments [ok_jpeg;ok_jpeg;ok_jpeg;ok_jpeg;ok_jpeg;ok_jpeg]).att_decoded);
    ("filename at 200 accepted but 201 rejected",
      (decide_attachments [{ok_jpeg with name=Ascii 200}]).att_decoded &&
      not (decide_attachments [{ok_jpeg with name=Ascii 201}]).att_decoded);
    ("short JPEG survives decoding but never composition",
      (let short = decide_attachments [{ok_jpeg with data=Bytes [255;216] 0}] in
      short.att_decoded && not short.att_composed && short.att_count = 1));
    ("minimum signatures compose", (decide_attachments [ok_jpeg;ok_png;ok_webp]).att_composed);
    ("single photo boundary 750000 vs 750001",
      (decide_attachments [max_photo]).att_decoded && not (decide_attachments [over_photo]).att_decoded);
    ("total byte boundary 3000000 vs 3000001",
      (decide_attachments [six_hundred_k;six_hundred_k;six_hundred_k;six_hundred_k;six_hundred_k]).att_decoded &&
      not (decide_attachments [six_hundred_k_plus_one;six_hundred_k;six_hundred_k;six_hundred_k;six_hundred_k]).att_decoded)
  ]; fixtures=attachment_fixtures
}

let envelopes : specification body result = {
  title="feedbackBody";extent="Authenticated request with controlled email transport, including excess invalid JSON.";
  input={shape=record_of [("units",integer.shape);("malformed",boolean.shape)] [];
         encode=(fun (e:body) -> JObj [("units",JInt e.units);("malformed",JBool e.malformed)])};
  output={shape=record_of [("status",integer.shape);("calls",integer.shape);("message",text.shape)] [];
          encode=(fun r -> JObj [("status",JInt r.status);("calls",JInt r.calls);("message",JStr r.message)])};
  valid=body_valid;answer=respond;unique=unique_body;
  controls=[("one extra unit prevents submission",(respond {units=4200000;malformed=false}).calls = 1 &&
    (respond {units=4200001;malformed=false}).calls = 0)];
  fixtures=[("below",{units=4199999;malformed=false});("at",{units=4200000;malformed=false});
            ("over",{units=4200001;malformed=false});("before-parsing",{units=4200001;malformed=true})]
}

let denied (_:sample) (o:observation) = not o.decoded && not o.composed && o.retained = (-1)
let allow_field (_:sample) (_:observation) : observation = {decoded=true;composed=true;retained=0}
let field_laws : list (clause sample observation) = [
  {requirement=Ears.r_8_5_10;enabled=invalid;holds=denied;violate=allow_field};
  {requirement=Ears.r_8_5_11;enabled=(fun x -> not (invalid x) && too_long x);holds=denied;violate=allow_field};
  {requirement=Ears.r_8_5_12;enabled=(fun x -> not (invalid x || too_long x));
   holds=(fun x o -> o.decoded && o.composed && o.retained = retained_units x.content);
   violate=(fun _ o -> {o with retained=o.retained+1})}]
let report_laws : list (clause report delivery) = [
  {requirement=Ears.r_8_5_12;enabled=(fun _ -> true);holds=preserves;
   violate=(fun r o -> {o with attachments=first::r.photos})}]
let refused (_:attachment_case) (o:attachment_observation) =
  not o.att_decoded && not o.att_composed && o.att_count = (-1)
let accept_photos (ps:attachment_case) (_:attachment_observation) : attachment_observation =
  {att_decoded=true;att_composed=true;att_count=L.length ps}
let photo_laws : list (clause attachment_case attachment_observation) = [
  {requirement=Ears.r_8_5_13;enabled=(fun ps -> not (count_ok ps));holds=refused;violate=accept_photos};
  {requirement=Ears.r_8_5_14;enabled=(fun ps -> count_ok ps && not (format_ok ps));holds=refused;violate=accept_photos};
  {requirement=Ears.r_8_5_15;enabled=(fun ps -> count_ok ps && format_ok ps && not (budget_ok ps));holds=refused;violate=accept_photos};
  {requirement=Ears.r_8_5_12;enabled=attachments_valid;
   holds=(fun ps o -> o.att_decoded && o.att_count = L.length ps);violate=(fun _ o -> {o with att_count=(-1)})};
  {requirement=Ears.r_8_5_16;enabled=attachments_valid;holds=(fun ps o -> o.att_composed = signatures ps);
   violate=(fun _ o -> {o with att_composed=not o.att_composed})}]
let envelope_laws : list (clause body result) = [
  {requirement=Ears.r_8_5_17;enabled=(fun (_:body) -> true);holds=body_valid;
   violate=(fun _ o -> {o with calls=o.calls+1})}]

let complete_fields (x:sample) (v:observation)
  : Lemma (requires (clauses_hold field_laws x v)) (ensures (conforms x v)) =
  assert_norm (clauses_hold field_laws x v ==
    ((not (invalid x) || denied x v) &&
      ((not (not (invalid x) && too_long x) || denied x v) &&
       ((not (not (invalid x || too_long x)) ||
          (v.decoded && v.composed && v.retained = retained_units x.content)) && true))))

let consistent_fields (x:sample) : Lemma (ensures (clauses_hold field_laws x (decide x))) =
  let v = decide x in
  assert_norm (clauses_hold field_laws x v ==
    ((not (invalid x) || denied x v) &&
      ((not (not (invalid x) && too_long x) || denied x v) &&
       ((not (not (invalid x || too_long x)) ||
          (v.decoded && v.composed && v.retained = retained_units x.content)) && true))))

let complete_photos (x:attachment_case) (v:attachment_observation)
  : Lemma (requires (clauses_hold photo_laws x v)) (ensures (attachments_conforms x v)) =
  assert_norm (clauses_hold photo_laws x v ==
    ((not (not (count_ok x)) || refused x v) &&
     ((not (count_ok x && not (format_ok x)) || refused x v) &&
      ((not (count_ok x && format_ok x && not (budget_ok x)) || refused x v) &&
       ((not (attachments_valid x) || (v.att_decoded && v.att_count = L.length x)) &&
        ((not (attachments_valid x) || v.att_composed = signatures x) && true))))))

let consistent_photos (x:attachment_case) : Lemma (ensures (clauses_hold photo_laws x (decide_attachments x))) =
  let v = decide_attachments x in
  assert_norm (clauses_hold photo_laws x v ==
    ((not (not (count_ok x)) || refused x v) &&
     ((not (count_ok x && not (format_ok x)) || refused x v) &&
      ((not (count_ok x && format_ok x && not (budget_ok x)) || refused x v) &&
       ((not (attachments_valid x) || (v.att_decoded && v.att_count = L.length x)) &&
        ((not (attachments_valid x) || v.att_composed = signatures x) && true))))))

let operations = [
  distinguish gates field_laws complete_fields consistent_fields;
  distinguish reports report_laws (fun x v -> expand_tests report_laws x v) (fun x -> expand_tests report_laws x (deliver x));
  distinguish attachment_spec photo_laws complete_photos consistent_photos;
  distinguish envelopes envelope_laws (fun x v -> expand_tests envelope_laws x v) (fun x -> expand_tests envelope_laws x (respond x))]
