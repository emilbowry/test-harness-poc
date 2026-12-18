module AccessProof
open Access

let exact_result (s:context) (o:observation)
  : Lemma (permitted s o <==> canonical o == witness s) =
  match o.controls with NoneOffered | Complete | PassFail | FailPass -> ()

let membership_does_not_change_creation (s:context)
  : Lemma ((witness s).create_edit == (witness ({s with member=not s.member})).create_edit) = ()

let nonmember_no_controls (s:context)
  : Lemma (requires (not s.member)) (ensures (witness s).controls == NoneOffered) = ()

let markers_preserve_decisions (s:context) (m:list (string * string))
  : Lemma (witness s == witness {s with markers=m}) = ()
