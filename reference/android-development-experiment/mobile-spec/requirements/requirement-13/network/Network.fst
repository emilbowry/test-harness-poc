module Network
open FStar.List.Tot
module L = FStar.List.Tot
module S = FStar.String
open FStar.Mul

(* Service boundaries for identity, scheduling, publication, settlement
   pins, archive history and observation-control retries. *)

(* ---- Generic helpers ---- *)

let rec insert_by (#a:Type) (cmp:a -> a -> Tot int) (x:a) (xs:list a) : list a =
  match xs with
  | [] -> [x]
  | h::tl -> if cmp x h <= 0 then x :: h :: tl else h :: insert_by cmp x tl

let rec sort_by (#a:Type) (cmp:a -> a -> Tot int) (xs:list a) : list a =
  match xs with
  | [] -> []
  | h::tl -> insert_by cmp h (sort_by cmp tl)

let sort_strings (xs:list string) : list string = sort_by S.compare xs

(* ---- 13.1.1-5: Gateway identity claims, MFA, calendar date validation & CORS ---- *)

type time_claim =
  | EpochSec : s:int -> time_claim
  | UtcDate : dow:string -> mon:string -> day:nat -> hr:nat -> min:nat -> sec:nat -> yr:nat -> time_claim

type amr_value =
  | AmrList : list string -> amr_value
  | AmrCsv : string -> amr_value
  | AmrJson : list string -> amr_value

type gateway_request = {
  tenant_iss:string; tenant_aud:string;
  dev_iss:string; dev_aud:string;
  iss:string; sub:string; aud:string; token_use:string;
  iat:time_claim; exp:time_claim; now_sec:int;
  auth_time:option int; acr:option string; amr:option amr_value;
  handler_forbids:bool;
  request_origin:option string;
  allowed_origins:list string
}

type gateway_outcome = {
  principal:option (string & string);status_code:int;
  cache_policy:option string;cors_origin:option string;vary:option string
}

let month_index (m:string) : option nat =
  match m with
  | "Jan" -> Some 1 | "Feb" -> Some 2 | "Mar" -> Some 3 | "Apr" -> Some 4
  | "May" -> Some 5 | "Jun" -> Some 6 | "Jul" -> Some 7 | "Aug" -> Some 8
  | "Sep" -> Some 9 | "Oct" -> Some 10 | "Nov" -> Some 11 | "Dec" -> Some 12
  | _ -> None

let is_leap (y:nat) : bool = (y % 4 = 0 && y % 100 <> 0) || y % 400 = 0

let days_in_month (y:nat) (m:nat) : nat =
  match m with
  | 1 | 3 | 5 | 7 | 8 | 10 | 12 -> 31
  | 4 | 6 | 9 | 11 -> 30
  | 2 -> if is_leap y then 29 else 28
  | _ -> 0

(* Civil days since 1970-01-01 (Howard Hinnant algorithm) and weekday (0=Sun..6=Sat). *)
let days_from_civil (y:nat{y >= 1970}) (m:nat{m >= 1 && m <= 12}) (d:nat{d >= 1 && d <= 31}) : int =
  let y' : int = if m <= 2 then y - 1 else y in
  let era : int = y' / 400 in
  let yoe : int = y' - era * 400 in
  let mp : int = if m > 2 then m - 3 else m + 9 in
  let doy : int = (153 * mp + 2) / 5 + d - 1 in
  let doe : int = yoe * 365 + yoe / 4 - yoe / 100 + doy in
  era * 146097 + doe - 719468

let dow_name (d:int) : string =
  match d with
  | 0 -> "Sun" | 1 -> "Mon" | 2 -> "Tue" | 3 -> "Wed"
  | 4 -> "Thu" | 5 -> "Fri" | _ -> "Sat"

let parse_time_claim (t:time_claim) : option int =
  match t with
  | EpochSec s -> if s >= 0 then Some s else None
  | UtcDate dow mon day hr min sec yr ->
    (match month_index mon with
     | None -> None
     | Some m ->
       if yr < 1970 || yr > 9999 || day < 1 || day > days_in_month yr m || hr >= 24 || min >= 60 || sec >= 60
       then None
       else
         let days = days_from_civil yr m day in
         if days < 0 then None else
         let w = (days + 4) % 7 in
         if dow_name w <> dow then None
         else Some (days * 86400 + hr * 3600 + min * 60 + sec))

let bad_csv_char (c:S.char) : bool =
  c = ' ' || c = '\t' || c = '\n' || c = '\r' || c = '[' || c = ']' || c = '{' || c = '}' || c = '"' || c = '\'' || c = '\\'

let rec split_comma (cs:list S.char) (cur:list S.char) : list (list S.char) =
  match cs with
  | [] -> [L.rev cur]
  | ','::tl -> L.rev cur :: split_comma tl []
  | c::tl -> split_comma tl (c::cur)

let parse_amr (v:option amr_value) : option (list string) =
  match v with
  | None -> None
  | Some (AmrList xs) | Some (AmrJson xs) -> Some xs
  | Some (AmrCsv raw) ->
    let parts = split_comma (S.list_of_string raw) [] in
    if L.existsb (fun p -> p = [] || L.existsb bad_csv_char p) parts then None
    else Some (L.map S.string_of_list parts)

let claims_valid (q:gateway_request) : bool =
  if q.iss = "" || q.sub = "" || q.aud = "" || q.token_use <> "id" then false else
  let is_tenant = q.iss = q.tenant_iss && q.aud = q.tenant_aud in
  let is_dev = q.iss = q.dev_iss && q.aud = q.dev_aud in
  if not (is_tenant || is_dev) then false else
  match parse_time_claim q.iat, parse_time_claim q.exp with
  | Some iat_s, Some exp_s ->
    if exp_s <= q.now_sec || iat_s > q.now_sec then false
    else if is_tenant then true
    else
      (match q.auth_time, q.acr, parse_amr q.amr with
       | Some at_s, Some acr_s, Some ms ->
         at_s >= 0 && at_s <= iat_s &&
         acr_s = "urn:cognito:loa:4" &&
         L.mem "pwd" ms && L.mem "otp" ms && L.mem "mfa" ms
       | _, _, _ -> false)
  | _, _ -> false

let malformed_date (q:gateway_request) =
  let invalid (t:time_claim) = match t with EpochSec _ -> false | _ -> None? (parse_time_claim t) in
  invalid q.iat || invalid q.exp
let origin (q:gateway_request) = match q.request_origin with
  | Some o -> if o <> "" && L.mem o q.allowed_origins then Some o else None
  | None -> None
let error_status (q:gateway_request) = not (claims_valid q) || q.handler_forbids
let identity_result (q:gateway_request) (o:gateway_outcome) =
  o.principal = (if claims_valid q then Some (q.iss,q.sub) else None) &&
  o.status_code = (if not (claims_valid q) then 401 else if q.handler_forbids then 403 else 200)
let disclose (q:gateway_request) (o:gateway_outcome) =
  o.cache_policy = (if error_status q then Some "no-store" else None) &&
  o.cors_origin = origin q && o.vary = (if Some? (origin q) then Some "Origin" else None)
let authenticate (q:gateway_request) (o:gateway_outcome) =
  identity_result q o && (error_status q || disclose q o)
let gateway_valid (q:gateway_request) (o:gateway_outcome) =
  identity_result q o && disclose q o
let gateway_witness (q:gateway_request) : o:gateway_outcome{gateway_valid q o} =
  let ok = claims_valid q in
  {principal=(if ok then Some (q.iss,q.sub) else None);
   status_code=(if not ok then 401 else if q.handler_forbids then 403 else 200);
   cache_policy=(if not ok || q.handler_forbids then Some "no-store" else None);
   cors_origin=origin q;vary=(if Some? (origin q) then Some "Origin" else None)}
let gateway_unique (q:gateway_request) (a b:gateway_outcome)
  : Lemma (requires gateway_valid q a /\ gateway_valid q b) (ensures a == b) = ()

(* ---- 13.1.6: Opaque pagination cursor & bounded page limit ---- *)

(* A raw wire envelope is built without the product encoder. Separating
   malformed base64 from an envelope with the wrong fields avoids treating
   every external cursor as invalid. The unpadded 4096-character limit
   corresponds to 3072 serialized UTF-8 bytes. *)
type raw_cursor =
  | Envelope : version:nat -> kind:string -> value:option string -> raw_cursor
  | MissingBytes
  | InvalidBase64
  | InvalidJson
type cursor_query =
  | CursorNull
  | CursorRoundTrip : enc_kind:string -> dec_kind:string -> payload:string -> cursor_query
  | CursorRaw : dec_kind:string -> wire:raw_cursor -> cursor_query
type pagination_query = {cursor:cursor_query;limit_tenths:int;max_limit:int}
type pagination_outcome = {
  cursor_ok:bool; decoded_value:option string;limit_ok:bool;accepted_limit:option int
}
let json_width (s:string) =
  L.fold_left (fun n c ->
    let u = FStar.Char.int_of_char c in
    n + (if c = '"' || c = '\\' || L.mem u [8;9;10;12;13] then 2
         else if u < 32 then 6 else if u < 128 then 1 else if u < 2048 then 2
         else if u < 65536 then 3 else 4)) 0 (S.list_of_string s)
let envelope_ok (ek dk v:string) =
  ek = dk && S.length "{\"v\":1,\"kind\":\"\",\"value\":\"\"}" + json_width ek + json_width v <= 3072
let cursor_result (c:cursor_query) : bool & option string = match c with
  | CursorNull -> (true,None)
  | CursorRoundTrip ek dk v | CursorRaw dk (Envelope 1 ek (Some v)) ->
    if envelope_ok ek dk v then (true,Some v) else (false,None)
  | CursorRaw _ _ -> (false,None)
let acceptable_limit (q:pagination_query) =
  q.limit_tenths >= 10 && q.limit_tenths % 10 = 0 && q.limit_tenths <= 10 * q.max_limit
let pagination_valid (q:pagination_query) (o:pagination_outcome) =
  (o.cursor_ok,o.decoded_value) = cursor_result q.cursor &&
  o.limit_ok = acceptable_limit q &&
  o.accepted_limit = (if o.limit_ok then Some (q.limit_tenths/10) else None)
let pagination_witness (q:pagination_query) : o:pagination_outcome{pagination_valid q o} =
  let (ok, value) = cursor_result q.cursor in
  let permitted = acceptable_limit q in
  {cursor_ok=ok;decoded_value=value;limit_ok=permitted;accepted_limit=(if permitted then Some (q.limit_tenths/10) else None)}
let pagination_unique (q:pagination_query) (a b:pagination_outcome)
  : Lemma (requires pagination_valid q a /\ pagination_valid q b) (ensures a == b) = ()

(* ---- 13.2.1-6: Emission scheduling, possession evidence, witness gaps, rates & phases ---- *)

type sched_event =
  | EvInclude : key:string -> period:pos -> maximum:pos -> mult:pos -> now:nat -> sched_event
  | EvEmit : key:string -> now:nat -> sched_event
  | EvReset : key:string -> now:nat -> sched_event
  | EvRemove : key:string -> sched_event
  | EvRetain : keys:list string -> sched_event

type scope_state = {
  s_key:string; s_due:nat; s_attempt:nat;
  s_period:pos; s_max:pos; s_mult:pos; s_emitted_at:option nat
}

let rec pow_nat (b:nat) (e:nat) : Tot nat (decreases e) =
  if e = 0 then 1 else b * pow_nat b (e - 1)

let rec find_scope (k:string) (xs:list scope_state) : option scope_state =
  match xs with [] -> None | h::tl -> if h.s_key = k then Some h else find_scope k tl

let rec upsert_scope (s:scope_state) (xs:list scope_state) : list scope_state =
  match xs with
  | [] -> [s]
  | h::tl -> if h.s_key = s.s_key then s :: tl else h :: upsert_scope s tl

let step_sched (st:list scope_state) (ev:sched_event) : list scope_state =
  match ev with
  | EvInclude k per mx mu now ->
    (match find_scope k st with
     | None -> upsert_scope {s_key=k; s_due=now; s_attempt=0; s_period=per; s_max=mx; s_mult=mu; s_emitted_at=None} st
     | Some prev ->
       let due' = match prev.s_emitted_at with
         | Some em -> if prev.s_period <> per then em + per else prev.s_due
         | None -> prev.s_due in
       upsert_scope {prev with s_period=per; s_max=mx; s_mult=mu; s_due=due'} st)
  | EvEmit k now ->
    (match find_scope k st with
     | None -> st
     | Some prev ->
       let raw = prev.s_period * pow_nat prev.s_mult prev.s_attempt in
       let step_d = if raw > prev.s_max then prev.s_max else raw in
       upsert_scope {prev with s_emitted_at=Some now; s_attempt=prev.s_attempt + 1; s_due=now + step_d} st)
  | EvReset k now ->
    (match find_scope k st with
     | None -> st
     | Some prev -> upsert_scope {prev with s_due=now; s_attempt=0; s_emitted_at=None} st)
  | EvRemove k -> L.filter (fun s -> s.s_key <> k) st
  | EvRetain ks -> L.filter (fun s -> L.mem s.s_key ks) st

let rec run_sched (st:list scope_state) (evs:list sched_event) : Tot (list scope_state) (decreases evs) =
  match evs with [] -> st | e::tl -> run_sched (step_sched st e) tl

let rec min_due (xs:list scope_state{Cons? xs}) : nat =
  match xs with
  | [x] -> x.s_due
  | x::tl -> let m = min_due tl in if x.s_due < m then x.s_due else m

let sched_delay (st:list scope_state) (now:nat) : option int =
  match st with
  | [] -> None
  | _::_ -> let m = min_due st in Some (if m > now then m - now else 0)

type phase_cap = { pc_commit:bool; pc_propagate:bool }
type phase_edge = { next_phase:int; prob_bp:int }

(* Exact rational powers are rounded only at an observation boundary.
   For the exponential and finite graph solve use 18 internal decimal places. *)
let precision : pos = 1000000000000000000
let micro : pos = 1000000
let round_ratio (n:int) (d:pos) = (n + d / 2) / d
let rec hundred_to (n:nat) : Tot pos (decreases n) =
  if n = 0 then 1 else 100 * hundred_to (n-1)
let missing_ppm_calc (missing_pct:nat) (attempts:nat) (received:bool) (loss_pct:nat) : int =
  if received then 0 else round_ratio (missing_pct * 10000 * pow_nat loss_pct attempts) (hundred_to attempts)

let phase_weights (caps:list phase_cap) (p:nat) (inherited:nat) (snag_pct fail_pct:nat) (scale:pos)
  : list phase_edge =
  if p >= L.length caps then []
  else if p = 0 || not (L.index caps p).pc_propagate then [{next_phase=p+1;prob_bp=scale}]
  else
    let created = if (L.index caps p).pc_commit then snag_pct else 0 in
    let d = hundred_to inherited in
    let pass = pow_nat (if fail_pct >= 100 then 0 else 100 - fail_pct) inherited in
    let remaining = (100-created) * scale in
    [{next_phase=1;prob_bp=round_ratio (created * scale) 100};
     {next_phase=p-1;prob_bp=round_ratio (remaining * (d-pass)) (100*d)};
     {next_phase=p+1;prob_bp=round_ratio (remaining * pass) (100*d)}]

let phase_transitions_bp caps p inherited snag_pct fail_pct =
  phase_weights caps p inherited snag_pct fail_pct 10000
let at_phase (values:list int) (p:int) : int =
  if p < 0 || p >= L.length values then 0 else L.index values p
let rec fixed_point (fuel:nat) (target:nat) (graph:list (list phase_edge)) (values:list int)
  : Tot (list int) (decreases fuel) =
  let advance (i:int) edges =
    if i = target then precision else
    round_ratio (L.fold_left (fun acc e -> acc + e.prob_bp * at_phase values e.next_phase) 0 edges) precision in
  let next = L.mapi advance graph in
  if fuel = 0 || L.for_all (fun same -> same) (L.mapi (fun i v ->
    let d = v - at_phase values i in d > -1000000 && d < 1000000) next)
  then next else fixed_point (fuel-1) target graph next

let phase_return_ppm (caps:list phase_cap) (cur target inherited:nat) : int =
  if target >= L.length caps || cur >= L.length caps then 0 else
  let graph = L.mapi (fun i _ -> phase_weights caps (if i < 0 then 0 else i) inherited 10 20 precision) caps in
  let start = L.mapi (fun (i:int) _ -> if i = target then precision else 0) caps in
  round_ratio (micro * at_phase (fixed_point 9999 target graph start) cur) precision

(* Evaluate exp(-x/256) by the alternating series on [0, 40/256],
   then square eight times. Above 40 the survival term is below 5e-18. *)
let rec exp_series (remaining:nat) (i:pos) (x:int) : Tot int (decreases remaining) =
  if remaining = 0 then precision else
  precision - round_ratio (x * exp_series (remaining-1) (i+1) x) (i * precision)
let rec square_n (n:nat) (x:int) : Tot int (decreases n) =
  if n = 0 then x else square_n (n-1) (round_ratio (x*x) precision)
let survival (span:pos) : int =
  if span >= 72000000 then 0 else square_n 8 (exp_series 18 1 (round_ratio (span * precision) (256 * 1800000)))
let rec areas (events:list nat) (last finish:nat) (mass:int) : Tot int (decreases events) =
  match events with
  | [] -> (finish-last) * mass
  | t::tl ->
    let edge = if t < last then last else if t > finish then finish else t in
    (edge-last) * mass + areas tl edge finish (round_ratio mass 100)
let gap_missing_ppm (start finish:nat) (offers:list nat) =
  if finish <= start then 800000 else
  let closed = L.filter (fun (t:nat) -> t <= finish) offers in
  let duration = finish-start in
  let up = survival duration in
  let independent = round_ratio precision (hundred_to (L.length closed)) in
  let integral = round_ratio (areas closed start finish precision) duration in
  round_ratio (800000 * (up * independent + (precision-up) * integral)) (precision * precision)

(* With a 1% aggregate failure budget and loss per attempt, the smallest
   k meeting the budget satisfies 100^k >= 100 * units. *)
let rec attempts_for (units:nat) : Tot nat (decreases units) =
  if units = 0 then 0 else if units = 1 then 1 else 1 + attempts_for ((units+99)/100)
let clamp (p:int) : nat = if p < 0 then 0 else if p > 100 then 100 else p

type emission_query = {
  events:list sched_event; query_now:nat;
  poss_missing_pct:nat; poss_attempts:nat; poss_received:bool; loss_pct:nat;
  gap_from:nat; gap_witness:nat; gap_attempts:list nat;
  rate_units:nat; rate_bytes:nat; rate_weight_pct:int;
  rate_remaining_sec:int; rate_bandwidth:nat; rate_activity_pct:int;
  caps:list phase_cap; cur_phase:nat; target_phase:nat; inherited:nat;
  datum_loss:nat; cache_loss:nat
}
type emission_outcome = {
  eligible:list string; delay:option int; missing_ppm:int;
  gap_from_after:int; gap_attempts_after:list int; gap_missing:int;
  deadline_missed:bool; baseline_feasible:bool; unit_attempts:int; required_micro:int;
  full_micro:int; attenuated_micro:int; transitions:list phase_edge;
  return_ppm:int; repair_micro:int
}
let due_scopes (q:emission_query) =
  sort_strings (L.map (fun s -> s.s_key)
    (L.filter (fun s -> s.s_due <= q.query_now) (run_sched [] q.events)))
let remaining_offers (q:emission_query) =
  L.map #nat #int (fun t -> t) (L.filter (fun (t:nat) -> q.gap_witness <= q.gap_from || t > q.gap_witness) q.gap_attempts)
let window (q:emission_query) : pos = if q.rate_remaining_sec > 0 then q.rate_remaining_sec else 100
let required (q:emission_query) = attempts_for q.rate_units * q.rate_bytes
let over_capacity (q:emission_query) = required q > q.rate_bandwidth * window q
let rate (q:emission_query) (factor:nat) =
  if over_capacity q && q.rate_bytes > 0
  then round_ratio (micro * factor * q.rate_bandwidth) (10000 * q.rate_bytes)
  else round_ratio (micro * factor * attempts_for q.rate_units) (10000 * window q)
let attenuate (q:emission_query) = clamp q.rate_weight_pct * clamp q.rate_activity_pct
let repair (q:emission_query) =
  (* The ten-packet harmonic sum H(10) = 7381/2520. *)
  10000 * micro * q.datum_loss + round_ratio (micro * q.cache_loss * 1000 * 7381) (2520 * 365 * 86400)
let schedule_law (q:emission_query) (o:emission_outcome) =
  o.eligible = due_scopes q && o.delay = sched_delay (run_sched [] q.events) q.query_now
let possession_law (q:emission_query) (o:emission_outcome) =
  o.missing_ppm = missing_ppm_calc q.poss_missing_pct q.poss_attempts q.poss_received q.loss_pct
let witness_law (q:emission_query) (o:emission_outcome) =
  o.gap_from_after = (if q.gap_witness > q.gap_from then q.gap_witness else q.gap_from) &&
  o.gap_attempts_after = remaining_offers q &&
  o.gap_missing = gap_missing_ppm q.gap_from q.gap_witness q.gap_attempts
let budget_law (q:emission_query) (o:emission_outcome) =
  o.unit_attempts = attempts_for q.rate_units &&
  o.deadline_missed = (o.unit_attempts > 0 && q.rate_remaining_sec <= 0) &&
  o.baseline_feasible = (not o.deadline_missed && not (over_capacity q)) &&
  o.required_micro = round_ratio (micro * required q) (window q) &&
  o.full_micro = rate q 10000 && o.attenuated_micro = rate q (attenuate q)
let phase_law (q:emission_query) (o:emission_outcome) =
  o.transitions = phase_transitions_bp q.caps q.cur_phase q.inherited 10 20 &&
  o.return_ppm = phase_return_ppm q.caps q.cur_phase q.target_phase q.inherited
let no_loss (q:emission_query) = q.datum_loss = 0 && q.cache_loss = 0
let no_loss_repair (q:emission_query) : Lemma (requires no_loss q) (ensures repair q == 0) = ()
let repair_law (q:emission_query) (o:emission_outcome) = o.repair_micro = repair q
let emission_valid (q:emission_query) (o:emission_outcome) =
  schedule_law q o && possession_law q o && witness_law q o && budget_law q o && phase_law q o && repair_law q o
let emission_witness (q:emission_query) : o:emission_outcome{emission_valid q o} =
  let tries = attempts_for q.rate_units in
  let missed = tries > 0 && q.rate_remaining_sec <= 0 in
  {eligible=due_scopes q; delay=sched_delay (run_sched [] q.events) q.query_now;
   missing_ppm=missing_ppm_calc q.poss_missing_pct q.poss_attempts q.poss_received q.loss_pct;
   gap_from_after=(if q.gap_witness > q.gap_from then q.gap_witness else q.gap_from);
   gap_attempts_after=remaining_offers q;gap_missing=gap_missing_ppm q.gap_from q.gap_witness q.gap_attempts;
   deadline_missed=missed; baseline_feasible=not missed && not (over_capacity q);
   unit_attempts=tries;required_micro=round_ratio (micro * required q) (window q);
   full_micro=rate q 10000;attenuated_micro=rate q (attenuate q);
   transitions=phase_transitions_bp q.caps q.cur_phase q.inherited 10 20;
   return_ppm=phase_return_ppm q.caps q.cur_phase q.target_phase q.inherited;
   repair_micro=repair q}
let emission_unique (q:emission_query) (a b:emission_outcome)
  : Lemma (requires emission_valid q a /\ emission_valid q b) (ensures a == b) = ()

(* ---- 13.3.1-6: CAS global configuration publication and retained pins ---- *)

type proj_def = {
  p_id:string;
  p_label:string;
  p_roles:list string;
  p_sub_id:option string;
  p_sub_roles:list string;
  p_has_lifecycle:bool
}

let rec str_prefix (xs ys:list string) : bool =
  match xs, ys with
  | [], _ -> true
  | x::xt, y::yt -> x = y && str_prefix xt yt
  | _::_, [] -> false

let rec unique_names (xs:list string) : bool = match xs with
  | [] -> true | x::tl -> x <> "" && not (L.mem x tl) && unique_names tl
let valid_proj_def (p:proj_def) : bool =
  p.p_has_lifecycle && L.length p.p_roles > 0 && unique_names p.p_roles &&
  (match p.p_sub_id with
   | None -> true
   | Some _ -> L.length p.p_sub_roles > 0 && str_prefix p.p_sub_roles p.p_roles)

let valid_publication (ps:list proj_def) : bool =
  L.length ps > 0 && L.for_all valid_proj_def ps &&
  unique_names (L.concatMap (fun p -> match p.p_sub_id with None -> [p.p_id] | Some s -> [p.p_id;s]) ps)

let rec find_proj (id:string) (ps:list proj_def) : option proj_def =
  match ps with [] -> None | p::tl -> if p.p_id = id then Some p else find_proj id tl

let rec dedup_s (xs:list string) : list string =
  match xs with [] -> [] | h::tl -> if L.mem h tl then dedup_s tl else h :: dedup_s tl

(* Every declared root is independently downloadable. A child scope excludes
   its owner's unrelated policy, entity and label, and remains embedded in
   the owner scope. Each lifecycle has a dispatch child carrying the policy. *)
let entry_scopes (projects:list proj_def) : list proj_def =
  L.concatMap (fun p -> match p.p_sub_id with
    | None -> [{p with p_sub_roles=[]}]
    | Some sid -> [p;{p_id=sid;p_label=sid;p_roles=p.p_sub_roles;
                    p_sub_id=None;p_sub_roles=[];p_has_lifecycle=true}]) projects

let affected_roots_of (before after:list proj_def) : list string =
  let previous = entry_scopes before in
  let next = entry_scopes after in
  let all_ids = sort_strings (L.map (fun p -> p.p_id) (previous @ next)) in
  L.filter (fun id -> find_proj id previous <> find_proj id next) (dedup_s all_ids)

type phase_count_entry = { pc_root:string; pc_count:int }

let phase_counts_of (p:proj_def) : list phase_count_entry =
  let base = [{pc_root=p.p_id; pc_count=L.length p.p_roles}] in
  match p.p_sub_id with
  | None -> base
  | Some sid -> sort_by (fun a b -> S.compare a.pc_root b.pc_root) ({pc_root=sid; pc_count=L.length p.p_sub_roles} :: base)

let rec mem_insert_by (#a:eqtype) (cmp:a -> a -> Tot int) (x y:a) (xs:list a)
  : Lemma (ensures L.mem y (insert_by cmp x xs) <==> (y == x \/ L.mem y xs))
  = match xs with [] -> () | h::tl -> if cmp x h <= 0 then () else mem_insert_by cmp x y tl

let rec mem_sort_by (#a:eqtype) (cmp:a -> a -> Tot int) (y:a) (xs:list a)
  : Lemma (ensures L.mem y (sort_by cmp xs) <==> L.mem y xs)
  = match xs with [] -> () | h::tl -> mem_insert_by cmp h y (sort_by cmp tl); mem_sort_by cmp y tl

type archive_pin = {publication:string;runtime:string}
type lifecycle_bridge = {
  identity_pin:archive_pin; root_id:string; owners:list phase_count_entry
}
let retain (pin:archive_pin) (scope:proj_def) : lifecycle_bridge =
  {identity_pin=pin;root_id=scope.p_id;owners=phase_counts_of scope}
let matches_pin (b:lifecycle_bridge) (pin:archive_pin) (root:string) =
  b.identity_pin = pin && b.root_id = root
let settlement_accepts (b:lifecycle_bridge) (pin:archive_pin) (root owner:string) (count:int) =
  matches_pin b pin root && count > 0 && L.mem {pc_root=owner;pc_count=count} b.owners
let download_establishes_settlement_bridge (p:proj_def{valid_proj_def p}) (pin:archive_pin)
  : Lemma (ensures
      settlement_accepts (retain pin p) pin p.p_id p.p_id (L.length p.p_roles) /\
      (match p.p_sub_id with
       | None -> True
       | Some sid -> settlement_accepts (retain pin p) pin p.p_id sid (L.length p.p_sub_roles)))
  = let e = {pc_root=p.p_id;pc_count=L.length p.p_roles} in
    match p.p_sub_id with
    | None -> ()
    | Some sid ->
      let c = {pc_root=sid;pc_count=L.length p.p_sub_roles} in
      let cmp (a b:phase_count_entry) = S.compare a.pc_root b.pc_root in
      mem_sort_by cmp c [c;e];mem_sort_by cmp e [c;e]
let other_pin_rejected (b:lifecycle_bridge) (pin:archive_pin) (root owner:string) (count:int)
  : Lemma (requires (pin <> b.identity_pin \/ root <> b.root_id))
          (ensures (not (settlement_accepts b pin root owner count))) = ()

type pub_query = {
  initial_projects:list proj_def;candidate_projects:list proj_def;
  stale_head_id:bool;stale_etag:bool;notify_fails:bool;
  download_root:string;query_before_download:bool;query_mismatch_cfg:bool
}
type pub_outcome = {
  result:string;stored_candidates:int;head:string;version_changed:bool;content_changed:bool;
  notifications:list (list string);issues:list string;
  downloaded_publication:option string;downloaded_runtime:option string;downloaded_label:option string;
  download_result:string;entry:option string;entities:list string;roles:list string;
  retained_counts:list phase_count_entry;previous_counts:list phase_count_entry;
  mismatch_result:option string
}
let invalid_candidate (q:pub_query) = not (valid_publication q.candidate_projects)
let stale (q:pub_query) = q.stale_head_id || q.stale_etag
let commits (q:pub_query) = not (invalid_candidate q || stale q)
let same_content (q:pub_query) = q.initial_projects = q.candidate_projects
let content_changed_of (q:pub_query) = commits q && not (same_content q)
let release (q:pub_query) = if commits q then q.candidate_projects else q.initial_projects
let selected (q:pub_query) = find_proj q.download_root (entry_scopes (release q))
let label_of (q:pub_query) =
  if invalid_candidate q then "validation" else if stale q then "conflict" else "published"
let messages (q:pub_query) : list (list string) =
  if commits q then [affected_roots_of q.initial_projects q.candidate_projects] else []
let incidents (q:pub_query) = if commits q && q.notify_fails then ["configuration-notification"] else []
let scoped_entities (q:pub_query) (p:proj_def) =
  let sub = L.existsb (fun parent -> parent.p_sub_id = Some p.p_id) (release q) in
  let types = (if sub then [] else ["type-proj"]) @
              (if sub || Some? p.p_sub_id then ["type-sub"] else []) in
  let terms = L.concatMap (fun r -> [r.p_id;"veh-" ^ r.p_id]) (entry_scopes [p]) in
  sort_strings ("type-veh"::types @ terms)
let counts = function None -> [] | Some p -> phase_counts_of p
let previous (q:pub_query) = find_proj q.download_root (entry_scopes q.initial_projects)
let runtime_key (p:proj_def) = (p.p_id, p.p_label, p.p_roles, p.p_sub_id)
let runtime_changed (q:pub_query) =
  commits q && (match previous q, selected q with
    | Some a, Some b -> runtime_key a <> runtime_key b
    | _, Some _ -> true
    | _, None -> false)
let wrong_lookup (q:pub_query) = q.query_before_download || (Some? (selected q) && q.query_mismatch_cfg)
let release_law (q:pub_query) (o:pub_outcome) =
  o.result = label_of q && o.stored_candidates = (if invalid_candidate q then 0 else 1) &&
  o.head = (if content_changed_of q then "candidate" else "previous") &&
  o.version_changed = commits q && o.content_changed = content_changed_of q &&
  o.notifications = messages q && o.issues = incidents q
let scope_law (q:pub_query) (o:pub_outcome) =
  match selected q with
  | None -> o.download_result = "unavailable" && o.entry = None && o.downloaded_publication = None &&
      o.downloaded_runtime = None && o.downloaded_label = None && o.entities = [] && o.roles = []
  | Some p -> o.download_result = "downloaded" && o.entry = Some p.p_id &&
      o.downloaded_publication = Some (if commits q then "candidate" else "previous") &&
      o.downloaded_runtime = Some (if runtime_changed q then "candidate" else "previous") &&
      o.downloaded_label = Some p.p_label &&
      o.entities = scoped_entities q p && o.roles = p.p_roles
let pin_law (q:pub_query) (o:pub_outcome) =
  o.retained_counts = counts (selected q) && o.previous_counts = counts (previous q) &&
  (wrong_lookup q || o.mismatch_result = None)
let conflict_law (q:pub_query) (o:pub_outcome) =
  (Some? (selected q) || scope_law q o) && (not (wrong_lookup q) || o.mismatch_result = Some "conflict")
let pub_valid (q:pub_query) (o:pub_outcome) =
  release_law q o && scope_law q o && pin_law q o && conflict_law q o
let pub_witness (q:pub_query) : o:pub_outcome{pub_valid q o} =
  let proj = selected q in
  {result=label_of q;stored_candidates=(if invalid_candidate q then 0 else 1);
   head=(if content_changed_of q then "candidate" else "previous");
   version_changed=commits q;content_changed=content_changed_of q;
   notifications=messages q;issues=incidents q;
   downloaded_publication=(if Some? proj then Some (if commits q then "candidate" else "previous") else None);
   downloaded_runtime=(if Some? proj then Some (if runtime_changed q then "candidate" else "previous") else None);
   downloaded_label=(match proj with None -> None | Some p -> Some p.p_label);
   download_result=(if Some? proj then "downloaded" else "unavailable");
   entry=(match proj with None -> None | Some p -> Some p.p_id);
   entities=(match proj with None -> [] | Some p -> scoped_entities q p);
   roles=(match proj with None -> [] | Some p -> p.p_roles);
   retained_counts=counts proj;previous_counts=counts (previous q);
   mismatch_result=(if wrong_lookup q then Some "conflict" else None)}
(* A valid observed download supplies the owner counts and runtime identity
   consumed at settlement. *)
let downloaded_settlement (q:pub_query) (o:pub_outcome) (p:proj_def{valid_proj_def p}) (pin:archive_pin)
  : Lemma (requires (pub_valid q o /\ selected q == Some p /\
                     pin.publication == (if commits q then "candidate" else "previous") /\
                     pin.runtime == (if runtime_changed q then "candidate" else "previous")))
          (ensures (o.downloaded_publication == Some pin.publication /\
                    o.downloaded_runtime == Some pin.runtime /\
                    o.entry == Some p.p_id /\
                    o.roles == p.p_roles /\
                    settlement_accepts {identity_pin=pin;root_id=p.p_id;owners=o.retained_counts}
                      pin p.p_id p.p_id (L.length o.roles))) =
  download_establishes_settlement_bridge p pin
let pub_unique (q:pub_query) (a b:pub_outcome)
  : Lemma (requires pub_valid q a /\ pub_valid q b) (ensures a == b) = ()

(* 13.4 — The object-store port treats IDs as opaque. A rooted packet has a
   non-empty prefix, distinct project and dispatch nodes, a chronologically
   ordered root history and separate witnessed contributions. *)
type archive_node = { node_id:string; nominal:string; views:list string; severity:string }
type archived_datum = {
  identity:string; author:string; created_at:string; witness:string;
  note:option string; photos:list string; delta:int
}
type graph = {
  workflow:string; project:archive_node;
  dispatch:(n:archive_node{n.node_id <> project.node_id})
}
type snapshot = {
  tree:graph; pin:archive_pin;
  boundaries:list archived_datum; evidence:list archived_datum
}
type archive_step = {
  rows:(r:snapshot{Cons? r.boundaries});
  restart_after:option archive_pin; may_restart:bool
}
type archive_query = {role_count:pos; steps:list archive_step}
type completion = {completed_at:string; content:snapshot}
type closure_identity = {workflow_key:string;runtime_key:string;closed_at:string}
type archive_read = {
  current:snapshot; active:list snapshot; latest:option closure_identity;
  entries:list (option completion)
}
type archive_outcome = {published_reads:list archive_read; restart_reads:list archive_read}

let rec root_total (ds:list archived_datum) : int = match ds with
  | [] -> 0 | d::tl -> d.delta + root_total tl
let rec end_time (ds:list archived_datum{Cons? ds}) : string = match ds with
  | [d] -> d.created_at | _::tl -> end_time tl
let rec chronological_boundaries (ds:list archived_datum) : bool = match ds with
  | [] | [_] -> true
  | a::b::tl -> S.compare a.created_at b.created_at <= 0 && chronological_boundaries (b::tl)
let rec latest_boundary_time (ds:list archived_datum{Cons? ds}) : string = match ds with
  | [d] -> d.created_at
  | d::tl ->
    let rest = latest_boundary_time tl in
    if S.compare d.created_at rest > 0 then d.created_at else rest
let chronological_steps (ss:list archive_step) : bool =
  L.for_all (fun s -> chronological_boundaries s.rows.boundaries) ss
let is_closed (rc:pos) (s:archive_step) = root_total s.rows.boundaries = rc
let rec archive_at (ts:string) (xs:list completion) : option completion = match xs with
  | [] -> None | h::tl -> if h.completed_at = ts then Some h else archive_at ts tl
let reads (rows:snapshot) (closed:bool) (hist:list completion) (times:list string) : archive_read =
  {current=rows; active=(if closed then [] else [rows]);
   latest=(match hist with [] -> None | h::_ -> Some {workflow_key=h.content.tree.workflow;
       runtime_key=h.content.pin.runtime;closed_at=h.completed_at});
   entries=L.map (fun ts -> archive_at ts hist) times}

(* The next publication is a complete settled snapshot. A closed snapshot
   cannot be followed by another publication without a successful restart. *)
let rec legal_steps (rc:pos) (ss:list archive_step) : bool = match ss with
  | [] -> true
  | s::tl ->
    (match tl with
     | [] -> true
     | n::_ ->
       n.rows.tree = s.rows.tree &&
       S.compare (end_time s.rows.boundaries) (end_time n.rows.boundaries) < 0 &&
       (if is_closed rc s then s.may_restart && s.restart_after = Some n.rows.pin
        else n.rows.pin = s.rows.pin)) && legal_steps rc tl
let completed (rc:pos) (s:archive_step) (hist:list completion) =
  if is_closed rc s then {completed_at=end_time s.rows.boundaries; content=s.rows}::hist else hist
let rec sim_archive (rc:pos) (steps:list archive_step) (hist:list completion) (times:list string)
  : Tot (archive_outcome & list completion) (decreases steps) =
  match steps with
  | [] -> ({published_reads=[];restart_reads=[]},hist)
  | s::tl ->
    let closed = is_closed rc s in
    let past = completed rc s hist in
    let stamps = times @ [end_time s.rows.boundaries] in
    let before = reads s.rows closed past stamps in
    let restart = match s.restart_after with
      | None -> []
      | Some pin ->
        if not closed || not s.may_restart then [before]
        else [reads {s.rows with pin;boundaries=[];evidence=[]} false past stamps] in
    let (later,final_history) = sim_archive rc tl past stamps in
    ({published_reads=before::later.published_reads;restart_reads=restart @ later.restart_reads}, final_history)

(* The preserved value includes the publication, workflow, nodes, evidence,
   placements, attribution and effective deltas, not just the timestamp. *)
let rec sim_archive_monotone (rc:pos) (ss:list archive_step) (hist:list completion) (times:list string) (c:completion)
  : Lemma (requires L.mem c hist)
          (ensures L.mem c (snd (sim_archive rc ss hist times)))
          (decreases ss)
  = match ss with
    | [] -> ()
    | s::tl -> sim_archive_monotone rc tl (completed rc s hist) (times @ [end_time s.rows.boundaries]) c

let history (q:archive_query) = fst (sim_archive q.role_count q.steps [] [])
let wants_restart (q:archive_query) = L.existsb (fun s -> Some? s.restart_after) q.steps
let has_completion (q:archive_query) = L.existsb (is_closed q.role_count) q.steps
let recorded (q:archive_query) (o:archive_outcome) =
  o.published_reads = (history q).published_reads &&
  (wants_restart q || o.restart_reads = (history q).restart_reads)
let restart_history (q:archive_query) (o:archive_outcome) =
  o.restart_reads = (history q).restart_reads
let archive_valid (q:archive_query) (o:archive_outcome) =
  recorded q o && (not (wants_restart q) || restart_history q o)
let archive_witness (q:archive_query) : o:archive_outcome{archive_valid q o} =
  history q
let archive_unique (q:archive_query) (a b:archive_outcome)
  : Lemma (requires archive_valid q a /\ archive_valid q b) (ensures a == b) = ()

(* ---- 13.5.1-3: Workflow observation control wake-window retries ---- *)

type control_outcome = { succeeded:bool; attempts:nat; retry_delays:list int }

(* The response port supplies a permanent failure when a trace runs out. *)
let rec reachable_status (remaining:nat) (xs:list int) : int =
  match xs with
  | [] -> 500
  | x::tl -> if x = 503 && remaining > 1 then reachable_status (remaining-1) tl else x
let rec expected_calls (remaining:nat) (xs:list int) : nat =
  match xs with
  | [] -> 1
  | x::tl -> if x = 503 && remaining > 1 then 1 + expected_calls (remaining-1) tl else 1
let rec wake_delays (attempts:nat) : Tot (list int) (decreases attempts) =
  if attempts <= 1 then [] else 1000 :: wake_delays (attempts-1)
let control_valid (xs:list int) (o:control_outcome) =
  let st = reachable_status 3 xs in
  o.succeeded = (st = 204 || st = 503) && o.attempts = expected_calls 3 xs &&
  o.retry_delays = wake_delays o.attempts
let control_witness (xs:list int) : o:control_outcome{control_valid xs o} =
  let st = reachable_status 3 xs in
  let n = expected_calls 3 xs in
  {succeeded=(st = 204 || st = 503);attempts=n;retry_delays=wake_delays n}
let control_unique (statuses:list int) (a b:control_outcome)
  : Lemma (requires control_valid statuses a /\ control_valid statuses b) (ensures a == b) = ()
