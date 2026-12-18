module Text
module S = FStar.String
module C = FStar.Char
module L = FStar.List.Tot

type chars = list C.char
let show = Prims.string_of_int
let join = S.concat
let lines (s:string) = S.split ['\n'] s
let parts (s:string) = S.split ['/'] s
let chars_of = S.list_of_string
let pack = S.string_of_list
let code = C.int_of_char
let ws (c:C.char) = c=' ' || c='\n' || c='\t' || c='\r'
let digit (c:C.char) = code c >= 48 && code c <= 57
let value (c:C.char) : nat = if code c >= 48 then code c - 48 else 0
let or_else (#a:Type) (d:a) (o:option a) = match o with Some x -> x | None -> d
let rec skip (xs:chars) : Tot chars =
  match xs with | c::rest -> if ws c then skip rest else xs | _ -> xs
let trim (s:string) = pack (L.rev (skip (L.rev (skip (chars_of s)))))
let nonempty (s:string) = trim s <> ""
let starts (p s:string) =
  let n = S.length p in S.length s >= n && S.sub s 0 n = p
let ends (p s:string) =
  let n = S.length p in let l = S.length s in l >= n && S.sub s (l-n) n = p
let drop (n:nat) (s:string) = let l = S.length s in if l <= n then "" else S.sub s n (l-n)
let take (n:nat) (s:string) = if S.length s <= n then s else S.sub s 0 n
let tail (n:nat) (s:string) = let l = S.length s in if l <= n then s else "… " ^ S.sub s (l-n) n
let base (s:string) = match L.rev (parts s) with h::_ -> h | _ -> ""
let dirname (s:string) =
  match L.rev (parts s) with
  | _::""::[] -> "/"
  | _::h::t -> join "/" (L.rev (h::t))
  | _ -> "."
let path (a b:string) = (if ends "/" a then a else a ^ "/") ^ b
let absolute (a b:string) = if starts "/" b then b else path a b

let rec digits (acc:nat) (xs:chars) : Tot (option nat) (decreases xs) =
  match xs with
  | [] -> Some acc
  | c::rest -> if digit c then digits (acc * 10 + value c) rest else None
let decimal (s:string) = if s="" then None else digits 0 (chars_of s)

let rec cut (p:chars) (input:chars) : Tot (option chars) =
  match p,input with
  | [],_ -> Some input
  | a::r,b::t -> if a=b then cut r t else None
  | _ -> None
let rec seek (p:chars) (acc input:chars) : Tot (option (string & string)) (decreases input) =
  match input with
  | [] -> None
  | h::t ->
    match cut p input with
    | Some rest -> Some (pack (L.rev acc), pack rest)
    | None -> seek p (h::acc) t
let split_once p s = seek (chars_of p) [] (chars_of s)
let has (p s:string) = Some? (split_once p s)

let percent (n d:nat) =
  if d = 0 then "—" else
  let h = (n * 10000 + d / 2) / d in
  show (h / 100) ^ "." ^ (if h % 100 < 10 then "0" else "") ^ show (h % 100) ^ "%"
let indent (n:nat) = S.make (2*n) ' '
let pad (n:nat) (s:string) = let m = S.length s in s ^ S.make (if m<n then n-m else 0) ' '
