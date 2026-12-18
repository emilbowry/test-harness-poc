module Registration
open Conformance
module L = FStar.List.Tot

type reply = { status:nat; same_id:bool; offset:int; held:bool }
type token = { text_value:string; production:bool }
type event = | Activate : string -> event | Receive : token -> reply -> event | Failure
           | Probe : nat -> event | Release | Restart
type history = { sequence:nat; events:list event }
type sent = { subject:string; device:token }
type state = { owner:string; current:option token; requests:list sent; authorized:option (nat * string);
               waiting:option (nat * string); probes:list (list string); budget:int }
type trace = { owners:list string; installation_ids:list string; tokens:list string; environments:list string;
               order:list string; within_limit:list bool; observed:list (list string) }

let maximum = 9007199254740991
let installation = "00000000-0000-4000-8000-000000000041"
let ok = {status=200;same_id=true;offset=0;held=false}
let environment (x:token) = if x.production then "production" else "sandbox"
let declined (r:reply) = r.status <> 200 || not r.same_id || r.offset <> 0
let initial (x:history) = {owner="";current=None;requests=[];authorized=None;waiting=None;probes=[];
                          budget=maximum-x.sequence}
let send (s:state) (r:reply) =
  match s.current with
  | None -> s
  | Some t ->
      if s.owner = "" || s.budget <= 0 then s else
      let index = L.length s.requests in
      let ticket = if declined r then None else Some (index,s.owner) in
      {s with requests=s.requests @ [{subject=s.owner;device=t}];budget=s.budget-1;
              authorized=(if r.held then None else ticket);waiting=(if r.held then ticket else None)}
let transition (s:state) = function
  | Activate id -> send {s with owner=id;waiting=None} ok
  | Receive item r -> send {s with current=Some item} r
  | Failure -> s
  | Probe n ->
    let allowed = s.authorized = Some (n,s.owner) && s.owner <> "" in
    {s with probes=s.probes @ [if allowed then ["Blue"] else []]}
  | Release -> (match s.waiting with None -> s | Some n -> {s with authorized=Some n;waiting=None})
  | Restart -> {s with current=None;owner="";waiting=None}
let rec token_replaced (active:bool) (has_token:bool) (es:list event) : Tot bool (decreases es) =
  match es with
  | [] -> false
  | Activate id :: rest -> token_replaced (id <> "") has_token rest
  | Receive _ _ :: rest -> (active && has_token) || token_replaced active true rest
  | Restart :: rest -> token_replaced false false rest
  | _ :: rest -> token_replaced active has_token rest
let run (x:history) = L.fold_left transition (initial x) x.events
let sent_to (x:history) = (run x).requests
let deferred (x:history) = sent_to x = []
let replacing (x:history) = token_replaced false false x.events
let interrupted (x:history) = L.mem Restart x.events
let failed (x:history) = L.mem Failure x.events
let conforming (x:history) (o:trace) =
  let requests = sent_to x in
  o.owners = L.map (fun q -> "Bearer " ^ q.subject) requests &&
  o.tokens = L.map (fun q -> q.device.text_value) requests &&
  o.environments = L.map (fun q -> environment q.device) requests &&
  o.installation_ids = L.map (fun _ -> installation) requests &&
  o.order = L.map (fun _ -> "greater") requests &&
  o.within_limit = L.map (fun _ -> true) requests &&
  o.observed = (run x).probes
let observe (x:history) : o:trace{conforming x o} =
  let s = run x in
  {owners=L.map (fun q -> "Bearer " ^ q.subject) s.requests;tokens=L.map (fun q -> q.device.text_value) s.requests;
   environments=L.map (fun q -> environment q.device) s.requests;
   installation_ids=L.map (fun _ -> installation) s.requests;order=L.map (fun _ -> "greater") s.requests;
   within_limit=L.map (fun _ -> true) s.requests;observed=s.probes}
let unique (x:history) (y z:trace)
  : Lemma (requires (conforming x y /\ conforming x z)) (ensures y == z) = ()

let token0 = {text_value="00ab0f";production=false}
let token1 = {text_value="ff10";production=false}
let first = Receive token0 ok
let second = Receive token1 ok
let held = Receive token0 {ok with held=true}
let start = Activate "inez"
let from (n:nat) (es:list event) = {sequence=n;events=start::es}
let trace_from (es:list event) = from 41 es
let attempt (r:reply) = trace_from [Receive token0 r;Probe 0]
let fresh = attempt ok
let restart = trace_from [Receive token0 {ok with status=0};Probe 0;Restart;start;second;Probe 1]
let replaced = trace_from [held;Probe 0;second;Release;Probe 0;Probe 1]
let renewal = trace_from [first;Probe 0;second;Probe 0;Probe 1]
let steps (e:event) =
  let (cmd,value,p,index,r) = match e with
    | Activate who -> "activate",who,false,0,ok
    | Receive t r -> "receive",t.text_value,t.production,0,r
    | Failure -> "failure","",false,0,ok
    | Restart -> "restart","",false,0,ok
    | Probe i -> "probe","",false,i,ok
    | Release -> "release","",false,0,ok in
  JObj [("command",JStr cmd);("value",JStr value);("production",JBool p);("index",JInt index);
      ("status",JInt r.status);("sameID",JBool r.same_id);("offset",JInt r.offset);("held",JBool r.held)]
