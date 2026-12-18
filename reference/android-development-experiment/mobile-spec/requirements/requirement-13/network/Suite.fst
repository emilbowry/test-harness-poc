module Suite
open FStar.List.Tot
open Conformance
open Network
module T = FStar.Tactics
module L = FStar.List.Tot

let nullable (s:json) = one_of [s; JStr "null"]
let opt_int = function None -> JNull | Some n -> JInt n
let opt_str = function None -> JNull | Some s -> JStr s

(* ---- Operation 1: gatewayClaims (13.1.1-5) ---- *)

let encode_time (t:time_claim) : json =
  match t with
  | EpochSec s -> JObj [("kind",JStr "epoch");("sec",JInt s)]
  | UtcDate dow mon day hr min sec yr ->
    let pad (n:nat) = (if n < 10 then "0" else "") ^ string_of_int n in
    JObj [("kind",JStr "utc");("text",JStr (dow ^ " " ^ mon ^ " " ^ pad day ^ " " ^ pad hr ^ ":" ^ pad min ^ ":" ^ pad sec ^ " UTC " ^ string_of_int yr))]

let encode_amr (v:option amr_value) : json =
  match v with
  | None -> JNull
  | Some (AmrList xs) -> JObj [("kind",JStr "list");("items",arr JStr xs)]
  | Some (AmrCsv s) -> JObj [("kind",JStr "csv");("raw",JStr s)]
  | Some (AmrJson xs) -> JObj [("kind",JStr "json");("items",arr JStr xs)]

let base_gw : gateway_request = {
  tenant_iss="https://auth.example.invalid/tenant"; tenant_aud="tenant-client";
  dev_iss="https://auth.example.invalid/dev"; dev_aud="dev-client";
  iss="https://auth.example.invalid/tenant"; sub="worker-1"; aud="tenant-client"; token_use="id";
  iat=EpochSec 1767225600; exp=EpochSec 1767229200; now_sec=1767226000;
  auth_time=None; acr=None; amr=None;
  handler_forbids=false;
  request_origin=Some "https://app.example.invalid";
  allowed_origins=["https://app.example.invalid"]
}

let dev_gw : gateway_request = {
  base_gw with
  iss="https://auth.example.invalid/dev"; aud="dev-client";
  auth_time=Some 1767225500; acr=Some "urn:cognito:loa:4"; amr=Some (AmrList ["pwd";"otp";"mfa"])
}

let gateway_fixtures : list (string * gateway_request) = [
  ("tenant-valid-allowed-origin", base_gw);
  ("tenant-valid-iat-equals-now", {base_gw with iat=EpochSec 1767226000; request_origin=Some "https://untrusted.example.invalid"});
  ("tenant-valid-handler-403", {base_gw with handler_forbids=true});
  ("reject-unknown-issuer", {base_gw with iss="https://evil.example.invalid/tenant"});
  ("reject-mismatched-aud", {base_gw with aud="other-client"});
  ("reject-access-token-use", {base_gw with token_use="access"});
  ("reject-expired-at-now", {base_gw with exp=EpochSec 1767226000});
  ("reject-future-iat", {base_gw with iat=EpochSec 1767226001});
  ("dev-valid-list-amr", dev_gw);
  ("dev-valid-csv-amr", {dev_gw with amr=Some (AmrCsv "pwd,otp,mfa")});
  ("dev-valid-json-amr", {dev_gw with amr=Some (AmrJson ["pwd";"otp";"mfa"])});
  ("dev-reject-low-acr", {dev_gw with acr=Some "urn:cognito:loa:2"});
  ("dev-reject-missing-otp", {dev_gw with amr=Some (AmrCsv "pwd,mfa")});
  ("dev-reject-auth-after-iat", {dev_gw with auth_time=Some 1767225601});
  ("utc-valid-calendar-date", {base_gw with iat=UtcDate "Thu" "Jan" 1 0 0 0 2026; exp=UtcDate "Thu" "Jan" 1 1 0 0 2026});
  ("utc-reject-wrong-weekday", {base_gw with iat=UtcDate "Fri" "Jan" 1 0 0 0 2026});
  ("utc-reject-feb-30", {base_gw with exp=UtcDate "Mon" "Feb" 30 0 0 0 2026})
]

let bad_identity (_:gateway_request) (o:gateway_outcome) =
  {o with principal=(if None? o.principal then Some ("other","subject") else None)}
let gateway_laws : list (clause gateway_request gateway_outcome) = [
  {requirement=Ears.r_13_1_1;enabled=(fun q -> not (malformed_date q) && q.iss <> q.dev_iss && claims_valid q);
   holds=authenticate;violate=bad_identity};
  {requirement=Ears.r_13_1_2;enabled=(fun q -> not (malformed_date q) && q.iss <> q.dev_iss && not (claims_valid q));
   holds=authenticate;violate=bad_identity};
  {requirement=Ears.r_13_1_3;enabled=(fun q -> not (malformed_date q) && q.iss = q.dev_iss);
   holds=authenticate;violate=bad_identity};
  {requirement=Ears.r_13_1_4;enabled=malformed_date;holds=authenticate;violate=bad_identity};
  {requirement=Ears.r_13_1_5;enabled=error_status;holds=disclose;violate=(fun _ o -> {o with cache_policy=None})}
]
let principal_shape = nullable (record_of [("issuer",text.shape);("subject",text.shape)] [])
let principal_value = function
  | None -> JNull
  | Some (iss,sub) -> JObj [("issuer",JStr iss);("subject",JStr sub)]
let gateway_spec : specification gateway_request gateway_outcome = {
  title = "gatewayClaims";
  extent = "API gateway tenant and developer claim validation, UTC calendar date checking, rejection status/no-store headers and allowed-origin CORS.";
  input = {
    shape = record_of [
      ("tenantIss",text.shape);("tenantAud",text.shape);("devIss",text.shape);("devAud",text.shape);
      ("iss",text.shape);("sub",text.shape);("aud",text.shape);("tokenUse",text.shape);
      ("iat",record_of [("kind",text.shape);("sec",integer.shape);("text",text.shape)] ["sec";"text"]);
      ("exp",record_of [("kind",text.shape);("sec",integer.shape);("text",text.shape)] ["sec";"text"]);
      ("nowSec",integer.shape);("authTime",nullable integer.shape);("acr",nullable text.shape);
      ("amr",nullable (record_of [("kind",text.shape);("items",array_of text.shape);("raw",text.shape)] ["items";"raw"]));
      ("handlerForbids",boolean.shape);("requestOrigin",nullable text.shape);("allowedOrigins",array_of text.shape)] [];
    encode = (fun q -> JObj [
      ("tenantIss",JStr q.tenant_iss);("tenantAud",JStr q.tenant_aud);("devIss",JStr q.dev_iss);("devAud",JStr q.dev_aud);
      ("iss",JStr q.iss);("sub",JStr q.sub);("aud",JStr q.aud);("tokenUse",JStr q.token_use);
      ("iat",encode_time q.iat);("exp",encode_time q.exp);("nowSec",JInt q.now_sec);
      ("authTime",opt_int q.auth_time);("acr",opt_str q.acr);("amr",encode_amr q.amr);
      ("handlerForbids",JBool q.handler_forbids);("requestOrigin",opt_str q.request_origin);
      ("allowedOrigins",arr JStr q.allowed_origins)])
  };
  output = {
    shape = record_of [("principal",principal_shape);("statusCode",integer.shape);
                       ("cachePolicy",nullable text.shape);("corsOrigin",nullable text.shape);("vary",nullable text.shape)] [];
    encode = (fun o -> JObj [
      ("principal",principal_value o.principal);("statusCode",JInt o.status_code);
      ("cachePolicy",opt_str o.cache_policy);("corsOrigin",opt_str o.cors_origin);("vary",opt_str o.vary)])
  };
  valid = gateway_valid; answer = gateway_witness; unique = gateway_unique;
  controls = [
    ("utc wrong weekday and invalid calendar day rejected",
      parse_time_claim (UtcDate "Thu" "Jan" 1 0 0 0 2026) = Some 1767225600 &&
      parse_time_claim (UtcDate "Fri" "Jan" 1 0 0 0 2026) = None &&
      parse_time_claim (UtcDate "Mon" "Feb" 30 0 0 0 2026) = None);
    ("time claim bounds cover epoch, year, day, hour, minute and second edges",
      parse_time_claim (EpochSec 0) = Some 0 &&
      parse_time_claim (EpochSec (-1)) = None &&
      parse_time_claim (UtcDate "Thu" "Jan" 1 0 0 0 1970) = Some 0 &&
      parse_time_claim (UtcDate "Wed" "Dec" 31 23 59 59 1969) = None &&
      parse_time_claim (UtcDate "Fri" "Dec" 31 23 59 59 9999) = Some 253402300799 &&
      parse_time_claim (UtcDate "Sat" "Jan" 1 0 0 0 10000) = None &&
      parse_time_claim (UtcDate "Thu" "Jan" 0 0 0 0 2026) = None &&
      parse_time_claim (UtcDate "Thu" "Jan" 1 24 0 0 2026) = None &&
      parse_time_claim (UtcDate "Thu" "Jan" 1 0 60 0 2026) = None &&
      parse_time_claim (UtcDate "Thu" "Jan" 1 0 0 60 2026) = None &&
      parse_time_claim (UtcDate "Thu" "Jan" 1 1 2 3 1970) = Some 3723);
    ("claims require non-empty identity fields, matching dev audience and full mfa",
      not (claims_valid {base_gw with tenant_iss=""; iss=""}) &&
      not (claims_valid {base_gw with sub=""}) &&
      not (claims_valid {base_gw with tenant_aud=""; aud=""}) &&
      not (claims_valid {dev_gw with aud="other-client"}) &&
      claims_valid {dev_gw with iat=EpochSec 0; exp=EpochSec 1; now_sec=0; auth_time=Some 0} &&
      not (claims_valid {dev_gw with iat=EpochSec 0; exp=EpochSec 1; now_sec=0; auth_time=Some (-1)}) &&
      not (claims_valid {dev_gw with auth_time=None}) &&
      not (claims_valid {dev_gw with acr=None}) &&
      not (claims_valid {dev_gw with amr=None}) &&
      claims_valid {dev_gw with amr=Some (AmrCsv "pwd,otp,mfa")} &&
      not (claims_valid {dev_gw with amr=Some (AmrCsv "otp,mfa")}) &&
      not (claims_valid {dev_gw with amr=Some (AmrCsv "pwd,mfa")}) &&
      not (claims_valid {dev_gw with amr=Some (AmrCsv "pwd,otp")}))
  ];
  fixtures = gateway_fixtures
}

