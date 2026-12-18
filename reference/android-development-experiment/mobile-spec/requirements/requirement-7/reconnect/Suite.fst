module Suite

open Conformance
open Reconnect
module L = FStar.List.Tot
module S = FStar.String

(* A line fragment is a nonempty payload segment containing no line breaks.
   Forbidding line breaks makes the wire chunk encoding injective, so identical
   transport chunks always determine identical expected payload sequences.
   Empty lines denote a heartbeat, never a workflow observation. *)
let no_break (s:string) =
  not (L.mem '\n' (S.list_of_string s)) && not (L.mem '\r' (S.list_of_string s))
type fragment = s:string{s <> "" /\ no_break s}
type frame = | Heartbeat | Whole : fragment -> frame | Split : fragment -> fragment -> frame
let one_payload = function [Whole _] | [Split _ _] -> true | _ -> false
type stream = { frames:list frame; hold:(b:bool{b ==> one_payload frames}) }
let chunks (item:frame) = match item with
  | Heartbeat -> ["\n"]
  | Whole s -> [s ^ "\n"]
  | Split left right -> [left; right ^ "\n"]
let payload (f:frame{f <> Heartbeat}) =
  match f with Whole s -> s | Split l r -> l ^ r
let rec emit (fs:list frame) : Tot (list string) (decreases fs) =
  match fs with
  | [] -> []
  | f::tail -> if f = Heartbeat then emit tail else payload f::emit tail

let rec delivered (fs:list frame) (out:list string) : Tot bool (decreases fs) =
  match fs with
  | [] -> out = []
  | Heartbeat::tail -> delivered tail out
  | f::tail ->
    match out with
    | [] -> false
    | s::rest ->
      (match f with Whole t -> s = t | Split l r -> s = l ^ r | Heartbeat -> false)
      && delivered tail rest

let rec delivery (fs:list frame) : Lemma (ensures (delivered fs (emit fs))) (decreases fs) =
  match fs with [] -> () | _::tail -> delivery tail
let rec unique_lines (fs:list frame) (v w:list string)
  : Lemma (requires (delivered fs v /\ delivered fs w)) (ensures (v == w)) (decreases fs) =
  match fs,v,w with
  | Heartbeat::tail,_,_ -> unique_lines tail v w
  | _::tail,_::xs,_::ys -> unique_lines tail xs ys
  | _ -> ()

let frag_a : fragment = assert_norm ("a" <> "" /\ no_break "a"); "a"
let frag_b : fragment = assert_norm ("b" <> "" /\ no_break "b"); "b"
let left : fragment =
  assert_norm ("{\"configurations\":[]," <> "" /\ no_break "{\"configurations\":[],");
  "{\"configurations\":[],"
let right : fragment =
  assert_norm ("\"workflows\":[],\"partial\":[]}" <> "" /\ no_break "\"workflows\":[],\"partial\":[]}");
  "\"workflows\":[],\"partial\":[]}"
let valid_frame : fragment =
  assert_norm ((left ^ right) <> "" /\ no_break (left ^ right));
  left ^ right
let other : fragment =
  assert_norm ("{\"configurations\":[],\"workflows\":[],\"partial\":[],\"facts\":[]}" <> "" /\
    no_break "{\"configurations\":[],\"workflows\":[],\"partial\":[],\"facts\":[]}");
  "{\"configurations\":[],\"workflows\":[],\"partial\":[],\"facts\":[]}"

