module Summary

open FStar.List.Tot
open FStar.Tactics.V2
open Plan

let describe (b:batch) : string & nat =
  b.resolved.at_source.requirement_id, length b.cases

let counts =
  match prepare Source.clauses with
  | Ready bs -> FStar.List.Tot.map describe bs
  | Gap origin -> [origin.Domain.requirement_id, 0]

let show_plan () : Lemma True =
  assert True by (
    let summary = norm_term [delta; iota; zeta; primops] (`counts) in
    print (term_to_string summary);
    trivial ()
  )