(* ---- Operation 2: gatewayPagination (13.1.6) ---- *)

let encode_cursor_q (c:cursor_query) : json =
  let raw dk bytes = JObj [("kind",JStr "raw");("decodeKind",JStr dk);("raw",JStr bytes)] in
  match c with
  | CursorNull -> JObj [("kind",JStr "null")]
  | CursorRoundTrip ek dk v -> JObj [("kind",JStr "round-trip");("encodeKind",JStr ek);("decodeKind",JStr dk);("payload",JStr v)]
  | CursorRaw dk MissingBytes -> raw dk ""
  | CursorRaw dk InvalidBase64 -> raw dk "not-valid-base64!!!"
  | CursorRaw dk InvalidJson -> raw dk "bm90LWpzb24"
  | CursorRaw dk (Envelope ver ek v) -> JObj [("kind",JStr "envelope");("decodeKind",JStr dk);
      ("document",JObj [("v",JInt ver);("kind",JStr ek);("value",opt_str v)])]

let archives (v:string) = CursorRaw "archives" (Envelope 1 "archives" (Some v))
let at_limit = FStar.String.make 3036 'x'
let pagination_fixtures : list (string * pagination_query) = [
  ("round-trip-matching-kind-limit-1", {cursor=CursorRoundTrip "archives" "archives" "tok-42"; limit_tenths=10; max_limit=50});
  ("null-cursor-limit-max", {cursor=CursorNull; limit_tenths=500; max_limit=50});
  ("reject-mismatched-kind-limit-zero", {cursor=CursorRoundTrip "archives" "accounts" "tok-42"; limit_tenths=0; max_limit=50});
  ("reject-empty-cursor-limit-over-max", {cursor=CursorRaw "archives" MissingBytes; limit_tenths=510; max_limit=50});
  ("reject-malformed-cursor-fractional-limit", {cursor=CursorRaw "archives" InvalidBase64; limit_tenths=15; max_limit=50});
  ("reject-oversized-cursor-negative-limit", {cursor=archives (at_limit ^ "x");limit_tenths=(-10);max_limit=50});
  ("accept-4096-character-cursor", {cursor=archives at_limit;limit_tenths=30;max_limit=50});
  ("accept-raw", {cursor=archives "tok-42";limit_tenths=30;max_limit=50});
  ("reject-malformed-document", {cursor=CursorRaw "archives" InvalidJson;limit_tenths=30;max_limit=50});
  ("reject-wrong-version", {cursor=CursorRaw "archives" (Envelope 2 "archives" (Some "tok-42"));limit_tenths=30;max_limit=50});
  ("reject-non-string-value", {cursor=CursorRaw "archives" (Envelope 1 "archives" None);limit_tenths=30;max_limit=50})
]
let pagination_laws : list (clause pagination_query pagination_outcome) = [
  {requirement=Ears.r_13_1_6;enabled=(fun _ -> true);holds=pagination_valid;violate=(fun _ o -> {o with cursor_ok=not o.cursor_ok})}
]

let pagination_spec : specification pagination_query pagination_outcome = {
  title = "gatewayPagination";
  extent = "Opaque pagination cursor encoding/decoding and integer page limit bounds.";
  input = {
    shape = record_of [
      ("cursor",one_of [
         record_of [("kind",literal (JStr "null"))] [];
         record_of [("kind",literal (JStr "round-trip"));("encodeKind",text.shape);("decodeKind",text.shape);("payload",text.shape)] [];
         record_of [("kind",literal (JStr "raw"));("decodeKind",text.shape);("raw",text.shape)] [];
         record_of [("kind",literal (JStr "envelope"));("decodeKind",text.shape);
            ("document",record_of [("v",integer.shape);("kind",text.shape);("value",nullable text.shape)] [])] []]);
      ("limitTenths",integer.shape);("maxLimit",integer.shape)] [];
    encode = (fun q -> JObj [("cursor",encode_cursor_q q.cursor);("limitTenths",JInt q.limit_tenths);("maxLimit",JInt q.max_limit)])
  };
  output = {
    shape = record_of [("cursorOk",boolean.shape);("decodedValue",nullable text.shape);
                       ("limitOk",boolean.shape);("acceptedLimit",nullable integer.shape)] [];
    encode = (fun o -> JObj [("cursorOk",JBool o.cursor_ok);("decodedValue",opt_str o.decoded_value);
                             ("limitOk",JBool o.limit_ok);("acceptedLimit",opt_int o.accepted_limit)])
  };
  valid = pagination_valid; answer = pagination_witness; unique = pagination_unique;
  controls = [
    ("raw boundary decodes full valid envelope at 4096 characters only",
      cursor_result (archives at_limit) = (true,Some at_limit) && cursor_result (archives (at_limit ^ "x")) = (false,None));
    ("mismatched cursor kind rejected", not (pagination_witness {cursor=CursorRoundTrip "a" "b" "v"; limit_tenths=10; max_limit=50}).cursor_ok);
    ("fractional and over-max limits rejected",
      not (pagination_witness {cursor=CursorNull; limit_tenths=15; max_limit=50}).limit_ok &&
      not (pagination_witness {cursor=CursorNull; limit_tenths=510; max_limit=50}).limit_ok)
  ];
  fixtures = pagination_fixtures
}

(* ---- Operation 3: emissionScheduling (13.2.1-6) ---- *)

let encode_sched_ev (e:sched_event) : json =
  match e with
  | EvInclude k p mx mu now -> JObj [("op",JStr "include");("key",JStr k);("period",JInt p);("maximum",JInt mx);("multiplier",JInt mu);("now",JInt now)]
  | EvEmit k now -> JObj [("op",JStr "emit");("key",JStr k);("now",JInt now)]
  | EvReset k now -> JObj [("op",JStr "reset");("key",JStr k);("now",JInt now)]
  | EvRemove k -> JObj [("op",JStr "remove");("key",JStr k)]
  | EvRetain ks -> JObj [("op",JStr "retain");("keys",arr JStr ks)]

let cap_codec : codec phase_cap = {
  shape = record_of [("commit",boolean.shape);("propagate",boolean.shape)] [];
  encode = (fun c -> JObj [("commit",JBool c.pc_commit);("propagate",JBool c.pc_propagate)])
}
let edge_codec : codec phase_edge = {
  shape = record_of [("phase",integer.shape);("probBp",integer.shape)] [];
  encode = (fun e -> JObj [("phase",JInt e.next_phase);("probBp",JInt e.prob_bp)])
}

let three_caps : list phase_cap = [
  {pc_commit=true; pc_propagate=true};
  {pc_commit=true; pc_propagate=false};
  {pc_commit=true; pc_propagate=true}
]
let four_caps : list phase_cap = three_caps @ [{pc_commit=false; pc_propagate=true}]

let base_em : emission_query = {
  events=[EvInclude "s1" 100 350 2 0; EvEmit "s1" 0; EvEmit "s1" 100; EvEmit "s1" 300];
  query_now=400;
  poss_missing_pct=80; poss_attempts=2; poss_received=false; loss_pct=10;
  gap_from=1000; gap_witness=5000; gap_attempts=[2000; 6000];
  rate_units=1; rate_bytes=50000; rate_weight_pct=50; rate_remaining_sec=10;
  rate_bandwidth=10000; rate_activity_pct=50;
  caps=three_caps; cur_phase=2; target_phase=1; inherited=1;
  datum_loss=0; cache_loss=0
}