let lines : specification stream (list string) = {
  title="lines"; extent="HTTP 200 NDJSON at the production line reader, including a response held open";
  input={shape=record_of [("chunks",array_of text.shape);("holdOpen",boolean.shape)] [];
    encode=(fun s -> JObj [("chunks",arr JStr (L.concatMap chunks s.frames));("holdOpen",JBool s.hold)])};
  output=vector text;
  valid=(fun s -> delivered s.frames);
  answer=(fun s -> delivery s.frames; emit s.frames);
  unique=(fun s -> unique_lines s.frames);
  controls=[
    ("blank has no payload",emit [Heartbeat;Heartbeat] = []);
    ("no partial delivery",not (delivered [Split frag_a frag_b] ["a";"b"]));
    ("reject reversal",not (delivered [Whole frag_a;Whole frag_b] ["b";"a"]));
    ("retain repeated frames",emit [Whole frag_a;Heartbeat;Whole frag_a] = ["a";"a"])];
  fixtures=[
    ("before-close",{frames=[Whole valid_frame];hold=true});
    ("split-before-close",{frames=[Split left right];hold=true});
    ("heartbeat-only",{frames=[Heartbeat;Heartbeat];hold=false});
    ("split-blank-repeat",{frames=[Whole other;Heartbeat;Split left right;Whole valid_frame];hold=false})]
}

let encode (e:incident) =
  let (status, body) = match e with
    | Lost -> (0,"") | Eof -> (200,"") | Blank -> (200,"\n")
    | Broken -> (200,"{\n") | WrongShape -> (200,"{}\n")
    | Frame status -> (status,valid_frame ^ "\n") in
  JObj [("status",JInt status);("body",JStr body)]

type report = { seconds_waited:list int; history:bool }
let valid (es:list incident) (obs:report) =
  scheduled 1 es obs.seconds_waited && obs.history = L.mem (Frame 200) es
let answer (es:list incident) : r:report{valid es r} =
  {seconds_waited=waits 1 es;history=L.mem (Frame 200) es}
let only (es:list incident) (v w:report)
  : Lemma (requires (valid es v /\ valid es w)) (ensures (v == w)) =
  unique 1 es v.seconds_waited w.seconds_waited

let retry : specification (list incident) report = {
  title="retry"; extent="Online worker stream interruptions and history requests after the first empty response";
  input={shape=record_of [("responses",array_of (record_of [("status",integer.shape);("body",text.shape)] []))] [];
         encode=(fun es -> JObj [("responses",arr encode es)])};
  output={shape=record_of [("seconds",array_of integer.shape);("historyRequested",boolean.shape)] [];
          encode=(fun r -> JObj [("seconds",arr JInt r.seconds_waited);("historyRequested",JBool r.history)])};
  valid=valid; answer=answer; unique=only;
  controls=[
    ("saturate",waits 1 [Eof;Lost;Blank;Broken;WrongShape;Frame 401;Frame 503] = [1;2;4;8;16;30;30]);
    ("only a decoded 200 resets",waits 1 [Lost;Broken;Frame 500;Frame 200;Eof] = [1;2;4;1;2]);
    ("reject valid payload after HTTP error",not (valid [Eof;Frame 401] {seconds_waited=[1;2];history=true}));
    ("malformed cannot reset",not (valid [Eof;WrongShape] {seconds_waited=[1;1];history=false}))];
  fixtures=[
    ("successive-loss",[Eof;Lost;Eof]);
    ("saturating-loss",[Eof;Lost;Eof;Lost;Eof;Lost;Eof]);
    ("reset-at-ceiling",[Eof;Lost;Eof;Lost;Eof;Frame 200;Lost]);
    ("blank-preserves-delay",[Eof;Blank]);
    ("valid-resets",[Eof;Frame 200]);
    ("invalid-json",[Eof;Broken]);
    ("incomplete-observation",[Eof;Lost;WrongShape]);
    ("wrong-success-code",[Eof;Frame 202]);
    ("unauthorised",[Eof;Frame 401]);
    ("unavailable",[Eof;Frame 503])]
}

module T = FStar.Tactics

(* Distinguish the empty sequence, a single complete or fragmented line,
   and the order of a stream with multiple payloads. Each is compared
   with transport chunks, without treating the heartbeat as a payload. *)
