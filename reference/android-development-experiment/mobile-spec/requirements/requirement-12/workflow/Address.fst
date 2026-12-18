module Address
open FStar.Mul
open FStar.List.Tot
module W = FStar.UInt32
module L = FStar.List.Tot
module S = FStar.String
module C = FStar.Char

(* Interoperable content addresses. The framing length is in UTF-16 code
   units, the hash consumes UTF-8 bytes. Use standard SHA-256 compression
   (FIPS 180-4, sections 4 to 6) independently of the native library. *)
let frame (s:string) =
  let size = L.fold_left (fun n c -> n + (if C.int_of_char c < 65536 then 1 else 2)) 0 (S.list_of_string s) in
  string_of_int size ^ ":" ^ s
let group (xs:list string) = "[" ^ S.concat "" xs ^ "]"
let frames (xs:list string) = group (L.map frame xs)

let utf8 (c:C.char) : list nat =
  let k = C.int_of_char c in
  let cont (x:nat) = 128 + x % 64 in
  if k < 128 then [k]
  else if k < 2048 then [192 + k / 64; cont k]
  else if k < 65536 then [224 + k / 4096; cont (k / 64); cont k]
  else [240 + k / 262144; cont (k / 4096); cont (k / 64); cont k]

let rec octets (n:nat) (x:nat) : Tot (list nat) (decreases n) =
  if n = 0 then [] else octets (n-1) (x / 256) @ [x % 256]
let rec zeros (n:nat) : list nat = if n = 0 then [] else 0 :: zeros (n-1)
let padded_bytes (bytes:list nat) =
  let n = L.length bytes in
  bytes @ [128] @ zeros ((119 - n % 64) % 64) @ octets 8 (8 * n)
let padded (s:string) =
  padded_bytes (L.concatMap utf8 (S.list_of_string s))
let rec words (bytes:list nat) (fuel:nat) : Tot (list W.t) (decreases fuel) =
  if fuel = 0 then [] else
  match bytes with
  | a::b::c::d::tl ->
    W.uint_to_t (((((a * 256) + b) * 256 + c) * 256 + d) % 4294967296) :: words tl (fuel-1)
  | _ -> []

let constants = [
  0x428a2f98ul;0x71374491ul;0xb5c0fbcful;0xe9b5dba5ul;0x3956c25bul;0x59f111f1ul;0x923f82a4ul;0xab1c5ed5ul;
  0xd807aa98ul;0x12835b01ul;0x243185beul;0x550c7dc3ul;0x72be5d74ul;0x80deb1feul;0x9bdc06a7ul;0xc19bf174ul;
  0xe49b69c1ul;0xefbe4786ul;0x0fc19dc6ul;0x240ca1ccul;0x2de92c6ful;0x4a7484aaul;0x5cb0a9dcul;0x76f988daul;
  0x983e5152ul;0xa831c66dul;0xb00327c8ul;0xbf597fc7ul;0xc6e00bf3ul;0xd5a79147ul;0x06ca6351ul;0x14292967ul;
  0x27b70a85ul;0x2e1b2138ul;0x4d2c6dfcul;0x53380d13ul;0x650a7354ul;0x766a0abbul;0x81c2c92eul;0x92722c85ul;
  0xa2bfe8a1ul;0xa81a664bul;0xc24b8b70ul;0xc76c51a3ul;0xd192e819ul;0xd6990624ul;0xf40e3585ul;0x106aa070ul;
  0x19a4c116ul;0x1e376c08ul;0x2748774cul;0x34b0bcb5ul;0x391c0cb3ul;0x4ed8aa4aul;0x5b9cca4ful;0x682e6ff3ul;
  0x748f82eeul;0x78a5636ful;0x84c87814ul;0x8cc70208ul;0x90befffaul;0xa4506cebul;0xbef9a3f7ul;0xc67178f2ul]
let initial = (0x6a09e667ul,0xbb67ae85ul,0x3c6ef372ul,0xa54ff53aul,
               0x510e527ful,0x9b05688cul,0x1f83d9abul,0x5be0cd19ul)
let plus = W.add_mod
let three x y z = W.logxor x (W.logxor y z)
let rotate (x:W.t) (n:nat{0 < n /\ n < 32}) =
  W.logor (W.shift_right x (W.uint_to_t n)) (W.shift_left x (W.uint_to_t (32-n)))
let step (a,b,c,d,e,f,g,h) (k:W.t) (w:W.t) =
  let choice = W.logxor (W.logand e f) (W.logand (W.lognot e) g) in
  let majority = three (W.logand a b) (W.logand a c) (W.logand b c) in
  let big0 = three (rotate a 2) (rotate a 13) (rotate a 22) in
  let big1 = three (rotate e 6) (rotate e 11) (rotate e 25) in
  let t1 = plus (plus h big1) (plus choice (plus k w)) in
  (plus t1 (plus big0 majority),a,b,c,plus d t1,e,f,g)
let rec rounds state (ks:list W.t) (window:list W.t) : Tot _ (decreases ks) =
  match ks, window with
  | k::more, w::w1::_::_::_::_::_::_::_::w9::_::_::_::_::w14::_::[] ->
    let small0 = three (rotate w1 7) (rotate w1 18) (W.shift_right w1 3ul) in
    let small1 = three (rotate w14 17) (rotate w14 19) (W.shift_right w14 10ul) in
    let next = plus (plus w small0) (plus w9 small1) in
    rounds (step state k w) more (L.tl window @ [next])
  | _ -> state
let rec split_at (n:nat) (ws:list W.t) : Tot (list W.t & list W.t) (decreases n) =
  if n = 0 then [],ws else
  match ws with
  | [] -> [],[]
  | w::rest -> let head,tail = split_at (n-1) rest in (w::head,tail)
let rec compress state (ws:list W.t) (blocks:nat) : Tot (list W.t) (decreases blocks) =
  let (a,b,c,d,e,f,g,h) = state in
  if blocks = 0 then [a;b;c;d;e;f;g;h] else
  let block,rest = split_at 16 ws in
  let (j,k,l,m,n,o,p,q) = rounds state constants block in
  compress (plus a j,plus b k,plus c l,plus d m,plus e n,plus f o,plus g p,plus h q) rest (blocks-1)
let rec hex (n:nat) (x:nat) : Tot (list C.char) (decreases n) =
  if n = 0 then [] else
  let digit = x % 16 in
  hex (n-1) (x / 16) @ [C.char_of_int (digit + (if digit < 10 then 48 else 87))]
let sha256_bytes (raw:list nat) =
  let bytes = padded_bytes raw in
  let n = L.length bytes in
  S.string_of_list (L.concatMap (fun w -> hex 8 (W.v w)) (compress initial (words bytes (n / 4)) (n / 64)))
let sha256 (s:string) = sha256_bytes (L.concatMap utf8 (S.list_of_string s))
let workflow (hierarchy views:list string) = sha256 (group [frames hierarchy; frames views])
let datum (note:option string) (photos:list string) (at_time by_author:string) =
  sha256 (group [frames (match note with | None -> [] | Some body -> [body]);
                 frames photos;frame at_time;frame by_author])