let emission_fixtures : list (string * emission_query) = [
  ("capped-backoff-gap-advance-propagating-zero-repair", base_em);
  ("reset-immediate-received-zero-nonprop-positive-repair", {
    base_em with
    events=[EvInclude "s1" 100 500 2 0; EvEmit "s1" 0; EvReset "s1" 50; EvInclude "s2" 100 500 2 50; EvRetain ["s1"]];
    query_now=50; poss_received=true;
    gap_witness=1000;
    rate_remaining_sec=0; rate_bandwidth=1000;
    caps=three_caps; cur_phase=1; target_phase=2;
    datum_loss=1; cache_loss=1
  });
  ("empty-schedule-phase0-and-terminal-return", {
    base_em with
    events=[EvInclude "s1" 100 500 2 0; EvRemove "s1"];
    query_now=10; poss_attempts=1; loss_pct=5;
    gap_witness=2000; gap_attempts=[3000];
    rate_bytes=200000; rate_bandwidth=1000;
    caps=four_caps; cur_phase=3; target_phase=1; inherited=1;
    datum_loss=0; cache_loss=0
  });
  ("terminal-phase-zero-return", {
    base_em with
    events=[EvInclude "s1" 100 500 2 0];
    query_now=0; poss_attempts=0;
    caps=three_caps; cur_phase=3; target_phase=0; inherited=0
  });
  ("phase0-deterministic-advance", {
    base_em with
    caps=three_caps; cur_phase=0; target_phase=2; inherited=0
  });
  ("three-attempts-multiple-findings-unreachable-return", {base_em with poss_attempts=3; inherited=2;
    target_phase=0;rate_units=2;rate_bandwidth=6000;gap_attempts=[1200;3000;5000;5001]});
  ("repeated-cycle-to-earlier-phase", {base_em with cur_phase=3;target_phase=1;caps=four_caps;
    inherited=4;poss_attempts=6;rate_units=101;rate_weight_pct=125;rate_activity_pct=140;
    gap_witness=1801000;gap_attempts=[61000;450000;1801000;2700000]});
  ("no-units-zero-attempts", {base_em with rate_units=0;rate_remaining_sec=(-1);query_now=650;
    gap_witness=990;caps=[];cur_phase=0;target_phase=0});
  ("inclusive-budget-and-unrounded-bandwidth", {base_em with rate_units=100;rate_bytes=50001;
    rate_bandwidth=10000;rate_weight_pct=(-3);inherited=0;gap_attempts=[1000;5000];target_phase=2});
  ("period-change-rebases-on-last-emission", {base_em with events=[EvInclude "x" 100 500 2 20;
    EvEmit "x" 20;EvInclude "x" 180 500 2 35];query_now=120;target_phase=3;
    rate_bandwidth=0;poss_attempts=8;loss_pct=75;gap_witness=37001234;gap_attempts=[2400;3000]})
]

let emission_laws : list (clause emission_query emission_outcome) = [
  {requirement=Ears.r_13_2_1;enabled=(fun _ -> true);holds=schedule_law;
   violate=(fun _ o -> {o with eligible="extra"::o.eligible})};
  {requirement=Ears.r_13_2_2;enabled=(fun _ -> true);holds=possession_law;
   violate=(fun _ o -> {o with missing_ppm=o.missing_ppm+1})};
  {requirement=Ears.r_13_2_3;enabled=(fun _ -> true);holds=witness_law;
   violate=(fun _ o -> {o with gap_missing=o.gap_missing+1})};
  {requirement=Ears.r_13_2_4;enabled=(fun _ -> true);
   holds=(fun q o -> budget_law q o && (no_loss q || repair_law q o));
   violate=(fun _ o -> {o with attenuated_micro=o.attenuated_micro+1})};
  {requirement=Ears.r_13_2_5;enabled=(fun _ -> true);holds=phase_law;
   violate=(fun _ o -> {o with return_ppm=o.return_ppm+1})};
  {requirement=Ears.r_13_2_6;enabled=no_loss;holds=(fun _ o -> o.repair_micro = 0);
   violate=(fun _ o -> {o with repair_micro=1})}
]

let emission_spec : specification emission_query emission_outcome = {
  title = "emissionScheduling";
  extent = "EmissionSchedule backoff/reset/pruning, residual possession probability, witness gap closure, bandwidth-capped attenuated rates, arbitrary-length phase transitions and hot-repair bounds.";
  input = {
    shape = record_of [
      ("events",array_of (record_of [("op",text.shape);("key",text.shape);("period",integer.shape);
        ("maximum",integer.shape);("multiplier",integer.shape);("now",integer.shape);("keys",array_of text.shape)]
        ["key";"period";"maximum";"multiplier";"now";"keys"]));
      ("queryNow",integer.shape);("possMissingPct",integer.shape);("possAttempts",integer.shape);
      ("possReceived",boolean.shape);("lossPct",integer.shape);
      ("gapFrom",integer.shape);("gapWitness",integer.shape);("gapAttempts",array_of integer.shape);
      ("rateUnits",integer.shape);("rateBytes",integer.shape);("rateWeightPct",integer.shape);
      ("rateRemainingSec",integer.shape);("rateBandwidth",integer.shape);("rateActivityPct",integer.shape);
      ("caps",array_of cap_codec.shape);("curPhase",integer.shape);("targetPhase",integer.shape);
      ("inherited",integer.shape);("datumLoss",integer.shape);("cacheLoss",integer.shape)] [];
    encode = (fun q -> JObj [
      ("events",arr encode_sched_ev q.events);("queryNow",JInt q.query_now);
      ("possMissingPct",JInt q.poss_missing_pct);("possAttempts",JInt q.poss_attempts);
      ("possReceived",JBool q.poss_received);("lossPct",JInt q.loss_pct);
      ("gapFrom",JInt q.gap_from);("gapWitness",JInt q.gap_witness);("gapAttempts",arr (fun (x:nat) -> JInt x) q.gap_attempts);
      ("rateUnits",JInt q.rate_units);("rateBytes",JInt q.rate_bytes);("rateWeightPct",JInt q.rate_weight_pct);
      ("rateRemainingSec",JInt q.rate_remaining_sec);("rateBandwidth",JInt q.rate_bandwidth);
      ("rateActivityPct",JInt q.rate_activity_pct);("caps",arr cap_codec.encode q.caps);
      ("curPhase",JInt q.cur_phase);("targetPhase",JInt q.target_phase);("inherited",JInt q.inherited);
      ("datumLoss",JInt q.datum_loss);("cacheLoss",JInt q.cache_loss)])
  };
  output = {
    shape = record_of [
      ("eligible",array_of text.shape);("delay",nullable integer.shape);("missingPpm",integer.shape);
      ("gapFromAfter",integer.shape);("gapAttemptsAfter",array_of integer.shape);("gapMissingPpm",integer.shape);
      ("deadlineMissed",boolean.shape);("baselineFeasible",boolean.shape);("attempts",integer.shape);
      ("requiredMicro",integer.shape);("fullMicro",integer.shape);("attenuatedMicro",integer.shape);
      ("transitions",array_of edge_codec.shape);("returnPpm",integer.shape);("repairMicro",integer.shape)] [];
    encode = (fun o -> JObj [
      ("eligible",arr JStr o.eligible);("delay",opt_int o.delay);("missingPpm",JInt o.missing_ppm);
      ("gapFromAfter",JInt o.gap_from_after);("gapAttemptsAfter",arr JInt o.gap_attempts_after);
      ("gapMissingPpm",JInt o.gap_missing);("deadlineMissed",JBool o.deadline_missed);
      ("baselineFeasible",JBool o.baseline_feasible);("attempts",JInt o.unit_attempts);
      ("requiredMicro",JInt o.required_micro);("fullMicro",JInt o.full_micro);("attenuatedMicro",JInt o.attenuated_micro);
      ("transitions",arr edge_codec.encode o.transitions);("returnPpm",JInt o.return_ppm);("repairMicro",JInt o.repair_micro)])
  };
  valid = emission_valid; answer = emission_witness; unique = emission_unique;
  controls = [
    ("received evidence collapses missing probability to zero",
      missing_ppm_calc 80 2 true 10 = 0 && missing_ppm_calc 80 2 false 10 = 8000 && missing_ppm_calc 80 3 false 10 = 800);
    ("more than one unit can require repeated attempts",
      attempts_for 1 = 1 && attempts_for 2 = 2 && attempts_for 100 = 2 && attempts_for 101 = 3);
    ("returns require a path, not just a non-terminal phase",
      phase_return_ppm three_caps 2 0 2 = 0 && phase_return_ppm three_caps 2 1 2 = 424000);
    ("one loss boundary at the witness contributes to the integral",
      gap_missing_ppm 0 1800000 [1800000] = 508639);
    ("capped exponential backoff and reset step transitions",
      sched_delay (run_sched [] base_em.events) 400 = Some 250 &&
      sched_delay (run_sched [] [EvInclude "a" 100 350 2 10; EvEmit "a" 10]) 10 = Some 100 &&
      sched_delay (run_sched [] [EvInclude "a" 100 350 2 10; EvEmit "a" 10; EvEmit "a" 110]) 110 = Some 200 &&
      sched_delay (run_sched [] [EvInclude "a" 100 350 2 10; EvEmit "a" 10; EvEmit "a" 110; EvReset "a" 120; EvEmit "a" 120]) 120 = Some 100 &&
      sched_delay (run_sched [] [EvInclude "a" 100 200 2 0; EvEmit "a" 0; EvEmit "a" 100]) 100 = Some 200);
    ("terminal phase has no transitions",
      phase_transitions_bp three_caps 3 1 10 20 = [])
  ];
  fixtures = emission_fixtures
}

(* ---- Operation 4: publicationLifecycle (13.3.1-6) ---- *)

(* The stimulus is the independently constructed persisted graph. No
   adapter decides which child is reachable, where policies attach or how
   many roles are available. *)