let fragmented (s:stream) = L.existsb (function Split _ _ -> true | _ -> false) s.frames
let silent (s:stream) = emit s.frames = []
let ordered (s:stream) = L.length (emit s.frames) > 1
let single_line (s:stream) = not (silent s || ordered s)
let line_laws : list (clause stream (list string)) = [
  {requirement=Ears.r_7_8_1;enabled=(fun s -> single_line s && not (fragmented s));
   holds=(fun s o -> delivered s.frames o);violate=(fun _ _ -> [])};
  {requirement=Ears.r_7_8_2;enabled=(fun s -> single_line s && fragmented s);
   holds=(fun s o -> delivered s.frames o);violate=(fun _ o -> "partial"::o)};
  {requirement=Ears.r_7_8_3;enabled=silent;
   holds=(fun _ o -> o=[]);violate=(fun _ _ -> [""])};
  {requirement=Ears.r_7_8_4;enabled=ordered;
   holds=(fun s o -> delivered s.frames o);violate=(fun _ o -> "extra"::o)}]
let lines_complete (x:stream) (o:list string) : Lemma
  (requires (clauses_hold line_laws x o)) (ensures (delivered x.frames o)) =
  delivery x.frames;
  assert (clauses_hold line_laws x o ==> (delivered x.frames o || o = emit x.frames)) by
    (T.norm [iota;zeta;delta_only [`%line_laws;`%single_line;`%silent;`%ordered;
      `%clauses_hold;`%enabled_test;`%clause_tests;`%L.for_all;`%L.map]];
     T.smt ()); ()
let lines_consistent (x:stream) : Lemma (ensures (clauses_hold line_laws x (lines.answer x))) =
  delivery x.frames;
  assert (clauses_hold line_laws x (lines.answer x)) by
    (T.norm [iota;zeta;delta_only [`%line_laws;`%lines;`%single_line;`%silent;`%ordered;
      `%clauses_hold;`%enabled_test;`%clause_tests;`%L.for_all;`%L.map]];
     T.smt ()); ()

(* The first interruption is independent of every later reset. Partition
   the remaining waits by the event at that position, including in mixed
   histories where an earlier healthy response has reset the countdown. *)
type cause = | Loss | Pulse | Success | Rejection | Malformed
let reason = function
  | Eof | Lost -> Loss
  | Blank -> Pulse
  | Broken | WrongShape -> Malformed
  | Frame n -> if n = 200 then Success else Rejection
let rec occurs (k:cause) (es:list incident) : Tot bool (decreases es) =
  match es with [] -> false | e::tl -> reason e = k || occurs k tl
let rec interruption (k:cause) (d:seconds) (es:list incident) (ds:list int)
    : Tot bool (decreases es) =
  match es,ds with
  | e::tl,n::rest -> (reason e <> k || n = (if e = Frame 200 then 1 else d)) &&
      interruption k (if e = Frame 200 then 2 else if d+d > 30 then 30 else d+d) tl rest
  | _ -> true
let portion (k:cause) (d:seconds) (es:list incident) (ds:list int) =
  not (occurs k es) || interruption k d es ds
let all_portions (d:seconds) (es:list incident) (ds:list int) =
  portion Loss d es ds && portion Pulse d es ds && portion Success d es ds &&
  portion Rejection d es ds && portion Malformed d es ds
let rec connected (d:seconds) (es:list incident) (ds:list int) : Lemma
  (requires (L.length es = L.length ds /\ all_portions d es ds))
  (ensures (scheduled d es ds)) (decreases es) =
  match es,ds with
  | e::tl,n::rest ->
    let next = if e = Frame 200 then 2 else if d+d > 30 then 30 else d+d in
    assert (n = (if e = Frame 200 then 1 else d));
    assert (all_portions next tl rest);
    connected next tl rest
  | _ -> ()
let rec change (k:cause) (es:list incident) (ds:list int) : Tot (list int) (decreases es) =
  match es,ds with
  | e::tl,n::rest -> if reason e = k then (n+1)::rest else n::change k tl rest
  | _ -> ds
let skip (#a:Type0) (xs:list a) = match xs with [] -> [] | _::tl -> tl
let discharge (r:rule) (k:cause) : clause (list incident) report =
  {requirement=r;enabled=(fun es -> occurs k (skip es));
   holds=(fun es o -> interruption k 2 (skip es) (skip o.seconds_waited));
   violate=(fun es o -> {o with seconds_waited=match o.seconds_waited with
     | [] -> [] | h::tl -> h::change k (skip es) tl})}
let initial_delay (ds:list int) = match ds with [] -> true | n::_ -> n=1
let retry_laws : list (clause (list incident) report) = [
  {requirement=Ears.r_7_8_6;enabled=(fun _ -> true);
   holds=(fun es o -> L.length es = L.length o.seconds_waited && (L.mem (Frame 200) es || not o.history));
   violate=(fun _ o -> {o with seconds_waited=[]})};
  {requirement=Ears.r_7_8_7;enabled=(fun es -> es<>[]);
   holds=(fun _ o -> initial_delay o.seconds_waited);
   violate=(fun _ o -> {o with seconds_waited=2::skip o.seconds_waited})};
  {requirement=Ears.r_7_8_15;enabled=L.mem (Frame 200);holds=(fun _ o -> o.history);violate=(fun _ o -> {o with history=false})};
  discharge Ears.r_7_8_3 Pulse; discharge Ears.r_7_8_8 Loss; discharge Ears.r_7_8_9 Success;
  discharge Ears.r_7_8_18 Rejection; discharge Ears.r_7_8_19 Malformed]
let retry_complete (es:list incident) (o:report) : Lemma
  (requires (clauses_hold retry_laws es o)) (ensures (valid es o)) =
  assert (clauses_hold retry_laws es o ==>
    (L.length es = L.length o.seconds_waited && o.history = L.mem (Frame 200) es &&
     (es=[] || initial_delay o.seconds_waited) && all_portions 2 (skip es) (skip o.seconds_waited))) by
    (T.norm [iota;zeta;delta_only [`%retry_laws;`%discharge;`%all_portions;`%portion;
      `%clauses_hold;`%enabled_test;`%clause_tests;`%L.for_all;`%L.map]];
     T.smt ());
  match es,o.seconds_waited with
  | _::tl,_::rest -> connected 2 tl rest
  | _ -> ()
