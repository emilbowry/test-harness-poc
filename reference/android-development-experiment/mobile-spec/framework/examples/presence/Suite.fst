module Suite

open Conformance
module L = FStar.List.Tot

type safe = n:int{-9007199254740991 <= n /\ n <= 9007199254740991}
type slot = | Missing | Unset | Null | Number : safe -> slot

let field (value:json) = JObj [("value", value)]
let encode_slot (x:slot) : json =
  match x with
  | Missing -> JObj []
  | Unset -> field undefined_value
  | Null -> field JNull
  | Number n -> field (JInt n)

let slot_codec : codec slot = {
  shape=record_of [("value", one_of [JStr "int"; JStr "undefined"; JStr "null"])] ["value"];
  encode=encode_slot
}

(* Description has two admissible observations at each nonzero integer. *)
let missing (x:slot) (s:string) = x <> Missing || s = "missing"
let unset (x:slot) (s:string) = x <> Unset || s = "undefined"
let null_value (x:slot) (s:string) = x <> Null || s = "null"
let zero (x:slot) (s:string) = x <> Number 0 || s = "zero"
let positive (x:slot) (s:string) =
  match x with Number n -> n <= 0 || s = "positive" || s = "+" | _ -> true
let negative (x:slot) (s:string) =
  match x with Number n -> n >= 0 || s = "negative" || s = "-" | _ -> true

let describes (x:slot) (s:string) =
  missing x s && unset x s && null_value x s && zero x s && positive x s && negative x s

let word (x:slot) : string =
  match x with
  | Missing -> "missing"
  | Unset -> "undefined"
  | Null -> "null"
  | Number n -> if n = 0 then "zero" else if n > 0 then "positive" else "negative"

let signs (x:slot) : list string =
  match x with
  | Number n -> if n > 0 then ["+"] else if n < 0 then ["-"] else []
  | _ -> []

let description_complete (x:slot) (s:string)
    : Lemma (describes x s <==> L.mem s (word x :: signs x)) =
  match x with
  | Number n -> if n = 0 then () else if n > 0 then () else ()
  | _ -> ()

(* Negation has precisely one admissible result at every input. *)
let omit (x y:slot) = x <> Missing || y = Missing
let retain_unset (x y:slot) = x <> Unset || y = Unset
let retain_null (x y:slot) = x <> Null || y = Null
let inverse (x y:slot) =
  match x, y with
  | Number a, Number b -> a + b = 0
  | Number _, _ -> false
  | _ -> true

let negate (x:slot) = match x with Number n -> Number (-n) | _ -> x
let negation_exact (x y:slot)
    : Lemma ((omit x y && retain_unset x y && retain_null x y && inverse x y) <==> y == negate x) =
  match x with Number _ -> (match y with Number _ -> () | _ -> ()) | _ -> ()
let involution (x:slot) : Lemma (negate (negate x) == x) =
  match x with Number _ -> () | _ -> ()

let samples : list (string * slot) = [
  ("omitted", Missing); ("undefined", Unset); ("null", Null); ("zero", Number 0);
  ("positive", Number 7); ("negative", Number (-7));
  ("upper", Number 9007199254740991); ("lower", Number (-9007199254740991))
]
let extent = "Direct slot inputs. All nonnumeric cases, zero, each sign, and both safe integer bounds."

let descriptions : operation slot string = {
  name="describe"; coverage=extent; domain=slot_codec; codomain=text;
  clauses=[(Ears.r_1_1, missing); (Ears.r_1_2, unset); (Ears.r_1_3, null_value);
           (Ears.r_1_4, zero); (Ears.r_1_5, positive); (Ears.r_1_6, negative)];
  checks=[
    ("absence", word Missing = "missing" && word Unset = "undefined" && word Null = "null");
    ("polarity", word (Number 0) = "zero" && word (Number 7) = "positive" &&
                 word (Number (-7)) = "negative");
    ("spellings", signs (Number 1) = ["+"] && signs (Number (-1)) = ["-"])
  ];
  cases=L.map (fun (key,x) ->
    {label=key; stimulus=x; first=word x; also=signs x;
     alternatives=[if x = Missing then "undefined" else "missing"]}) samples
}

let negations : operation slot slot = {
  name="negate"; coverage=extent; domain=slot_codec; codomain=slot_codec;
  clauses=[(Ears.r_2_1, omit); (Ears.r_2_2, retain_unset); (Ears.r_2_3, retain_null);
           (Ears.r_2_4, inverse)];
  checks=[
    ("presence", negate Missing = Missing && negate Unset = Unset && negate Null = Null);
    ("arithmetic", negate (Number 7) = Number (-7) && negate (Number 0) = Number 0);
    ("wire", encode_slot Missing = JObj [] &&
             encode_slot Unset = JObj [("value", JObj [("$", JStr "undefined")])] &&
             encode_slot Null = JObj [("value", JNull)] &&
             encode_slot (Number 0) = JObj [("value", JInt 0)])
  ];
  cases=L.map (fun (key,x) ->
    exact key x (negate x) [if x = Missing then Unset else Missing]) samples
}

let operations : list projection = [project descriptions; project negations]