let pair_of a b = JObj [("tuple",JArr [a;b])]
let id_shape = record_of [("id",text.shape)] []
let group_shape = record_of [("childKind",text.shape);("ordered",boolean.shape);("members",array_of id_shape)] []
let entity_shape = record_of [("id",text.shape);("category",text.shape);("kind",text.shape);("typeId",text.shape);
    ("children",array_of group_shape);("workConfigurations",array_of id_shape)] ["typeId";"workConfigurations"]
let lifecycle_shape = record_of [("roles",array_of text.shape);("dispatchKind",text.shape);
    ("capabilities",array_of (pair_of text.shape cap_codec.shape));
    ("workerAccountCaps",array_of (pair_of text.shape integer.shape));("photosPerWorkerPerEntity",integer.shape)] []
let global_shape = record_of [("configuration_id",text.shape);
    ("views",array_of (record_of [("id",text.shape);("values",array_of id_shape)] []));
    ("kinds",array_of text.shape);("entities",array_of entity_shape);
    ("semanticNames",array_of (pair_of text.shape text.shape));
    ("workConfigurations",array_of (pair_of text.shape lifecycle_shape))] []
let ref_id id = JObj [("id",JStr id)]
let child kind id = JObj [("childKind",JStr kind);("ordered",JBool false);("members",JArr [ref_id id])]
let service_type id kind = JObj [("id",JStr id);("category",JStr "type");("kind",JStr kind);("children",JArr [])]
let entities_of (p:proj_def) =
  let pair id kind type_id has_lifecycle children =
    let vehicle = "veh-" ^ id in
    let ref_field = if has_lifecycle then [("workConfigurations",JArr [ref_id ("pol-" ^ id)])] else [] in
    [JObj (ref_field @ [("id",JStr id);("category",JStr "term");("kind",JStr kind);("typeId",JStr type_id);
         ("children",JArr (child "Vehicle" vehicle :: children))]);
     JObj [("id",JStr vehicle);("category",JStr "term");("kind",JStr "Vehicle");("typeId",JStr "type-veh");("children",JArr [])]] in
  let (subprojects,relations) = match p.p_sub_id with
    | None -> ([],[])
    | Some sid -> (pair sid "Subproject" "type-sub" true [],[child "Subproject" sid]) in
  subprojects @ pair p.p_id "Project" "type-proj" p.p_has_lifecycle relations
let encode_global (projects:list proj_def) =
  let types = [service_type "type-proj" "Project";service_type "type-sub" "Subproject";service_type "type-veh" "Vehicle"] in
  let scopes = entry_scopes projects in
  let lifecycle (p:proj_def) =
    let caps = L.mapi (fun i role -> JArr [JStr role;cap_codec.encode {pc_commit=true;pc_propagate=i=0}]) p.p_roles in
    JArr [JStr ("pol-" ^ p.p_id);JObj [("roles",arr JStr p.p_roles);("capabilities",JArr caps);
      ("dispatchKind",JStr "Vehicle");("workerAccountCaps",arr (fun r -> JArr [JStr r;JInt 2]) p.p_roles);
      ("photosPerWorkerPerEntity",JInt 4)]] in
  JObj [("configuration_id",JStr "pending");("views",JArr [JObj [("id",JStr "dim");("values",JArr [ref_id "v1"])]]);
    ("kinds",arr JStr ["Project";"Subproject";"Vehicle"]);("entities",JArr (types @ L.concatMap entities_of projects));
    ("semanticNames",arr (fun p -> JArr [JStr p.p_id;JStr p.p_label]) scopes);("workConfigurations",arr lifecycle scopes)]
let pce_codec : codec phase_count_entry = {
  shape = record_of [("root",text.shape);("count",integer.shape)] [];
  encode = (fun e -> JObj [("root",JStr e.pc_root);("count",JInt e.pc_count)])
}

let pa_v1 : proj_def = {p_id="proj-a"; p_label="Alpha"; p_roles=["r0";"r1";"r2"]; p_sub_id=Some "sub-a"; p_sub_roles=["r0";"r1"]; p_has_lifecycle=true}
let pb_v1 : proj_def = {p_id="proj-b"; p_label="Beta"; p_roles=["r0";"r1"]; p_sub_id=None; p_sub_roles=[]; p_has_lifecycle=true}
let pb_v2 : proj_def = {pb_v1 with p_label="Beta Updated"}

let base_pub : pub_query = {
  initial_projects=[pa_v1; pb_v1];
  candidate_projects=[pa_v1; pb_v2];
  stale_head_id=false; stale_etag=false; notify_fails=false;
  download_root="proj-a"; query_before_download=false; query_mismatch_cfg=false
}

let pub_fixtures : list (string * pub_query) = [
  ("valid-cas-diff-only-changed-root", base_pub);
  ("download-new-label-preserve-earlier-pin", {base_pub with download_root="proj-b"});
  ("reject-invalid-candidate-no-lifecycle", {base_pub with candidate_projects=[{pa_v1 with p_has_lifecycle=false}]});
  ("reject-duplicate-role", {base_pub with candidate_projects=[{pb_v1 with p_roles=["r0";"r0"]}]});
  ("reject-duplicate-root", {base_pub with candidate_projects=[pb_v1;pb_v2]});
  ("reject-stale-head-id", {base_pub with stale_head_id=true});
  ("reject-stale-etag", {base_pub with stale_etag=true});
  ("retain-commit-on-notify-failure", {base_pub with notify_fails=true});
  ("reject-unknown-download-root", {base_pub with download_root="proj-missing"});
  ("wrong-pin-before-download", {base_pub with query_before_download=true});
  ("nested-lifecycle-policy", {base_pub with candidate_projects=[{pa_v1 with p_sub_roles=["r0"]};pb_v1];download_root="sub-a"});
  ("earlier-owner-pin-survives", {base_pub with candidate_projects=[{pa_v1 with p_sub_roles=["r0"]};pb_v1]});
  ("moved-nested-root", {base_pub with candidate_projects=[{pa_v1 with p_sub_id=Some "sub-new"};pb_v1]});
  ("changed-subtree-prefix-rejected", {base_pub with candidate_projects=[{pa_v1 with p_sub_roles=["r1"]};pb_v1]});
  ("republish-identical-content", {base_pub with candidate_projects=base_pub.initial_projects});
  ("reject-settlement-wrong-config-id", {base_pub with query_mismatch_cfg=true})
]

let wrong_release (_:pub_query) (o:pub_outcome) = {o with result="unavailable"}
let pub_laws : list (clause pub_query pub_outcome) = [
  {requirement=Ears.r_13_3_1;enabled=invalid_candidate;holds=release_law;violate=wrong_release};
  {requirement=Ears.r_13_3_2;enabled=(fun q -> not (invalid_candidate q) && stale q);holds=release_law;
   violate=(fun _ o -> {o with result="validation"})};
  {requirement=Ears.r_13_3_3;enabled=commits;holds=release_law;violate=(fun _ o -> {o with notifications=[]})};
  {requirement=Ears.r_13_3_4;enabled=(fun q -> Some? (selected q));holds=scope_law;
   violate=(fun _ o -> {o with entry=None})};
  {requirement=Ears.r_13_3_5;enabled=(fun _ -> true);holds=pin_law;
   violate=(fun _ o -> {o with retained_counts={pc_root="extra";pc_count=7}::o.retained_counts})};
  {requirement=Ears.r_13_3_6;enabled=(fun q -> None? (selected q) || wrong_lookup q);holds=conflict_law;
   violate=(fun q o -> if wrong_lookup q then {o with mismatch_result=Some "accepted"} else {o with download_result="downloaded"})}
]
let pub_spec : specification pub_query pub_outcome = {
  title = "publicationLifecycle";
  extent = "Configuration candidate preparation, compare-and-swap head publication, sorted affected-root diffing, notification failure tolerance and retention of both previous and current publication pins.";
  input = {
    shape = record_of [("initialProjects",global_shape);("candidateProjects",global_shape);
                       ("staleHeadId",boolean.shape);("staleEtag",boolean.shape);("notifyFails",boolean.shape);
                       ("downloadRoot",text.shape);("queryBeforeDownload",boolean.shape);("queryMismatchCfg",boolean.shape)] [];
    encode = (fun q -> JObj [
      ("initialProjects",encode_global q.initial_projects);
      ("candidateProjects",encode_global q.candidate_projects);
      ("staleHeadId",JBool q.stale_head_id);("staleEtag",JBool q.stale_etag);
      ("notifyFails",JBool q.notify_fails);("downloadRoot",JStr q.download_root);
      ("queryBeforeDownload",JBool q.query_before_download);("queryMismatchCfg",JBool q.query_mismatch_cfg)])
  };
  output = {
    shape=record_of [("result",text.shape);("storedCandidates",integer.shape);("head",text.shape);
      ("versionChanged",boolean.shape);("contentChanged",boolean.shape);
      ("notifications",array_of (array_of text.shape));("issues",array_of text.shape);
      ("publication",nullable text.shape);("runtime",nullable text.shape);("label",nullable text.shape);
      ("downloadResult",text.shape);("entry",nullable text.shape);("entities",array_of text.shape);("roles",array_of text.shape);
      ("retainedCounts",array_of pce_codec.shape);("previousCounts",array_of pce_codec.shape);
      ("mismatchResult",nullable text.shape)] [];
    encode=(fun o -> JObj [
      ("result",JStr o.result);("storedCandidates",JInt o.stored_candidates);("head",JStr o.head);
      ("versionChanged",JBool o.version_changed);("contentChanged",JBool o.content_changed);
      ("notifications",arr (arr JStr) o.notifications);("issues",arr JStr o.issues);
      ("publication",opt_str o.downloaded_publication);("runtime",opt_str o.downloaded_runtime);
      ("label",opt_str o.downloaded_label);
      ("downloadResult",JStr o.download_result);("entry",opt_str o.entry);("entities",arr JStr o.entities);("roles",arr JStr o.roles);
      ("retainedCounts",arr pce_codec.encode o.retained_counts);("previousCounts",arr pce_codec.encode o.previous_counts);
      ("mismatchResult",opt_str o.mismatch_result)])
  };
  valid=pub_valid;answer=pub_witness;unique=pub_unique;
  controls=[
    ("only mutated sibling project notified", (pub_witness base_pub).notifications = [["proj-b"]]);
    ("child lifecycle changes affect both owning project and nested scope",
      affected_roots_of [pa_v1] [{pa_v1 with p_sub_roles=["r0"]}] = ["proj-a";"sub-a"]);
    ("single-role projects are valid while zero-role projects are rejected",
      valid_proj_def {pb_v1 with p_roles=["r0"]} && not (valid_proj_def {pb_v1 with p_roles=[]}) &&
      valid_proj_def {pa_v1 with p_sub_roles=["r0"]} && not (valid_proj_def {pa_v1 with p_sub_roles=[]}));
    ("identical republication updates revision while preserving content and runtime identities",
      (let o = pub_witness {base_pub with candidate_projects=base_pub.initial_projects} in
       o.result = "published" && o.version_changed && not o.content_changed &&
       o.head = "previous" && o.downloaded_publication = Some "candidate" && o.downloaded_runtime = Some "previous"));
    ("notify failure preserves committed head with one issue",
      (pub_witness {base_pub with notify_fails=true}).head = "candidate" &&
      (pub_witness {base_pub with notify_fails=true}).issues = ["configuration-notification"])
  ];
  fixtures = pub_fixtures
}

