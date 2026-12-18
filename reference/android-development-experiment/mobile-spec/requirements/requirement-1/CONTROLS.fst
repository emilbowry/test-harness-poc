module Worker.Controls

module T = Session.Law
module C = Configuration.Law

(* 1.2.3–4. A changed duration must not be able to move both the test
   fixture and the expected result. Keep these instants independent of
   the model's window, deadline and classification helpers. *)
let forty_eight_hours (d:int) =
  let r : T.record_times = {session=None; token=d} in
  (T.witness r (d - 172800000)).expired == false /\
  (T.witness r (d - 172800001)).expired == true

let fixed_boundary (d:int) : Lemma (forty_eight_hours d) = ()

(* 1.3.4. The raw first character is decisive, even if another underscore
   appears later. No assumption about the URL resolver is required. *)
let leading_separator (i:C.input) (tail:list FStar.String.char) (resolve:C.resolver)
  : Lemma (requires (i.pool <> "" /\ i.client <> "" /\ i.url <> "" /\
                     FStar.String.list_of_string i.pool == '_'::tail))
          (ensures (C.witness resolve i == C.Rejected (C.Unstructured i.pool))) =
  C.lemma_split_first [] tail
