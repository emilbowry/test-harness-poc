open Conformance

let rec json : json -> Yojson.Safe.t = function
  | JNull -> `Null
  | JBool b -> `Bool b
  | JInt i -> `Intlit (Prims.string_of_int i)
  | JStr s -> `String s
  | JArr items -> `List (List.map json items)
  | JObj fields -> `Assoc (List.map (fun (k,v) -> k, json v) fields)

let rec value : Yojson.Safe.t -> json = function
  | `Null -> JNull
  | `Bool b -> JBool b
  | `Int i -> JInt (Prims.of_int i)
  | `Intlit s -> JInt (Z.of_string s)
  | `String s -> JStr s
  | `List xs -> JArr (List.map value xs)
  | `Assoc fields -> JObj (List.map (fun (k,v) -> k, value v) fields)
  | _ -> failwith "Unsupported wire value"

let evaluate operations =
  let index = Hashtbl.create 100 in
  List.iter (fun (Projected (_, judges)) ->
    List.iter (fun (id, judge) ->
      if Hashtbl.mem index id then failwith ("Duplicate predicate " ^ id);
      Hashtbl.add index id judge) judges) operations;
  let check = function
    | `List [`String id; observed] ->
        let judge = match Hashtbl.find_opt index id with
          | Some judge -> judge
          | None -> failwith ("Unknown predicate " ^ id) in
        let result = match judge (value observed) with
          | None -> `Null
          | Some probe -> json probe in
        `List [`String id; result]
    | _ -> failwith "Expected a predicate ID and an observation" in
  let requests = Yojson.Safe.from_channel stdin |> Yojson.Safe.Util.to_list in
  `List (List.map check requests)

let () =
  let result = match Array.to_list Sys.argv with
    | [_] -> `List (List.map (fun (Projected (op, _)) -> json op) Suite.operations)
    | [_; "--evaluate"] -> evaluate Suite.operations
    | _ -> failwith "Unknown driver command" in
  Yojson.Safe.to_channel stdout result
