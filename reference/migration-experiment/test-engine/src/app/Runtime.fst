module Runtime
open FStarC.Effect
open FStar.List.Tot
open Text
open OperatingSystem
open FStarC.Json
module L = FStar.List.Tot
module IO = FStarC.Format
module U = FStarC.Util
module P = FStarC.Filepath

let demand (b:bool) (msg:string) : ML unit = if b then () else failwith msg
let expect (#a:Type) (msg:string) (v:option a) : ML a =
  match v with | Some x -> x | None -> failwith msg
let natural (s:string) : ML nat = expect ("Invalid nonnegative integer " ^ s) (decimal s)
let print (s:string) = IO.print_string (s ^ "\n")
let err (s:string) = IO.print_error (s ^ "\n")
let read = U.file_get_contents
let write = U.write_file
let encode = string_of_json
let parse (s:string) : ML json = expect "Invalid JSON" (json_of_string s)
let rec get (key:string) (pairs:list (string & json)) : Tot (option json) =
  match pairs with
  | [] -> None
  | (k,v)::t -> if k = key then Some v else get key t
let fields (j:json) : ML (list (string & json)) =
  match j with JsonAssoc xs -> xs | _ -> failwith "Expected object"
let items (j:json) : ML (list json) =
  match j with JsonList xs -> xs | _ -> failwith "Expected list"
let str (j:json) : ML string =
  match j with JsonStr s -> s | _ -> failwith "Expected string"
let num (j:json) : ML nat =
  match j with JsonInt n -> if n >= 0 then n else failwith "Negative number" | _ -> failwith "Expected natural number"
let field (j:json) (k:string) : ML json =
  expect ("Missing configuration field " ^ k) (get k (fields j))
let label (j:json) (k:string) = str (field j k)
let index (j:json) (k:string) = num (field j k)
let array (j:json) (k:string) = items (field j k)
let safe_relative (s:string) =
  nonempty s && L.for_all (fun part -> part <> "" && part <> ".." && part <> ".") (parts s)

let evaluate (cwd:string) (configs:list string) : ML (list json) =
  with_file (fun fn ->
    let code = spawn cwd [] (["pkl";"eval";"--module-output-separator=,";"-f";"json";"-o";fn] @ configs) 120 in
    demand (code=0) ("Pkl evaluation failed, exit " ^ show code);
    let values = items (parse ("[" ^ read fn ^ "]")) in
    demand (L.length values = L.length configs) "Pkl did not resolve every config";
    values)
