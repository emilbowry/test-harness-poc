module Configuration.Test

open Conformance
open Configuration.Law
module S = FStar.String
module L = FStar.List.Tot
module C = FStar.Char

(* Deterministic ASCII URL resolution derived strictly from the encoded address
   string. No unencoded resolution facts travel outside the stimulus. *)
let is_alpha (c:S.char) : Tot bool =
  let k = C.int_of_char c in (65 <= k && k <= 90) || (97 <= k && k <= 122)

let is_scheme_char (c:S.char) : Tot bool =
  let k = C.int_of_char c in
  is_alpha c || (48 <= k && k <= 57) || c = '+' || c = '-' || c = '.'

let lower_char (c:S.char) : Tot S.char =
  let k = C.int_of_char c in
  if 65 <= k && k <= 90 then C.char_of_int (k + 32) else c

let rec split_scheme_rest (acc xs:list S.char)
  : Tot (option (list S.char * list S.char)) (decreases xs) =
  match xs with
  | ':' :: rest -> Some (L.rev acc, rest)
  | c :: rest -> if is_scheme_char c then split_scheme_rest (lower_char c :: acc) rest else None
  | [] -> None

let split_scheme (xs:list S.char) : Tot (option (list S.char * list S.char)) =
  match xs with
  | c :: rest -> if is_alpha c then split_scheme_rest [lower_char c] rest else None
  | [] -> None

let is_invalid_char (c:S.char) : Tot bool =
  let k = C.int_of_char c in
  k <= 32 || c = '[' || c = ']'

let rec take_authority (xs:list S.char) : Tot (list S.char) (decreases xs) =
  match xs with
  | [] -> []
  | c :: rest -> if c = '/' || c = '?' || c = '#' then [] else c :: take_authority rest

let rec strip_userinfo (xs:list S.char) : Tot (list S.char) (decreases xs) =
  match xs with
  | [] -> []
  | '@' :: rest -> strip_userinfo rest
  | c :: rest -> if L.mem '@' rest then strip_userinfo rest else c :: rest

let rec take_host (xs:list S.char) : Tot (list S.char) (decreases xs) =
  match xs with
  | [] -> []
  | ':' :: _ -> []
  | c :: rest -> c :: take_host rest

let resolve_url (address:string) : Tot resolution =
  let cs = S.list_of_string address in
  if L.existsb is_invalid_char cs then Unresolved
  else match split_scheme cs with
       | None -> Resolved None None address
       | Some (scheme_cs, rest) ->
         let scheme = Some (S.string_of_list scheme_cs) in
         match rest with
         | '/' :: '/' :: after ->
           let host_cs = take_host (strip_userinfo (take_authority after)) in
           Resolved scheme (Some (S.string_of_list host_cs)) address
         | _ -> Resolved scheme None address

let good_pool = "eu-west-2_mobile"
let client = "worker"
let base = "https://example.invalid"
let samples : list (string * string * string * string) = [
  ("root", good_pool, client, base);
  ("port-and-query", good_pool, client, "https://other.invalid:8443/v1?mode=offline");
  ("present-empty-host", good_pool, client, "https://:123/example");
  ("one-trailing-slash", good_pool, client, base ^ "/");
  ("path-and-slashes", good_pool, client, base ^ "/v1//inspections///");
  ("first-underscore", "a_b_c", client, base);
  ("suffix-starts-with-underscore", "r__", client, base);
  ("one-character-parts", "a_b", "c", base);
  ("verbatim-client", good_pool, " worker ", base);
  ("pool-empty", "", client, base);
  ("client-empty", good_pool, "", base);
  ("address-empty", good_pool, client, "");
  ("all-empty", "", "", "");
  ("pool-before-address", "", client, "");
  ("client-before-pool-format", "broken", "", base);
  ("client-before-address", good_pool, "", "");
  ("address-before-pool-format", "broken", client, "");
  ("pool-before-scheme", "bad_", client, "http://example.invalid");
  ("pool-before-resolution", "bad_", client, "https://[");
  ("missing-separator", "euwest2", client, base);
  ("leading-separator", "_a_b", client, base);
  ("empty-region", "_mobile", client, base);
  ("empty-suffix", "eu-west-2_", client, base);
  ("separator-only", "_", client, base);
  ("unreadable", good_pool, client, "https://[///");
  ("relative", good_pool, client, "example.invalid/path/");
  ("http", good_pool, client, "http://example.invalid/api///");
  ("uppercase", good_pool, client, "HTTPS://example.invalid");
  ("missing-host", good_pool, client, "https:/path");
  ("scheme-only-after-trimming", good_pool, client, "https:///")
]

let failure (name value:string) : json =
  JObj [("error", JStr name); ("value", JStr value)]

let encode (result:outcome) : json =
  match result with
  | Rejected (Empty key) ->
    let name = match key with
               | Pool -> "COGNITO_USER_POOL_ID"
               | Client -> "COGNITO_APP_CLIENT_ID"
               | Address -> "API_BASE_URL" in
    failure "keyEmpty" name
  | Rejected (Unstructured raw) -> failure "userPoolIdentifierUnstructured" raw
  | Rejected (Unreadable raw) -> failure "apiBaseURLUnreadable" raw
  | Rejected (NotHTTPS raw) -> failure "apiBaseURLNotHTTPS" raw
  | Accepted c -> JObj [
      ("pool", JStr c.pool_id); ("client", JStr c.client_id);
      ("url", JStr c.api); ("region", JStr c.region)
    ]

(* Independent examples constrain the oracle itself. *)
let controls : prop =
  witness resolve_url {pool="r_"; client="c"; url=base} ==
    Rejected (Unstructured "r_") /\
  witness resolve_url {pool="bad"; client=""; url="https://["} ==
    Rejected (Empty Client) /\
  witness resolve_url {pool="a_b_c"; client="c"; url=base ^ "/v1//api///"} ==
    Accepted {pool_id="a_b_c"; client_id="c"; region="a"; api=base ^ "/v1//api"}

