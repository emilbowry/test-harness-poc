module Suite
open Conformance

type pair = int * int

let measure (p:pair) : int =
  let (x,y) = p in if x <= y then y - x else x - y

let ascending (p:pair) (d:int) = let (x,y) = p in x > y || d = y - x
let descending (p:pair) (d:int) = let (x,y) = p in x <= y || d = x - y

let coordinates : codec pair = {
  shape=record_of [("start",integer.shape);("end",integer.shape)] [];
  encode=(fun (x,y) -> JObj [("start",JInt x);("end",JInt y)])
}

let sample (id:string) (p:pair) = exact id p (measure p) [-1;0;1;2;5]

let distance : operation pair int = {
  name="distance";coverage="Five ordered pairs of exact small integer coordinates";
  domain=coordinates;codomain=integer;
  clauses=[(Ears.r_1_1,ascending);(Ears.r_1_2,descending)];
  checks=[("fixed offset",measure (-2,3) = 5);("coincident",measure (8,8) = 0);
          ("unit backwards",measure (0,-1) = 1)];
  cases=[sample "forward" (-2,3);sample "reverse" (3,-2);sample "same" (8,8);
         sample "one" (0,-1);sample "negative" (-8,-6)]
}
let deterministic (x:pair) (v w:int)
  : Lemma (requires (accepts distance x v /\ accepts distance x w)) (ensures (v == w)) = ()

let operations : list projection = [project_exact_with decode_integer distance deterministic]