(* ---- Operation 5: archiveDelivery (13.4.1-3) ---- *)

let node_codec : codec archive_node = {
  shape=record_of [("node",text.shape);("nominal_id",text.shape);("meta_data",
    record_of [("views",array_of text.shape);("location",text.shape);("severity",text.shape)] [])] [];
  encode=(fun n -> JObj [("node",JStr n.node_id);("nominal_id",JStr n.nominal);
    ("meta_data",JObj [("views",arr JStr n.views);("location",JStr "n/a");("severity",JStr n.severity)])])
}
let datum_codec : codec archived_datum = {
  shape=record_of [("id",text.shape);("createdBy",text.shape);("createdAt",text.shape);
    ("witness",text.shape);("note",nullable text.shape);("photos",array_of text.shape);("delta",integer.shape)] [];
  encode=(fun d -> JObj [("id",JStr d.identity);("createdBy",JStr d.author);("createdAt",JStr d.created_at);
    ("witness",JStr d.witness);("note",opt_str d.note);("photos",arr JStr d.photos);("delta",JInt d.delta)])
}
let row_codec : codec snapshot = {
  shape=record_of [("tenant",text.shape);("workflowId",text.shape);("configurationId",text.shape);
    ("publicationId",text.shape);("nodes",array_of node_codec.shape);
    ("relations",array_of (record_of [("parent",text.shape);("child",text.shape)] []));
    ("datums",array_of datum_codec.shape);("holdings",array_of (record_of [("node",text.shape);("datum",text.shape)] []))] [];
  encode=(fun r ->
    let p = r.tree.project in let d = r.tree.dispatch in
    let hold n (v:archived_datum) = JObj [("node",JStr n);("datum",JStr v.identity)] in
    JObj [("tenant",JStr p.node_id);("workflowId",JStr r.tree.workflow);
      ("configurationId",JStr r.pin.runtime);("publicationId",JStr r.pin.publication);
      ("nodes",arr node_codec.encode [p;d]);("relations",JArr [JObj [("parent",JStr p.node_id);("child",JStr d.node_id)]]);
      ("datums",arr datum_codec.encode (r.boundaries @ r.evidence));
      ("holdings",JArr (L.map (hold p.node_id) r.boundaries @ L.map (hold d.node_id) r.evidence))])
}
let arch_step_codec : codec archive_step = {
  shape=record_of [("rows",row_codec.shape);("at",text.shape);("restartAfter",nullable row_codec.shape);("mayRestart",boolean.shape)] [];
  encode=(fun s -> JObj [("rows",row_codec.encode s.rows);("at",JStr (end_time s.rows.boundaries));
    ("restartAfter",(match s.restart_after with None -> JNull | Some pin -> row_codec.encode {s.rows with pin;boundaries=[];evidence=[]}));
    ("mayRestart",JBool s.may_restart)])
}
let entry_shape = nullable (record_of [("completedAt",text.shape);("rows",row_codec.shape)] [])
let archive_entry = function
  | None -> JNull
  | Some c -> JObj [("completedAt",JStr c.completed_at);("rows",row_codec.encode c.content)]
let read_codec : codec archive_read = {
  shape=record_of [("current",row_codec.shape);("active",array_of row_codec.shape);
    ("latest",nullable (record_of [("workflowId",text.shape);("configurationId",text.shape);("completedAt",text.shape)] []));
    ("entries",array_of entry_shape)] [];
  encode=(fun r -> JObj [("current",row_codec.encode r.current);("active",arr row_codec.encode r.active);
    ("latest",(match r.latest with None -> JNull | Some c -> JObj [("workflowId",JStr c.workflow_key);
      ("configurationId",JStr c.runtime_key);("completedAt",JStr c.closed_at)]));
    ("entries",arr archive_entry r.entries)])
}
let route : graph = {workflow="route-a";project={node_id="project-a";nominal="A";views=["north"];severity="low"};
  dispatch={node_id="route-end";nominal="D";views=["north";"inside"];severity="medium"}}
let pin1 = {runtime="runtime-one";publication="published-one"}
let pin2 = {runtime="runtime-two";publication="published-two"}
let boundary (key:string) (at:string) : archived_datum =
  {identity=key;author="workflow@visaris.system";witness="workflow@visaris.system";
   photos=[];note=None;created_at=at;delta=1}
let b1 = boundary "opening-a" "2026-01-01T01:00:00.000Z"
let b2 = boundary "closing-a" "2026-01-01T02:00:00.000Z"
let b3 = boundary "opening-b" "2026-01-01T03:00:00.000Z"
let b4 = boundary "closing-b" "2026-01-01T04:00:00.000Z"
let v1 = {b1 with identity="work-a";author="a";witness="a@example.invalid";created_at="2026-01-01T00:40:00.000Z";
          note=Some "first report";photos=["photo-a";"photo-b"]}
let v2 = {b3 with identity="work-b";author="b";witness="b@example.invalid";created_at="2026-01-01T02:40:00.000Z";
          note=Some "different report";photos=["photo-c"];delta=0}
let open1 : archive_step = {rows={tree=route;pin=pin1;boundaries=[b1];evidence=[v1]};restart_after=None;may_restart=true}
let close1 : archive_step = {open1 with rows={open1.rows with boundaries=[b1;b2]}}
let again = {close1 with restart_after=Some pin2}
let open2 : archive_step = {open1 with rows={tree=route;pin=pin2;boundaries=[b3];evidence=[v2]}}
let close2 : archive_step = {open2 with rows={open2.rows with boundaries=[b3;b4]}}
let repeat_cycle : archive_query = {role_count=2;steps=[open1;again;open2;close2]}
let archive_fixtures : list (string * archive_query) = [
  ("non-terminal-snapshot-unindexed", {role_count=2;steps=[open1]});
  ("terminal-snapshot-indexed", {role_count=2;steps=[close1]});
  ("deterministic-restart-preserves-both-completions", repeat_cycle);
  ("new-cycle-active-keeps-earlier-closure", {role_count=2;steps=[again;open2]});
  ("non-terminal-rejects-rebinding", {role_count=2;steps=[{open1 with restart_after=Some pin2}]});
  ("terminal-restart-denied", {role_count=2;steps=[{again with may_restart=false}]})
]