let lemma_controls () : Lemma controls = assert_norm controls

let expected (i:input) = witness resolve_url i
let valid (i:input) (o:outcome) = obeys i resolve_url o
let verified (i:input) : o:outcome{valid i o} = lemma_case resolve_url i; expected i
let one (i:input) (v w:outcome) : Lemma (requires (valid i v /\ valid i w)) (ensures (v == w)) =
  unique_result resolve_url i v w

let ready (i:input) =
  i.pool <> "" && i.client <> "" && i.url <> "" && region_of i.pool <> None
let resolution_is (f:resolution -> Tot bool) (i:input) =
  ready i && f (resolve_url (trim i.url))
let accepted = resolution_is (fun r -> match r with
  | Resolved (Some "https") h _ -> host_present h | _ -> false)

let spec : specification input outcome = {
  title="configuration"; extent="ASCII pool names and deterministic URL resolution derived strictly from the encoded stimulus";
  input={shape=record_of [("pool",text.shape);("client",text.shape);("url",text.shape)] [];
    encode=(fun (i:input) -> JObj [("pool",JStr i.pool);("client",JStr i.client);("url",JStr i.url)])};
  output={shape=one_of [record_of [("error",text.shape);("value",text.shape)] [];
    record_of [("pool",text.shape);("client",text.shape);("url",text.shape);("region",text.shape)] []];encode=encode};
  valid=valid; answer=verified; unique=one;
  controls=[
    ("first separator", region_of "_a_b" = None);
    ("reject empty authority", not (host_present (Some "")));
    ("keep inner separators", trim "https://a//b///" = "https://a//b");
    ("empty pool precedes empty address", expected {pool=""; client="worker"; url=""} = Rejected (Empty Pool))];
  fixtures=L.map (fun (name,p,c,u) -> (name,{pool=p;client=c;url=u})) samples
}

let wrong_error (_:input) (_:outcome) : outcome =
  Accepted {pool_id="";client_id="";region="";api=""}
let deny (r:rule) (guard:input -> Tot bool) (error_of:input -> Tot error) : clause input outcome =
  {requirement=r;enabled=guard;holds=(fun i v -> v = Rejected (error_of i));violate=wrong_error}
let field (r:rule) (guard:input -> Tot bool) (ok:input -> configuration -> Tot bool)
    (alter:configuration -> Tot configuration) : clause input outcome =
  {requirement=r;enabled=guard;holds=(fun i v -> match v with Accepted c -> ok i c | _ -> false);
   violate=(fun _ v -> match v with Accepted c -> Accepted (alter c) | _ -> v)}
let altered_url (c:configuration) = {c with api=c.api ^ "/"}
let laws : list (clause input outcome) = [
  deny Ears.r_1_3_1 (fun i -> i.pool = "") (fun _ -> Empty Pool);
  deny Ears.r_1_3_2 (fun i -> i.pool <> "" && i.client = "") (fun _ -> Empty Client);
  deny Ears.r_1_3_3 (fun i -> i.pool <> "" && i.client <> "" && i.url = "") (fun _ -> Empty Address);
  deny Ears.r_1_3_4 (fun i -> i.pool <> "" && i.client <> "" && i.url <> "" && region_of i.pool = None)
    (fun i -> Unstructured i.pool);
  field Ears.r_1_3_5 (fun i -> accepted i && trim i.url <> i.url)
    (fun i c -> c.api = trim i.url) altered_url;
  deny Ears.r_1_3_6 (resolution_is (fun r -> r = Unresolved)) (fun i -> Unreadable i.url);
  deny Ears.r_1_3_7 (resolution_is (fun r -> match r with Resolved s _ _ -> s <> Some "https" | _ -> false))
    (fun i -> NotHTTPS i.url);
  deny Ears.r_1_3_8 (resolution_is (fun r -> match r with Resolved (Some "https") h _ -> not (host_present h) | _ -> false))
    (fun i -> NotHTTPS i.url);
  field Ears.r_1_3_9 (fun i -> accepted i && trim i.url = i.url)
    (fun i c -> c.api = i.url) altered_url;
  field Ears.r_1_3_10 accepted (fun i c -> c.pool_id = i.pool) (fun c -> {c with pool_id=""});
  field Ears.r_1_3_11 accepted (fun i c -> c.client_id = i.client) (fun c -> {c with client_id=""});
  field Ears.r_1_3_12 accepted (fun i c -> Some c.region = region_of i.pool) (fun c -> {c with region=c.region ^ "_"})]

module T = FStar.Tactics
let address_spelling (s:string) : Lemma
  (match resolve_url s with Unresolved -> True | Resolved _ _ a -> a == s) = ()

let complete (i:input) (v:outcome) : Lemma (requires (clauses_hold laws i v)) (ensures (valid i v)) =
  address_spelling (trim i.url);
  expand_tests laws i v;
  assert (each_test laws i v ==> valid i v) by
    (T.norm [iota;zeta;delta_only [`%laws;`%deny;`%field;`%each_test;`%enabled_test;`%resolution_is;`%accepted;`%ready]];
     T.smt ()); ()

let consistent (i:input) : Lemma (ensures (clauses_hold laws i (verified i))) =
  address_spelling (trim i.url);
  expand_tests laws i (verified i);
  assert (each_test laws i (verified i)) by
    (T.norm [iota;zeta;delta_only [`%laws;`%deny;`%field;`%each_test;`%enabled_test;`%resolution_is;`%accepted;`%ready]];
     T.smt ())

let operation = distinguish spec laws complete consistent
