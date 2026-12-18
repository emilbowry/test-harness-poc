(* Use the pinned F* parser's source ranges, before desugaring. Do not descend
   into declaration signatures, patterns, refinement types, implicit arguments,
   attributes, quotes, proofs or tactics. Every candidate must still be checked
   by F* in its original module. *)
open Fstarcompiler
open FStarC_Parser_AST
module R = FStarC_Range_Ops

let emit kind text range =
  let pos p = [`Int (Z.to_int (R.line_of_pos p)); `Int (Z.to_int (R.col_of_pos p))] in
  let site = [`String kind; `String text] @ pos (R.start_of_range range) @ pos (R.end_of_range range) in
  print_endline (Yojson.Safe.to_string (`List site))

let rec visit term =
  let visit_branch (_, guard, rhs) = Option.iter visit guard; visit rhs in
  let visit_arg (arg, imp) = match imp with Nothing | Infix -> visit arg | _ -> () in
  match term.tm with
  | Const (FStarC_Const.Const_bool b) -> emit "boolean" (string_of_bool b) term.range
  | Const (FStarC_Const.Const_int (i, None)) -> emit "integer" i term.range
  | Op (id, args) ->
      (match id.idText, args with
       | "~", [_] -> emit "negation" "~" id.idRange
       | ("&&" | "/\\") as op, [left; right] ->
           emit "binary" op id.idRange;
           List.iter (fun (t:term) -> emit "conjunct" op t.range) [left; right]
       | op, [_; _] -> emit "binary" op id.idRange
       | _ -> ());
      List.iter visit args
  | App (f, arg, imp) ->
      (match f.tm with
       | Var name when name.str = "not" && imp = Nothing -> emit "negation" "not" f.range
       | _ -> visit f);
      visit_arg (arg, imp)
  | Abs (_, e) | Ascribed (e, _, _, _) | Paren e | LetOpen (_, e)
  | Project (e, _) | QForall (_, _, e) | QExists (_, _, e) -> visit e
  | If (p, _, _, yes, no) -> visit p; visit yes; visit no
  | Match (e, _, _, branches) | TryWith (e, branches) ->
      visit e; List.iter visit_branch branches
  | Function (branches, _) -> List.iter visit_branch branches
  | Let (_, bindings, e) -> List.iter (fun (_, (_, v)) -> visit v) bindings; visit e
  | Seq (x, y) | Bind (_, x, y) -> visit x; visit y
  | Record (base, fields) -> Option.iter visit base; List.iter (fun (_, v) -> visit v) fields
  | Construct (_, args) -> List.iter visit_arg args
  | ListLiteral values | SeqLiteral values -> List.iter visit values
  | _ -> ()

let rec named name p =
  match p.pat with
  | PatVar (id, _, _) -> id.idText = name
  | PatAscribed (p, _) | PatApp (p, _) -> named name p
  | _ -> false

let () =
  let name = Sys.argv.(2) in
  let bindings d = match d.d with TopLevelLet (_, bs) -> bs | _ -> [] in
  let file, _ = FStarC_Parser_Driver.parse_file Sys.argv.(1) in
  let decls = match file with Module m -> m.decls | _ -> failwith "Expected an F* module" in
  match List.concat_map bindings decls |> List.filter (fun (p, _) -> named name p) with
  | [_, rhs] -> visit rhs
  | _ -> failwith ("Expected exactly one top-level let binding for " ^ name)
