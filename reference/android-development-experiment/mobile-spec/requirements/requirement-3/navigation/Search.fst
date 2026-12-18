module Search
module L = FStar.List.Tot

(* ASCII text in these fixture histories. Localised collation outside this
   subset is left to the host's locale-specific acceptance route. *)
let rec trim_left (xs:list FStar.Char.char) : Tot (list FStar.Char.char) (decreases xs) =
  match xs with
  | [] -> []
  | c::rest -> if L.mem c [' ';'\n';'\t';'\r'] then trim_left rest else xs
let trimmed (s:string) =
  L.rev (trim_left (L.rev (trim_left (FStar.String.list_of_string (FStar.String.lowercase s)))))
let rec starts (needle xs:list FStar.Char.char) : Tot bool (decreases needle) =
  match needle,xs with
  | [],_ -> true
  | _::_,[] -> false
  | c::rest,d::tail -> c = d && starts rest tail
let rec includes (needle xs:list FStar.Char.char) : Tot bool (decreases xs) =
  match xs with [] -> needle = [] | _::rest -> starts needle xs || includes needle rest
let matches (query value:string) =
  includes (trimmed query) (FStar.String.list_of_string (FStar.String.lowercase value))
let rec last (#a:Type0) (fallback:a) (xs:list a) : Tot a (decreases xs) =
  match xs with [] -> fallback | x::rest -> last x rest
