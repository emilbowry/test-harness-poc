module Configuration.Law

module S = FStar.String
module L = FStar.List.Tot
module P = FStar.List.Tot.Properties

type input = { pool:string; client:string; url:string }
type key = | Pool | Client | Address
type error =
  | Empty : key -> error
  | Unstructured : string -> error
  | Unreadable : string -> error
  | NotHTTPS : string -> error
type configuration = { pool_id:string; client_id:string; region:string; api:string }
type outcome = | Rejected : error -> outcome | Accepted : configuration -> outcome

(* Platform fact, supplied only after trimming. The resolver can fail, return
   an absent scheme or host, or represent the address differently. *)
type resolution =
  | Unresolved
  | Resolved : scheme:option string -> host:option string -> absolute:string -> resolution
type resolver = string -> Tot resolution
type system = resolver -> input -> Tot outcome

let rec split_first (xs:list S.char) : Tot (option (list S.char * list S.char)) (decreases xs) =
  match xs with
  | [] -> None
  | c::tail ->
    if c = '_' then Some ([], tail)
    else match split_first tail with
         | None -> None
         | Some (before, after) -> Some (c::before, after)

let region_of (pool:string) : Tot (option string) =
  match split_first (S.list_of_string pool) with
  | Some ((c::cs), (_::_)) -> Some (S.string_of_list (c::cs))
  | _ -> None

let rec drop_slashes (xs:list S.char) : Tot (list S.char) (decreases xs) =
  match xs with
  | '/'::rest -> drop_slashes rest
  | _ -> xs

let trim (address:string) : Tot string =
  S.string_of_list (L.rev (drop_slashes (L.rev (S.list_of_string address))))

(* The resolver supplies the canonical lower-case scheme separately from
   the address retained for the caller. Empty authority is never a host. *)
let host_present (host:option string) = host <> None && host <> Some ""

let validate (resolve:resolver) (i:input) : Tot outcome =
  if i.pool = "" then Rejected (Empty Pool)
  else if i.client = "" then Rejected (Empty Client)
  else if i.url = "" then Rejected (Empty Address)
  else match region_of i.pool with
       | None -> Rejected (Unstructured i.pool)
       | Some r ->
         match resolve (trim i.url) with
         | Unresolved -> Rejected (Unreadable i.url)
         | Resolved (Some "https") (Some "") _ -> Rejected (NotHTTPS i.url)
         | Resolved (Some "https") (Some _) address ->
           Accepted { pool_id=i.pool; client_id=i.client; region=r; api=address }
         | Resolved _ _ _ -> Rejected (NotHTTPS i.url)

(* Split once. The right-hand side can itself start or end with underscores. *)
let rec lemma_split_first (before after:list S.char)
  : Lemma (requires (not (L.mem '_' before)))
          (ensures (split_first (L.append before ('_'::after)) == Some (before, after)))
          (decreases before) =
  match before with
  | [] -> ()
  | _::rest -> lemma_split_first rest after

let lemma_missing_suffix (before:list S.char)
  : Lemma (requires (not (L.mem '_' before)))
          (ensures (region_of (S.string_of_list (L.append before ['_'])) == None)) =
  S.list_of_string_of_list (L.append before ['_']);
  lemma_split_first before []

let lemma_has_region (c:S.char) (cs:list S.char) (d:S.char) (ds:list S.char)
  : Lemma (requires (not (L.mem '_' (c::cs))))
          (ensures (region_of (S.string_of_list (L.append (c::cs) ('_'::d::ds))) ==
                    Some (S.string_of_list (c::cs)))) =
  S.list_of_string_of_list (L.append (c::cs) ('_'::d::ds));
  lemma_split_first (c::cs) (d::ds)

let rec lemma_drop_idempotent (xs:list S.char)
  : Lemma (ensures (drop_slashes (drop_slashes xs) == drop_slashes xs))
          (decreases xs) =
  match xs with
  | '/'::rest -> lemma_drop_idempotent rest
  | _ -> ()

let lemma_trim_idempotent (s:string) : Lemma (trim (trim s) == trim s) =
  let xs = L.rev (S.list_of_string s) in
  S.list_of_string_of_list (L.rev (drop_slashes xs));
  P.rev_involutive (drop_slashes xs);
  lemma_drop_idempotent xs

(* The independent observable obligations are conditional implications.
   In particular, malformed pools cannot hide an empty client or address. *)
let obeys (i:input) (resolve:resolver) (result:outcome) : bool =
  let filled = i.pool <> "" && i.client <> "" && i.url <> "" in
  (i.pool <> "" || result = Rejected (Empty Pool)) &&
  (i.pool = "" || i.client <> "" || result = Rejected (Empty Client)) &&
  (i.pool = "" || i.client = "" || i.url <> "" || result = Rejected (Empty Address)) &&
  (not filled ||
    (match region_of i.pool with
    | None -> result = Rejected (Unstructured i.pool)
    | Some r ->
      match resolve (trim i.url) with
      | Unresolved -> result = Rejected (Unreadable i.url)
      | Resolved scheme host actual ->
        let secure = scheme = Some "https" && host_present host in
        (secure || result = Rejected (NotHTTPS i.url)) &&
        (not secure || result = Accepted { pool_id=i.pool; client_id=i.client; region=r; api=actual })))

let conforms (sys:system) : prop =
  forall (resolve:resolver) (i:input). obeys i resolve (sys resolve i)

let witness : system = validate

let lemma_case (resolve:resolver) (i:input) : Lemma (obeys i resolve (witness resolve i)) =
  match region_of i.pool with
  | None -> ()
  | Some _ ->
    match resolve (trim i.url) with
    | Unresolved -> ()
    | Resolved _ _ _ -> ()

let lemma_conforms () : Lemma (conforms witness) =
  FStar.Classical.forall_intro_2 #resolver #(fun _ -> input)
    #(fun resolve i -> obeys i resolve (witness resolve i)) lemma_case

(* Fixing the parser facts makes the observable result unique. *)
let unique_result (resolve:resolver) (i:input) (v w:outcome)
  : Lemma (requires (obeys i resolve v /\ obeys i resolve w)) (ensures (v == w)) =
  match region_of i.pool with
  | None -> ()
  | Some _ ->
    match resolve (trim i.url) with
    | Unresolved -> ()
    | Resolved _ _ _ -> ()

let unique (sys:system) (resolve:resolver) (i:input)
  : Lemma (requires conforms sys)
          (ensures sys resolve i == witness resolve i) =
  lemma_case resolve i;
  unique_result resolve i (sys resolve i) (witness resolve i)

let rec lemma_no_separator (xs:list S.char)
  : Lemma (requires (not (L.mem '_' xs)))
          (ensures (split_first xs == None))
          (decreases xs) =
  match xs with [] -> () | _::rest -> lemma_no_separator rest

(* Strip only a run at the end. A slash before the final non-slash survives. *)
let rec lemma_slash_run (slashes:list S.char) (c:S.char) (xs:list S.char)
  : Lemma (requires (L.for_all (fun a -> a = '/') slashes /\ c <> '/'))
          (ensures (drop_slashes (L.append slashes (c::xs)) == c::xs))
          (decreases slashes) =
  match slashes with [] -> () | _::rest -> lemma_slash_run rest c xs
