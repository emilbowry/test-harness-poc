module Session.Law

type record_times = { session : option int; token : int }
type region = | Rollback | Active | Deadline
type observation = { effective : int; expired : bool }
type system = record_times -> int -> Tot observation

let window : int = 172800000  (* 48 hours in milliseconds *)
let deadline (r:record_times) : int =
  match r.session with Some d -> d | None -> r.token

let classify (d now:int) : region =
  if now < d - window then Rollback else if now < d then Active else Deadline

let decision (place:region) : bool =
  match place with Active -> false | Rollback | Deadline -> true

let witness : system = fun r now ->
  let d = deadline r in
  { effective = d; expired = decision (classify d now) }

(* Independent clauses for 1.2.1-5 over a common observation. *)
let conforms (r:record_times) (now:int) (result:observation) : bool =
  let d = result.effective in
  (match r.session with Some t -> d = t | None -> d = r.token) &&
  (now >= d - window || result.expired) &&
  (now < d - window || now >= d || not result.expired) &&
  (now < d || result.expired)

let satisfies (sys:system) : prop =
  forall (r:record_times) (now:int). conforms r now (sys r now)

let lemma_case (r:record_times) (now:int) : Lemma (conforms r now (witness r now)) =
  match r.session with None -> () | Some _ -> ()

let lemma_conforms () : Lemma (satisfies witness) =
  FStar.Classical.forall_intro_2 #record_times #(fun _ -> int)
    #(fun r now -> conforms r now (witness r now)) lemma_case

let unique_result (r:record_times) (now:int) (v w:observation)
  : Lemma (requires (conforms r now v /\ conforms r now w)) (ensures (v == w)) =
  match r.session with None -> () | Some _ -> ()

let unique (sys:system) (r:record_times) (now:int)
  : Lemma (requires satisfies sys) (ensures sys r now == witness r now) =
  lemma_case r now;
  unique_result r now (sys r now) (witness r now)

let all_regions (r:record_times) (place:region)
  : Lemma (exists now. classify (deadline r) now == place) =
  let d = deadline r in
  match place with
  | Rollback -> assert (classify d (d-window-1) == Rollback)
  | Active -> assert (classify d (d-window) == Active)
  | Deadline -> assert (classify d d == Deadline)