let bad_read (_:archive_query) (o:archive_outcome) = {o with published_reads=[]}
let archive_laws : list (clause archive_query archive_outcome) = [
  {requirement=Ears.r_13_4_1;enabled=(fun q -> not (has_completion q));holds=recorded;violate=bad_read};
  {requirement=Ears.r_13_4_2;enabled=has_completion;holds=recorded;violate=bad_read};
  {requirement=Ears.r_13_4_3;enabled=wants_restart;holds=restart_history;violate=(fun _ o -> {o with restart_reads=[]})}
]
let archive_spec : specification archive_query archive_outcome = {
  title="archiveDelivery";
  extent="Full active snapshots, timestamp lookup, closure and restart under a retained workflow identity.";
  input={shape=record_of [("roleCount",integer.shape);("steps",array_of arch_step_codec.shape)] [];
    encode=(fun q -> JObj [("roleCount",JInt q.role_count);("steps",arr arch_step_codec.encode q.steps)])};
  output={shape=record_of [("published",array_of read_codec.shape);("restarted",array_of read_codec.shape)] [];
    encode=(fun o -> JObj [("published",arr read_codec.encode o.published_reads);("restarted",arr read_codec.encode o.restart_reads)])};
  valid=archive_valid;answer=archive_witness;unique=archive_unique;
  controls=[
    ("chronological snapshots and only authorised successors",
      L.for_all (fun (_,q) -> legal_steps q.role_count q.steps && chronological_steps q.steps) archive_fixtures &&
      not (chronological_boundaries [b2;b1]) && latest_boundary_time [b2;b1] = b2.created_at &&
      not (legal_steps 2 [close1;open2]) && not (legal_steps 2 [{again with may_restart=false};open2]));
    ("next active occurrence retains exactly the first completed evidence",
      (match (history repeat_cycle).published_reads with
      | [_;_;active;last] ->
        active.active = [open2.rows] && active.entries = [None;Some {completed_at=b2.created_at;content=close1.rows};None] &&
        last.entries = active.entries @ [Some {completed_at=b4.created_at;content=close2.rows}]
      | _ -> false))
  ];fixtures=archive_fixtures
}

(* ---- Operation 6: observationControl (13.5.1-3) ---- *)

let accepted_immediately (xs:list int) = match xs with 204::_ -> true | _ -> false
let asleep (xs:list int) = match xs with 503::_ -> true | _ -> false
let wrong_status (_:list int) (o:control_outcome) = {o with succeeded=not o.succeeded}
let control_laws : list (clause (list int) control_outcome) = [
  {requirement=Ears.r_13_5_1;enabled=accepted_immediately;holds=control_valid;violate=wrong_status};
  {requirement=Ears.r_13_5_2;enabled=asleep;holds=control_valid;violate=(fun _ o -> {o with retry_delays=[]})};
  {requirement=Ears.r_13_5_3;enabled=(fun xs -> not (accepted_immediately xs || asleep xs));
   holds=control_valid;violate=wrong_status}
]
let control_spec : specification (list int) control_outcome = {
  title = "observationControl";
  extent = "WorkflowObservationControl single-attempt success, bounded 3-attempt 503 wake-window retries and immediate failure on other statuses.";
  input = vector integer;
  output = {
    shape = record_of [("succeeded",boolean.shape);("attempts",integer.shape);("retryDelays",array_of integer.shape)] [];
    encode = (fun o -> JObj [("succeeded",JBool o.succeeded);("attempts",JInt o.attempts);("retryDelays",arr JInt o.retry_delays)])
  };
  valid = control_valid; answer = control_witness; unique = control_unique;
  controls = [
    ("empty response stream defaults to 500 failure",
      reachable_status 3 [] = 500);
    ("three 503 responses tolerated without throwing",
      (control_witness [503;503;503]).succeeded && (control_witness [503;503;503]).attempts = 3);
    ("non-503 after 503 stops retrying immediately",
      not (control_witness [503;500;204]).succeeded && (control_witness [503;500;204]).attempts = 2)
  ];
  fixtures = [
    ("immediate-204", [204]);
    ("wake-on-second", [503;204]);
    ("wake-on-third", [503;503;204]);
    ("asleep-exhausts-window-tolerated", [503;503;503]);
    ("fail-fast-500", [500;204]);
    ("fail-fast-400", [400]);
    ("response-source-exhausted", [503]);
    ("fail-after-one-503", [503;500;204])
  ]
}

let emission_complete (x:emission_query) (o:emission_outcome) : Lemma
  (requires (clauses_hold emission_laws x o)) (ensures (emission_valid x o)) =
  if no_loss x then no_loss_repair x;
  expand_tests emission_laws x o
let emission_consistent (x:emission_query) : Lemma
  (ensures (clauses_hold emission_laws x (emission_witness x))) =
  if no_loss x then no_loss_repair x;
  expand_tests emission_laws x (emission_witness x)
let archive_complete (x:archive_query) (o:archive_outcome) : Lemma
  (requires (clauses_hold archive_laws x o)) (ensures (archive_valid x o)) =
  assert (clauses_hold archive_laws x o ==> archive_valid x o) by
    (T.norm [iota;zeta;delta_only [`%archive_laws;`%archive_valid;`%clauses_hold;`%enabled_test;`%clause_tests;`%L.for_all;`%L.map]];
     T.smt ())
let archive_consistent (x:archive_query) : Lemma
  (ensures (clauses_hold archive_laws x (archive_witness x))) =
  expand_tests archive_laws x (archive_witness x)

let gateway_complete (x:gateway_request) (o:gateway_outcome) : Lemma
  (requires (clauses_hold gateway_laws x o)) (ensures (gateway_valid x o)) =
  assert (clauses_hold gateway_laws x o ==> gateway_valid x o) by
    (T.norm [iota;zeta;delta_only [`%gateway_laws;`%gateway_valid;`%authenticate;`%clauses_hold;`%enabled_test;`%clause_tests;`%L.for_all;`%L.map]];
     T.smt ())
let gateway_consistent (x:gateway_request) : Lemma
  (ensures (clauses_hold gateway_laws x (gateway_witness x))) =
  expand_tests gateway_laws x (gateway_witness x)
let control_complete (x:list int) (o:control_outcome) : Lemma
  (requires (clauses_hold control_laws x o)) (ensures (control_valid x o)) =
  assert (clauses_hold control_laws x o ==> control_valid x o) by
    (T.norm [iota;zeta;delta_only [`%control_laws;`%clauses_hold;`%enabled_test;`%clause_tests;`%L.for_all;`%L.map]];
     T.smt ())
let control_consistent (x:list int) : Lemma
  (ensures (clauses_hold control_laws x (control_witness x))) =
  expand_tests control_laws x (control_witness x)
let pub_complete (x:pub_query) (o:pub_outcome) : Lemma
  (requires (clauses_hold pub_laws x o)) (ensures (pub_valid x o)) =
  assert (clauses_hold pub_laws x o ==> pub_valid x o) by
    (T.norm [iota;zeta;delta_only [`%pub_laws;`%pub_valid;`%conflict_law;`%commits;`%clauses_hold;`%enabled_test;`%clause_tests;`%L.for_all;`%L.map]];
     T.smt ())
let pub_consistent (x:pub_query) : Lemma
  (ensures (clauses_hold pub_laws x (pub_witness x))) =
  expand_tests pub_laws x (pub_witness x)
(* Admin delivery verifies retrievable bytes and 300s read-only link lifetime
   without imposing private storage key paths. *)
type delivery = {project_id:string;administered:string;requested_at:string;photos:list (list string)}
type links = {status:int;issued_count:int;lifetimes:list int;workflow:option string;at:option string;
              archive_ok:bool;config_ok:bool;evidence:list string}
let delivery_base = {project_id=route.project.node_id;administered=route.project.node_id;
                     requested_at=b2.created_at;photos=[["a";"b"];["b";"c"]]}
let authorised (q:delivery) = q.project_id=q.administered
let present (q:delivery) = q.project_id=route.project.node_id && q.requested_at=b2.created_at
let allowed (q:delivery) = authorised q && present q
let photos_of (q:delivery) = sort_strings (dedup_s (L.concatMap (fun xs -> xs) q.photos))
let expected_issued (q:delivery) = 2 + L.length (photos_of q)
let delivered (q:delivery) (o:links) =
  o.status=200 && o.issued_count=expected_issued q && o.lifetimes=[300] &&
  o.workflow=Some route.workflow && o.at=Some q.requested_at &&
  o.archive_ok && o.config_ok && o.evidence=photos_of q
let withheld (q:delivery) (o:links) =
  o.status=(if authorised q then 404 else 403) && o.issued_count=0 && o.lifetimes=[] &&
  o.workflow=None && o.at=None && not o.archive_ok && not o.config_ok && o.evidence=[]
let delivery_valid (q:delivery) (o:links) = if allowed q then delivered q o else withheld q o
let delivery_witness (q:delivery) : o:links{delivery_valid q o} =
  if allowed q then {status=200;issued_count=expected_issued q;lifetimes=[300];
    workflow=Some route.workflow;at=Some b2.created_at;archive_ok=true;config_ok=true;evidence=photos_of q}
  else {status=(if authorised q then 404 else 403);issued_count=0;lifetimes=[];
        workflow=None;at=None;archive_ok=false;config_ok=false;evidence=[]}
let delivery_unique (q:delivery) (a b:links) :
  Lemma (requires (delivery_valid q a /\ delivery_valid q b)) (ensures (a == b)) = ()
let delivery_laws : list (clause delivery links) = [
  {requirement=Ears.r_13_8_1;enabled=allowed;holds=delivered;violate=(fun _ o -> {o with archive_ok=false})};
  {requirement=Ears.r_13_8_2;enabled=(fun q -> not (allowed q));holds=withheld;violate=(fun _ o -> {o with issued_count=1})}]
