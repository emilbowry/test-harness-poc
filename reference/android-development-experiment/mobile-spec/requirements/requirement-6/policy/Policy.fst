module Policy

module L = FStar.List.Tot

(* This is the policy slice of one immutable pin. Every ordered position
   carries its capabilities. Keys are unique within a pin for lossless
   projection to a string-keyed capability table. *)
type capability = {commit:bool; propagate:bool}
type stage = {key:string; grants:capability}
let stage_key (s:stage) = s.key
type pinned = {
  identity:string;
  stages:xs:list stage{L.noRepeats (L.map stage_key xs)}
}

type query = {pin:pinned; position:int}
type slot = | Active : stage -> slot | Terminal | Outside
type presentation = {label:string; remediation:bool}

(* Look up by consuming the ordered stages. A terminal position is a
   different outcome from a position that the policy does not describe. *)
let rec locate (xs:list stage) (i:int) : Tot slot (decreases xs) =
  if i < 0 then Outside
  else match xs with
    | [] -> if i = 0 then Terminal else Outside
    | s::rest -> if i = 0 then Active s else locate rest (i-1)

let role_of (place:slot) = match place with Active s -> Some s.key | _ -> None
let grants_of (place:slot) = match place with Active s -> Some s.grants | _ -> None
let display (place:slot) : presentation =
  match place with
  | Active s -> {label=s.key; remediation=s.grants.commit && not s.grants.propagate}
  | Terminal -> {label="Closed"; remediation=false}
  | Outside -> {label="Unknown phase"; remediation=false}

let lookup (q:query) = role_of (locate q.pin.stages q.position)
let present (q:query) = display (locate q.pin.stages q.position)

(* The independent relation uses an absolute index and the length of the
   supplied policy. Its definition does not call locate or display. *)
let active (q:query) = 0 <= q.position && q.position < L.length q.pin.stages
let terminal (q:query) = q.position = L.length q.pin.stages
let outside (q:query) = q.position < 0 || q.position > L.length q.pin.stages
let current (q:query{active q}) = L.index q.pin.stages q.position

let role_active (q:query) (v:option string) =
  if active q then v = Some (current q).key else true
let role_terminal (q:query) (v:option string) = not (terminal q) || v = None
let role_outside (q:query) (v:option string) = not (outside q) || v = None

let label_active (q:query) (v:presentation) =
  if active q then v.label = (current q).key else true
let label_terminal (q:query) (v:presentation) = not (terminal q) || v.label = "Closed"
let label_outside (q:query) (v:presentation) = not (outside q) || v.label = "Unknown phase"
let require_remediation (q:query) (v:presentation) =
  if active q then
    let grant = (current q).grants in
    not grant.commit || grant.propagate || v.remediation
  else true
let skip_remediation (q:query) (v:presentation) =
  if active q then
    let grant = (current q).grants in
    (grant.commit && not grant.propagate) || not v.remediation
  else true
let inactive_remediation (q:query) (v:presentation) = active q || not v.remediation
