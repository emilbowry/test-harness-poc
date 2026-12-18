module Credit
open Conformance

(* Each observation names the same immutable evidence. None is a closure
   annotation, whereas a numeric zero remains part of the live history. *)
type updates = { first:option int; subsequent:list int; other:option int }
type state = { live:list int; closed:list string; gaps:list (string * string) }
let rec reconcile (prior:option int) (xs:list int) : Tot (option int) (decreases xs) =
  if prior = None then None else
  match xs with
  | [] -> prior
  | h::t -> reconcile (Some h) t
let as_list = function None -> [] | Some v -> [v]
let deltas (x:updates) = FStar.List.Tot.append (as_list (reconcile x.first x.subsequent)) (as_list x.other)
let closed (x:updates) = x.first = None
let membership (x:updates) (o:state) =
  o.live = deltas x && o.closed = (if closed x then ["first"] else [])
let valid (x:updates) (o:state) = membership x o && o.gaps = []
let answer (x:updates) : o:state{valid x o} = {
  live=deltas x; closed=(if x.first = None then ["first"] else []); gaps=[]
}
let unique (x:updates) (o p:state) : Lemma (requires (valid x o /\ valid x p)) (ensures (o == p)) = ()
let nullable = one_of [integer.shape;JStr "null"]
let number = function None -> JNull | Some n -> JInt n
let laws : list (clause updates state) = [
  {requirement=Ears.r_7_11_8;enabled=(fun x -> not (closed x));
    holds=valid;violate=(fun _ o -> {o with gaps=[("datum","first")]})};
  {requirement=Ears.r_7_11_9;enabled=closed;holds=valid;
    violate=(fun _ o -> {o with closed=[];live=[1]})}
]
let spec : specification updates state = {
  title="retainedCredit";extent="Complete placements with zero total credit and repeated updates to closed evidence";
  input={shape=record_of [("first",nullable);("next",array_of integer.shape);("other",nullable)] [];
    encode=(fun x -> JObj [("first",number x.first);("next",arr JInt x.subsequent);("other",number x.other)])};
  output={shape=record_of [("live",array_of integer.shape);("closed",array_of text.shape);("gaps",Staging.gaps.shape)] [];
    encode=(fun o -> JObj [("live",arr JInt o.live);("closed",arr JStr o.closed);("gaps",Staging.gaps.encode o.gaps)])};
  valid=valid;answer=answer;unique=unique;
  fixtures=[("neutral",{first=Some 0;subsequent=[];other=None});
    ("cancelled",{first=Some 1;subsequent=[];other=Some (-1)});
    ("overridden",{first=Some 1;subsequent=[0];other=None});
    ("closed-late-zero",{first=None;subsequent=[0];other=None});
    ("closed-late-advance",{first=None;subsequent=[1;(-1);1];other=Some 0})];
  controls=[
    ("closed stays closed",reconcile None [1;0] = None);
    ("an override changes live credit",reconcile (Some 1) [0] = Some 0);
    ("concrete live and closed answers",
      answer {first=Some 0;subsequent=[];other=None} = {live=[0];closed=[];gaps=[]} &&
      answer {first=Some 1;subsequent=[];other=Some (-1)} = {live=[1;(-1)];closed=[];gaps=[]} &&
      answer {first=None;subsequent=[1;(-1);1];other=Some 0} = {live=[0];closed=["first"];gaps=[]})]
}
let complete (x:updates) (o:state) : Lemma (requires (clauses_hold laws x o)) (ensures (valid x o)) =
  if closed x then () else ()
let consistent (x:updates) : Lemma (ensures (clauses_hold laws x (answer x))) =
  if closed x then () else ()
let projection = distinguish spec laws complete consistent
