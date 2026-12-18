module Authority
open Conformance
type kind = | Administrator | Maintainer
type request = {authority:kind; restore:bool; project:string}
let wire : codec request = {
  shape=record_of [("authority",text.shape);("restore",boolean.shape);("project",text.shape)] [];
  encode=(fun x -> JObj [("authority",JStr (match x.authority with
    | Administrator -> "administrator" | Maintainer -> "maintainer"));
    ("restore",JBool x.restore);("project",JStr x.project)])}
let roles (r:request) (activated:bool) =
  match r.authority with Administrator | Maintainer -> not activated
let rejected (x:request) : b:bool{roles x b} = false
let unique (x:request) (v w:bool) : Lemma
  (requires (roles x v /\ roles x w)) (ensures (v == w)) = ()
let admin = {authority=Administrator;restore=false;project="green"}
let maintainer = {authority=Maintainer;restore=false;project=""}
let spec : specification request bool = {
  title="accountActivation";extent="Fresh and persisted non-worker accounts at the activation boundary";
  input=wire;output=boolean;valid=roles;answer=rejected;unique=unique;
  controls=[("an active workspace is forbidden for both authorities", not (roles admin true) && not (roles maintainer true))];
  fixtures=[("administrator",admin);("administrator-reopen",{admin with restore=true});
            ("maintainer",maintainer);("maintainer-reopen",{maintainer with restore=true})]}
let allowed (_:request) (v:bool) = not v
let laws : list (clause request bool) = [
  {requirement=Ears.r_10_1_1;enabled=(fun x -> x.authority = Administrator);
   holds=allowed;violate=(fun _ _ -> true)};
  {requirement=Ears.r_10_1_2;enabled=(fun x -> x.authority = Maintainer);
   holds=allowed;violate=(fun _ _ -> true)}]
let complete (x:request) (v:bool) : Lemma (requires (clauses_hold laws x v))
   (ensures (roles x v)) = expand_tests laws x v; match x.authority with Administrator | Maintainer -> ()
let consistent (x:request) : Lemma (ensures (clauses_hold laws x (rejected x))) =
  expand_tests laws x (rejected x); match x.authority with Administrator | Maintainer -> ()
let operation = distinguish spec laws complete consistent
