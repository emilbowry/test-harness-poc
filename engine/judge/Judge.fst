module Judge

type verdict = | Pass | Fail | Unresolved | Outside

// The runner must establish the planned context before using the evidence.
// A missed trigger cannot pass, and an inactive clause has no converse.
let judge (#a:Type0) (p:Generate.point) (observed_active:option bool)
          (accepts:a -> Tot bool) (observed:option a) : verdict =
  match observed_active with
  | None -> Unresolved
  | Some actual ->
    if actual <> Generate.active p then Unresolved
    else if not actual then Outside
    else match observed with
      | None -> Unresolved
      | Some value -> if accepts value then Pass else Fail