let delivery_spec : specification delivery links = {
  title="archiveLinks";extent="Authorised archive, pinned configuration and deduplicated evidence links with retrievable bytes and a five-minute lifetime.";
  input={shape=record_of [("rows",row_codec.shape);("project",text.shape);("administered",text.shape);("at",text.shape)] [];
    encode=(fun q ->
      let data = L.mapi (fun i photos -> {v1 with identity="report-" ^ string_of_int i;photos}) q.photos in
      JObj [("rows",row_codec.encode {close1.rows with evidence=data});("project",JStr q.project_id);
        ("administered",JStr q.administered);("at",JStr q.requested_at)])};
  output={shape=record_of [("status",integer.shape);("issuedCount",integer.shape);("lifetimes",array_of integer.shape);
      ("workflow",nullable text.shape);("at",nullable text.shape);
      ("archiveReadable",boolean.shape);("configReadable",boolean.shape);("evidence",array_of text.shape)] [];
    encode=(fun o -> JObj [("status",JInt o.status);("issuedCount",JInt o.issued_count);("lifetimes",arr JInt o.lifetimes);
      ("workflow",opt_str o.workflow);("at",opt_str o.at);
      ("archiveReadable",JBool o.archive_ok);("configReadable",JBool o.config_ok);("evidence",arr JStr o.evidence)])};
  valid=delivery_valid;answer=delivery_witness;unique=delivery_unique;
  controls=[("shared evidence is issued once",expected_issued delivery_base=5)];
  fixtures=[("shared-images",delivery_base);("no-images",{delivery_base with photos=[]});
    ("missing-authority",{delivery_base with administered="south"});
    ("wrong-project",{delivery_base with administered="south";project_id="south"});
    ("wrong-time",{delivery_base with requested_at=b3.created_at})]}

(* Locally known identifiers are opaque 64-digit hexadecimal strings. *)
type local_id = | Known : n:nat{n<1000} -> local_id | Malformed
let local_key (id:local_id) = match id with
  | Malformed -> "bad"
  | Known n -> let digits = string_of_int n in
    FStar.String.make (if n<10 then 63 else if n<100 then 62 else 61) '0' ^ digits
let rec bounded (left:nat) (seen:list local_id) (xs:list local_id) : Tot (list local_id) (decreases xs) =
  match xs with
  | [] -> []
  | id::tl -> if left=0 then [] else if id=Malformed || L.mem id seen then bounded left seen tl
    else id::bounded (left-1) (id::seen) tl
type attribution = {key:string;creator:string;attested:bool;held:bool}
type history_request = {person:string;works:list attribution;local:list local_id;completed:list local_id;restarted:list local_id}
type report = {direct:list (list string);other:list (list string);foreign:list (list string);closures:list Leases.closure}
let contributed (q:history_request) = sort_strings (L.map (fun w -> w.key)
  (L.filter (fun w -> w.held && (w.creator=q.person || w.attested)) q.works))
let closure_for (id:local_id) : Leases.closure = {workflow=local_key id;configuration=pin1.runtime;completed_at=b2.created_at}
let newest (q:history_request) (id:local_id) : Leases.closure = if L.mem id q.restarted
  then {workflow=local_key id;configuration=pin2.runtime;completed_at=b4.created_at } else closure_for id
let closures_for (q:history_request) = L.map (newest q) (L.filter (fun k -> L.mem k q.completed) (bounded 64 [] q.local))
let addressed (q:history_request) (o:report) = o.direct=[contributed q] && o.other=[] && o.foreign=[]
let closures_match (q:history_request) (o:report) = o.closures=closures_for q
let history_valid (q:history_request) (o:report) = addressed q o && closures_match q o
let history_witness (q:history_request) : o:report{history_valid q o} =
  {direct=[contributed q];other=[];foreign=[];closures=closures_for q}
let history_unique (q:history_request) (a b:report) :
  Lemma (requires (history_valid q a /\ history_valid q b)) (ensures (a == b)) = ()
let wrong_closures (_:history_request) (o:report) = {o with closures=closure_for (Known 9)::o.closures}
let history_laws : list (clause history_request report) = [
  {requirement=Ears.r_13_8_3;enabled=(fun _ -> true);holds=addressed;violate=(fun _ o -> {o with other=o.direct})};
  {requirement=Ears.r_13_8_4;enabled=(fun q -> q.local<>[]);holds=closures_match;violate=wrong_closures};
  {requirement=Ears.r_13_8_5;enabled=(fun q -> q.local=[]);holds=closures_match;violate=wrong_closures}]
let rec keys_up_to (n:nat{n<1000}) : Tot (list local_id) (decreases n) =
  if n=0 then [] else keys_up_to (n-1) @ [Known n]
let mine = {key="author";creator="alice";held=true;attested=false}
let prior_work = {person="alice";works=[{mine with key="witness";creator="bob";attested=true};mine;
    {mine with key="unheld";held=false};{mine with key="unrelated";creator="bob"}];
    local=[];completed=[Known 1;Known 64;Known 65];restarted=[Known 1]}
let work_shape = record_of [("workflowId",text.shape);("holdings",array_of (record_of [("datum",text.shape);("node",text.shape)] []));
    ("datums",array_of datum_codec.shape)] []
let active_work (person:string) (w:attribution) = JObj [("workflowId",JStr w.key);
   ("holdings",JArr (if w.held then [JObj [("node",JStr "dispatch");("datum",JStr w.key)]] else []));
   ("datums",JArr [datum_codec.encode {v1 with author=w.creator;identity=w.key;
      witness=(if w.attested then person ^ "@EXAMPLE.INVALID" else person ^ "-other@example.invalid")}])]
let completion_trace (q:history_request) (k:local_id) =
  let at_id (step:archive_step) = {step with rows={step.rows with tree={route with workflow=local_key k}}} in
  if L.mem k q.restarted then [at_id again;at_id close2] else [at_id close1]
let history_spec : specification history_request report = {
  title="workHistory";extent="Held contributions and bounded local closure requests over isolated worker leases.";
  input={shape=record_of [("subject",text.shape);("works",array_of work_shape);("local",array_of text.shape);
    ("completed",array_of arch_step_codec.shape);("project",text.shape)] [];
    encode=(fun q -> JObj [("subject",JStr q.person);("works",arr (active_work q.person) q.works);("project",JStr route.project.node_id);("local",arr JStr (L.map local_key q.local));
      ("completed",arr arch_step_codec.encode (L.concatMap (completion_trace q) q.completed))])};
  output={shape=record_of [("direct",array_of (array_of text.shape));("other",array_of (array_of text.shape));
    ("foreign",array_of (array_of text.shape));("closures",array_of Leases.closure_codec.shape)] [];
    encode=(fun o -> JObj [("direct",arr (arr JStr) o.direct);("other",arr (arr JStr) o.other);
      ("foreign",arr (arr JStr) o.foreign);("closures",arr Leases.closure_codec.encode o.closures)])};
  valid=history_valid;answer=history_witness;unique=history_unique;
  controls=[("duplicates do not consume the limit",bounded 2 [] [Malformed;Known 2;Known 2;Known 1]=[Known 2;Known 1])];
  fixtures=[("held-author-and-witness",prior_work);("empty-history",{prior_work with works=[]});
    ("local-order",{prior_work with local=[Known 65;Known 2;Known 1;Known 65]});
    ("invalid-only",{prior_work with local=[Malformed]});
    ("different-worker",{prior_work with person="casey";local=[Known 1]});
    ("first-sixty-four",{prior_work with local=Malformed::Known 1::keys_up_to 65})]}

type grant = {member:string;tenant:string;role:option int}
let grant_codec : codec grant = {
  shape=record_of [("subject",text.shape);("tenant",text.shape);("kind",text.shape);("roleIndex",integer.shape)] ["roleIndex"];
  encode=(fun m -> JObj ([("subject",JStr m.member);("tenant",JStr m.tenant);
    ("kind",JStr (if Some? m.role then "worker" else "administrator"))] @
    (match m.role with None -> [] | Some i -> [("roleIndex",JInt i)])))}
type account_query = {subject_id:string;admin:bool;memberships:list grant}
type profile = {sub:string;issuer:string;email:string;display_name:string;kind:string;grants:list grant}
let owns (q:account_query) = L.filter (fun m -> m.member=q.subject_id) q.memberships
let entitled (q:account_query) = owns q <> []
let mine_profile (q:account_query) (o:option profile) = match o with
  | None -> false
  | Some a -> a.sub=q.subject_id && a.issuer="issuer-a" && a.email=q.subject_id ^ "@example.invalid" &&
    a.display_name=q.subject_id && a.kind=(if q.admin then "administrator" else "worker") && a.grants=owns q
let account_valid (q:account_query) (o:option profile) = if entitled q then mine_profile q o else o=None
let account_witness (q:account_query) : o:option profile{account_valid q o} =
  if entitled q then Some {sub=q.subject_id;issuer="issuer-a";email=q.subject_id ^ "@example.invalid";display_name=q.subject_id;
    kind=(if q.admin then "administrator" else "worker");grants=owns q} else None
let account_unique (q:account_query) (a b:option profile) :
  Lemma (requires (account_valid q a /\ account_valid q b)) (ensures (a == b)) =
  match a,b with Some _, Some _ -> () | _ -> ()
let north = {member="amy";tenant="north";role=Some 0}
let south = {north with tenant="south";role=Some 1}
let another = {north with member="beck"}
let worker = {subject_id="amy";admin=false;memberships=[north;another;south]}
let account_laws : list (clause account_query (option profile)) = [
  {requirement=Ears.r_13_9_1;enabled=entitled;holds=mine_profile;violate=(fun _ _ -> None)};
  {requirement=Ears.r_13_9_4;enabled=(fun q -> not (entitled q));holds=(fun _ o -> o=None);
    violate=(fun _ _ -> account_witness worker)}]
