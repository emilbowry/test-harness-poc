module Amount
open FStar.Mul
module L = FStar.List.Tot

(* An arbitrary signed decimal significand and exponent, together with
   spellings for non-finite quantities. A decimal value is represented
   exactly before conversion to the native binary64 amount. *)
type number = | Decimal : int -> int -> number | Nan | Infinity | MinusInfinity
let zero = Decimal 0 0
let fraction = Decimal 225 (-2)
let text_of = function
  | Decimal n 0 -> string_of_int n
  | Decimal n e -> string_of_int n ^ "e" ^ string_of_int e
  | Nan -> "nan" | Infinity -> "inf" | MinusInfinity -> "-inf"

let rec power10 (e:nat) : Tot pos (decreases e) =
  if e = 0 then 1 else 10 * power10 (e-1)
let numerator (n:int) (e:int) = if e > 0 then n * power10 e else n
let denominator (e:int) : pos = if e < 0 then power10 (-e) else 1

(* Midpoint between the largest finite number and 2^1024. A tie
   rounds to infinity. This limit is independent of the native parser. *)
let nonnegative = function
  | Decimal n e -> n >= 0 && numerator n e < (pow2 1024 - pow2 970) * denominator e
  | _ -> false

(* Preserve monetary and time evidence exactly (including values that
   would be indistinguishable after display rounding). Compute the unit
   in the destination binade before rounding ties to even. *)
let rec magnitude (n:int) (d:pos) (k:nat{k <= 2046}) : Tot int (decreases (2046-k)) =
  if k < 2046 && n >= d * pow2 53 then magnitude n (2*d) (k+1)
  else let q = n / d in
       let r = n % d in
       k * pow2 52 + q + (if 2*r > d || (2*r = d && q % 2 = 1) then 1 else 0)
let bits = function
  | Decimal n e -> string_of_int (magnitude (numerator n e * pow2 1074) (denominator e) 0)
  | _ -> "nonfinite"

(* Unicode White_Space, including horizontal, line and paragraph separators. *)
let whitespace (c:FStar.Char.char) =
  let n = FStar.Char.int_of_char c in
  (n >= 9 && n <= 13) || n = 32 || n = 0x85 || n = 0xa0 || n = 0x1680 ||
  (n >= 0x2000 && n <= 0x200a) || n = 0x2028 || n = 0x2029 ||
  n = 0x202f || n = 0x205f || n = 0x3000
let blank (s:string) = L.for_all whitespace (FStar.String.list_of_string s)