let strings = array_of text.shape
let spec : specification history trace = {
  title="registration";extent="Ordered account, token, acknowledgement, restart and notification events at the registration boundary";
  input={shape=record_of [("sequence",integer.shape);("events",array_of (record_of [
      ("command",text.shape);("value",text.shape);("production",boolean.shape);("index",integer.shape);
      ("status",integer.shape);("sameID",boolean.shape);("offset",integer.shape);("held",boolean.shape)] []))] [];
    encode=(fun x -> JObj [("sequence",JInt x.sequence);("events",arr steps x.events)])};
  output={shape=record_of [("owners",strings);("installationIDs",strings);("tokens",strings);
     ("environments",strings);("order",strings);("withinLimit",array_of boolean.shape);("observed",array_of strings)] [];
    encode=(fun o -> JObj [("owners",arr JStr o.owners);("installationIDs",arr JStr o.installation_ids);
      ("tokens",arr JStr o.tokens);("environments",arr JStr o.environments);("order",arr JStr o.order);
      ("withinLimit",arr JBool o.within_limit);("observed",arr (arr JStr) o.observed)])};
  valid=conforming;answer=observe;unique=unique;
  fixtures=[
    ("noToken",trace_from []);("failure",trace_from [Failure]);("sandbox",fresh);
    ("production",trace_from [Receive {token0 with production=true} ok;Probe 0]);
    ("rejected",attempt {ok with status=201});("wrongId",attempt {ok with same_id=false});
    ("wrongSequence",attempt {ok with offset=(-1)});("replaced",replaced);("restart",restart);
    ("renew",renewal);("last",from (maximum-1) [first;second;Probe 0]);
    ("exhausted",from maximum [first;second]);
    ("switched",trace_from [held;Activate "sam";Release;Probe 0;Probe 1])];
  controls=[
    ("a successful body cannot excuse HTTP 201",not (conforming (attempt {ok with status=201}) (observe fresh)));
    ("old then new registrations are independently probed",(observe renewal).observed = [["Blue"];[];["Blue"]]);
    ("a repeated sequence invalidates the restart",not (conforming restart {(observe restart) with order=["greater";"equal"]}));
    ("a stale reply cannot authorise the old token",(observe replaced).observed = [[];[];["Blue"]])
  ]
}
let limited (x:history) = x.sequence >= maximum-1
let no_call (x:history) = deferred x && not (limited x)
let extra (_:history) (o:trace) = {o with owners="other"::o.owners}
let laws : list (clause history trace) = [
  {requirement=Ears.r_9_4_1;enabled=(fun x -> no_call x && failed x);holds=conforming;violate=extra};
  {requirement=Ears.r_9_4_2;enabled=(fun x -> no_call x && not (failed x));holds=conforming;violate=extra};
  {requirement=Ears.r_9_4_3;enabled=replacing;
   holds=(fun x o -> o.tokens = L.map (fun q -> q.device.text_value) (sent_to x));
   violate=(fun _ o -> {o with tokens="old"::o.tokens})};
  {requirement=Ears.r_9_4_4;enabled=(fun x -> not (deferred x) && interrupted x);
   holds=(fun x o -> o.order = L.map (fun _ -> "greater") (sent_to x));
   violate=(fun _ o -> {o with order="equal"::o.order})};
  {requirement=Ears.r_9_4_5;enabled=limited;
   holds=(fun x o -> if deferred x then conforming x o else o.within_limit = L.map (fun _ -> true) (sent_to x));
   violate=(fun _ o -> {o with within_limit=false::o.within_limit})};
  {requirement=Ears.r_9_4_6;enabled=(fun x -> not (deferred x));
   holds=(fun x o -> let qs = sent_to x in
     o.owners = L.map (fun q -> "Bearer " ^ q.subject) qs &&
     o.installation_ids = L.map (fun _ -> installation) qs &&
     o.environments = L.map (fun q -> environment q.device) qs &&
     (replacing x || o.tokens = L.map (fun q -> q.device.text_value) qs) &&
     (interrupted x || o.order = L.map (fun _ -> "greater") qs) &&
     (limited x || o.within_limit = L.map (fun _ -> true) qs));violate=extra};
  {requirement=Ears.r_9_4_7;enabled=(fun x -> not (deferred x));
   holds=(fun x o -> o.observed = (run x).probes);violate=(fun _ o -> {o with observed=[]::o.observed})}]
module T = FStar.Tactics
let complete (x:history) (v:trace) : Lemma (requires (clauses_hold laws x v)) (ensures (conforming x v)) =
  expand_tests laws x v;
  assert (each_test laws x v ==> conforming x v) by
    (T.norm [iota;zeta;delta_only [`%laws;`%conforming;`%no_call;`%sent_to;`%each_test;`%enabled_test]];
     T.smt ()); ()
let consistent (x:history) : Lemma (ensures (clauses_hold laws x (observe x))) =
  expand_tests laws x (observe x);
  assert (each_test laws x (observe x)) by
    (T.norm [iota;zeta;delta_only [`%laws;`%conforming;`%no_call;`%sent_to;`%each_test;`%enabled_test]];
     T.smt ())
let operation = distinguish spec laws complete consistent