let rec scheduled_interruption (k:cause) (d:seconds) (es:list incident) (ds:list int) : Lemma
  (requires (scheduled d es ds))
  (ensures (interruption k d es ds /\ L.length es = L.length ds)) (decreases es) =
  match es, ds with
  | e::tl, n::rest ->
    scheduled_interruption k (if e = Frame 200 then 2 else if d+d > 30 then 30 else d+d) tl rest
  | _ -> ()
let retry_consistent (es:list incident) : Lemma (ensures (clauses_hold retry_laws es (answer es))) =
  let o = answer es in
  assert (o.history == L.mem (Frame 200) es);
  scheduled_interruption Loss 1 es o.seconds_waited;
  expand_tests retry_laws es o;
  match es with
  | [] ->
    assert (skip es == [] /\ skip o.seconds_waited == []);
    assert (not (occurs Pulse []) /\ not (occurs Loss []) /\ not (occurs Success []) /\
            not (occurs Rejection []) /\ not (occurs Malformed []));
    assert (each_test retry_laws es o) by
      (T.norm [iota;zeta;delta_only [`%retry_laws;`%discharge;`%each_test;`%enabled_test]];
       T.smt ())
  | e::tl ->
    assert (o.seconds_waited == 1 :: waits 2 tl);
    assert (initial_delay o.seconds_waited);
    assert (skip es == tl /\ skip o.seconds_waited == waits 2 tl);
    scheduled_interruption Pulse 2 tl (waits 2 tl);
    scheduled_interruption Loss 2 tl (waits 2 tl);
    scheduled_interruption Success 2 tl (waits 2 tl);
    scheduled_interruption Rejection 2 tl (waits 2 tl);
    scheduled_interruption Malformed 2 tl (waits 2 tl);
    assert (each_test retry_laws es o) by
      (T.norm [iota;zeta;delta_only [`%retry_laws;`%discharge;`%each_test;`%enabled_test]];
       T.smt ())

let operations = [
  distinguish lines line_laws lines_complete lines_consistent;
  distinguish retry retry_laws retry_complete retry_consistent]