let account_spec : specification account_query (option profile) = {
  title="currentAccount";extent="Authenticated account profile, project memberships and rejection of accounts without grants.";
  input={shape=record_of [("subject",text.shape);("administrator",boolean.shape);("memberships",array_of grant_codec.shape)] [];
    encode=(fun q -> JObj [("subject",JStr q.subject_id);("administrator",JBool q.admin);
      ("memberships",arr grant_codec.encode q.memberships)])};
  output={shape=nullable (record_of [("subject",text.shape);("issuer",text.shape);("email",text.shape);("displayName",text.shape);
    ("authority",record_of [("kind",text.shape);("memberships",array_of grant_codec.shape)] [])] []);
    encode=(function None -> JNull | Some p -> JObj [("subject",JStr p.sub);("issuer",JStr p.issuer);
      ("email",JStr p.email);("displayName",JStr p.display_name);
      ("authority",JObj [("kind",JStr p.kind);("memberships",arr grant_codec.encode p.grants)])])};
  valid=account_valid;answer=account_witness;unique=account_unique;
  controls=[("isolate the authenticated subject",owns worker=[north;south])];
  fixtures=[("worker-grants",worker);("different-subject",{worker with subject_id="beck"});
    ("administrator",{worker with admin=true;memberships=[{south with role=None}]});
    ("only-foreign-grant",{worker with memberships=[another]});("empty-administrator",{worker with admin=true;memberships=[]})]}

type assignment = {workers:list grant;limits:list nat;desired:grant;move:bool;follow_up:option grant}
type outcome = {admission:option grant;follow_up_admission:option grant;stored:list grant}
let same_user (m n:grant) = m.member=n.member && m.tenant=n.tenant
let occupied_in (ws:list grant) (target:grant) = L.length (L.filter (fun m -> m.tenant=target.tenant &&
  m.role=target.role && not (same_user m target)) ws)
let occupied (q:assignment) = occupied_in q.workers q.desired
let fits_in (ws:list grant) (limits:list nat) (target:grant) = match target.role with
  | Some i -> i>=0 && i<L.length limits && occupied_in ws target < L.index limits i
  | _ -> false
let place (q:assignment) = fits_in q.workers q.limits q.desired
let first_allocations (q:assignment) =
  if not (place q) then q.workers
  else if q.move then L.map (fun m -> if same_user m q.desired then q.desired else m) q.workers
  else q.workers @ [q.desired]
let follow_up_result (q:assignment) : option grant & list grant =
  let after1 = first_allocations q in
  match q.follow_up with
  | None -> (None, after1)
  | Some next ->
    if fits_in after1 q.limits next then (Some next, after1 @ [next])
    else (None, after1)
let admits (q:assignment) (o:outcome) =
  let fu, st = follow_up_result q in
  o.admission=Some q.desired && o.follow_up_admission=fu && o.stored=st
let denied (q:assignment) (o:outcome) =
  let fu, st = follow_up_result q in
  o.admission=None && o.follow_up_admission=fu && o.stored=st
let cap_valid (q:assignment) (o:outcome) = if place q then admits q o else denied q o
let cap_witness (q:assignment) : o:outcome{cap_valid q o} =
  let fu, st = follow_up_result q in
  if place q then {admission=Some q.desired;follow_up_admission=fu;stored=st}
  else {admission=None;follow_up_admission=fu;stored=st}
let cap_unique (q:assignment) (a b:outcome) :
  Lemma (requires (cap_valid q a /\ cap_valid q b)) (ensures (a == b)) = ()
let cap_laws : list (clause assignment outcome) = [
  {requirement=Ears.r_13_9_2;enabled=place;holds=admits;violate=(fun _ o -> {o with admission=None})};
  {requirement=Ears.r_13_9_3;enabled=(fun q -> not (place q));holds=denied;
    violate=(fun q o -> {o with stored=q.desired::o.stored})}]
let create = {workers=[north;south];limits=[1;2];desired=another;move=false;follow_up=None}
let transfer = {create with move=true;desired={north with role=Some 1}}
let cap_spec : specification assignment outcome = {
  title="workerCapacity";extent="Creation and reassignment consume only a place in the requested project and stage, releasing vacated slots.";
  input={shape=record_of [("workers",array_of grant_codec.shape);("limits",array_of integer.shape);
      ("desired",grant_codec.shape);("move",boolean.shape);("followUp",nullable grant_codec.shape)] [];
    encode=(fun q -> JObj [("workers",arr grant_codec.encode q.workers);("limits",arr (fun (n:nat) -> JInt n) q.limits);
      ("desired",grant_codec.encode q.desired);("move",JBool q.move);
      ("followUp",(match q.follow_up with None -> JNull | Some g -> grant_codec.encode g))])};
  output={shape=record_of [("admission",nullable grant_codec.shape);("followUpAdmission",nullable grant_codec.shape);
      ("stored",array_of grant_codec.shape)] [];
    encode=(fun o -> JObj [("admission",(match o.admission with None -> JNull | Some m -> grant_codec.encode m));
      ("followUpAdmission",(match o.follow_up_admission with None -> JNull | Some m -> grant_codec.encode m));
      ("stored",arr grant_codec.encode o.stored)])};
  valid=cap_valid;answer=cap_witness;unique=cap_unique;
  controls=[
    ("other project and stage are independent",occupied transfer=0 && occupied create=1);
    ("reassignment releases vacated stage slot for a subsequent worker",
      (cap_witness {transfer with follow_up=Some another}).follow_up_admission = Some another)];
  fixtures=[("full-stage",create);("zero-cap",{create with workers=[];limits=[0;1]});
    ("second-slot",{create with limits=[2;1]});("other-stage",{create with desired={another with role=Some 1}});
    ("reassign",transfer);("reassign-vacates-slot",{transfer with follow_up=Some another});
    ("same-role",{transfer with desired=north});
    ("reassign-zero",{transfer with limits=[1;0]});
    ("reassign-full",{transfer with workers=[north;{another with role=Some 1}];limits=[1;1]})]}

let cap_complete (x:assignment) (o:outcome) : Lemma
  (requires (clauses_hold cap_laws x o)) (ensures (cap_valid x o)) =
  assert (clauses_hold cap_laws x o ==> cap_valid x o) by
    (T.norm [iota;zeta;delta_only [`%cap_laws;`%cap_valid;`%clauses_hold;`%enabled_test;`%clause_tests;`%L.for_all;`%L.map]];
     T.smt ())
let cap_consistent (x:assignment) : Lemma
  (ensures (clauses_hold cap_laws x (cap_witness x))) =
  expand_tests cap_laws x (cap_witness x)

let account_complete (x:account_query) (o:(option profile)) : Lemma
  (requires (clauses_hold account_laws x o)) (ensures (account_valid x o)) =
  assert (clauses_hold account_laws x o ==> account_valid x o) by
    (T.norm [iota;zeta;delta_only [`%account_laws;`%account_valid;`%clauses_hold;`%enabled_test;`%clause_tests;`%L.for_all;`%L.map]];
     T.smt ())
let account_consistent (x:account_query) : Lemma
  (ensures (clauses_hold account_laws x (account_witness x))) =
  expand_tests account_laws x (account_witness x)

let history_complete (x:history_request) (o:report) : Lemma
  (requires (clauses_hold history_laws x o)) (ensures (history_valid x o)) =
  assert (clauses_hold history_laws x o ==> history_valid x o) by
    (T.norm [iota;zeta;delta_only [`%history_laws;`%history_valid;`%clauses_hold;`%enabled_test;`%clause_tests;`%L.for_all;`%L.map]];
     T.smt ())
let history_consistent (x:history_request) : Lemma
  (ensures (clauses_hold history_laws x (history_witness x))) =
  expand_tests history_laws x (history_witness x)

let delivery_complete (x:delivery) (o:links) : Lemma
  (requires (clauses_hold delivery_laws x o)) (ensures (delivery_valid x o)) =
  assert (clauses_hold delivery_laws x o ==> delivery_valid x o) by
    (T.norm [iota;zeta;delta_only [`%delivery_laws;`%delivery_valid;`%clauses_hold;`%enabled_test;`%clause_tests;`%L.for_all;`%L.map]];
     T.smt ())
let delivery_consistent (x:delivery) : Lemma
  (ensures (clauses_hold delivery_laws x (delivery_witness x))) =
  expand_tests delivery_laws x (delivery_witness x)

let pagination_consistent (x:pagination_query) : Lemma
  (ensures (clauses_hold pagination_laws x (pagination_witness x))) =
  expand_tests pagination_laws x (pagination_witness x)

let operations = [
  distinguish delivery_spec delivery_laws delivery_complete delivery_consistent;
  distinguish history_spec history_laws history_complete history_consistent;
  distinguish account_spec account_laws account_complete account_consistent;
  distinguish cap_spec cap_laws cap_complete cap_consistent;
  distinguish gateway_spec gateway_laws gateway_complete gateway_consistent;
  distinguish pagination_spec pagination_laws (fun q o -> ()) pagination_consistent;
  distinguish emission_spec emission_laws emission_complete emission_consistent;
  distinguish pub_spec pub_laws pub_complete pub_consistent;
  distinguish archive_spec archive_laws archive_complete archive_consistent;
  distinguish control_spec control_laws control_complete control_consistent
] @ Leases.operations @ Streams.operations
