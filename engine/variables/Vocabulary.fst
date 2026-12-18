module Vocabulary
open FStar.List.Tot

type definition = {
  role:string;
  phrase:string;
  bound:option Domain.limit;
  needs:list string;
  binds:list string;
  uses:list (string & string);
  owners:list string
}

let define_bounded (id role phrase:string) (bound:option Domain.limit) (needs binds:list string)
  (uses:list (string & string)) (owners:list string) =
  id, {role; phrase; bound; needs; binds; uses; owners}

let define (id role phrase:string) (needs binds:list string)
  (uses:list (string & string)) (owners:list string) =
  define_bounded id role phrase None needs binds uses owners

let shared = [
  define "form" "object" "submission form"
    [] [] [] [];
  define "draft-value" "object" "draft text"
    [] [] [] [];
  define "sanitiser" "object" "standalone sanitiser"
    ["export"] ["argument"] [("draft-text","alphabet")] [];
  define "edit" "event" "a worker edits a draft"
    [] ["edit"; "argument"] [("draft-text","alphabet")] [];
  define "repeat-attempt" "event" "the worker attempts to activate Submit again"
    ["interval"] ["repeat"] [] [];
  define "failure" "condition" "a submission fails with a retryable error before any further edit"
    [] ["submitted"; "recovery"] [("draft-text","alphabet")] [];
  define "export" "feature" "a standalone sanitiser is provided"
    [] ["export"] [] [];
  define "decision" "action" "determine whether the edited draft is eligible for submission"
    ["edit"] ["decision"] [] ["form"];
  define_bounded "gate" "action" "classify this draft as eligible exactly when the trimmed spelling of this edit contains one to five Unicode scalar values"
    (Some 5) ["edit"; "decision"] [] [("clean","strip")] ["form"];
  define "strip" "action" "remove only the leading and trailing U+0020 spaces from the supplied text"
    ["argument"] [] [] ["form"; "sanitiser"];
  define "no-extra" "action" "issue no additional request in response to that attempt"
    ["interval"; "repeat"] [] [] ["form"];
  define "retain" "action" "retain the exact draft spelling supplied for that submission"
    ["submitted"; "recovery"] [] [] ["form"];
  define "alphabet" "action" "consist of a finite sequence of Unicode scalar values, including the empty sequence"
    [] [] [] ["draft-value"]
]

let small = [
  define "waiting" "state" "a submission is awaiting a reply"
    [] ["interval"; "attempt"] [] [];
  define "show-pending" "action" "indicate that this submission is pending"
    ["interval"; "attempt"] [] [] ["form"]
]

let extended = [
  define "occupied" "state" "an attempt occupies the form"
    [] ["interval"; "attempt"] [] [];
  define "show-pending" "action" "show that attempt as pending at each presentation"
    ["interval"; "attempt"] [] [] ["form"];
  define "editable" "action" "allow the worker to edit the draft"
    ["interval"] [] [] ["form"];
  define "launch" "event" "a worker opens a new form"
    [] ["launch"] [] [];
  define "fresh-view" "action" "present an empty draft with no submission status"
    ["launch"] [] [] ["form"];
  define "advertise" "action" "present the availability of its submission actions consistently through every supported interaction route"
    [] ["controls"] [] ["form"];
  define "submit-rule" "action" "make Submit available exactly when the current draft is eligible and no attempt occupies the form"
    ["controls"] [] [("classify","gate"); ("pending","occupied")] ["form"];
  define "retry-rule" "action" "make Retry available exactly when the latest attempt has a retryable failure on the current draft revision and no attempt occupies the form"
    ["controls"] [] [("pending","occupied")] ["form"];
  define "press" "event" "a worker attempts a submission action"
    [] ["press"] [] [];
  define "admit" "action" "start exactly one attempt for an available action and none for an unavailable action"
    ["press"] ["permission"] [("enable-submit","submit-rule"); ("enable-retry","retry-rule")] ["form"];
  define "new-press" "condition" "the permitted action is Submit"
    ["press"; "permission"] ["new"] [] [];
  define "retry-press" "condition" "the permitted action is Retry"
    ["press"; "permission"] ["retry"] [] [];
  define "snapshot" "action" "start a fresh submission of the current draft revision"
    ["new"] [] [] ["form"];
  define "replay-snapshot" "action" "start a new attempt for the same submission and draft revision"
    ["retry"] [] [] ["form"];
  define "message" "object" "received request"
    ["reception"] [] [] [];
  define "receipt" "event" "the receiver obtains a submission request"
    [] ["reception"] [] [];
  define "source" "action" "correspond to exactly one earlier permitted activation"
    ["reception"] [] [("enable-submit","submit-rule"); ("enable-retry","retry-rule")] ["message"];
  define "start" "event" "a worker invokes an available submission action"
    [] ["submitted"; "attempt"] [("enable-submit","submit-rule"); ("enable-retry","retry-rule")] [];
  define "deliver" "action" "deliver exactly one request to the receiver if the transport admits delivery and none if the connection is refused"
    ["attempt"] ["exchange"] [] ["form"];
  define "received" "event" "the receiver obtains this attempt’s request"
    ["attempt"; "exchange"] ["reception"] [] [];
  define "send-clean" "action" "carry the trimmed text of the submitted revision"
    ["reception"; "submitted"] [] [("clean","strip")] ["message"];
  define "metadata" "action" "use the agreed destination, method and content type"
    ["reception"; "exchange"] [] [] ["message"];
  define "key" "action" "carry the stable key of its logical submission"
    ["reception"; "exchange"] [] [] ["message"];
  define "publish" "action" "display the outcome selected by the first timely result or the expiry of that attempt"
    ["attempt"] ["outcome"] [] ["form"];
  define "accepted" "condition" "the attempt succeeds"
    ["outcome"] ["accepted"] [] [];
  define "rejected" "condition" "the service rejects the draft"
    ["outcome"] ["rejected"] [] [];
  define "transient" "condition" "the attempt has a retryable outcome"
    ["outcome"] ["transient"] [] [];
  define "silent" "condition" "no result arrives before the logical deadline"
    ["outcome"] ["expiry"] [] [];
  define "confirmed" "action" "display confirmation for its submitted text"
    ["accepted"; "submitted"] [] [("clean","strip")] ["form"];
  define "rejected-view" "action" "show a validation error"
    ["rejected"] [] [] ["form"];
  define "error-view" "action" "show a recovery error"
    ["transient"] [] [] ["form"];
  define "deadline" "action" "enter recovery at that deadline"
    ["expiry"] [] [] ["form"];
  define "unlock" "action" "release this attempt’s restriction on submission at the completion checkpoint"
    ["outcome"] [] [] ["form"];
  define "current-text" "action" "preserve the latest draft revision through completion"
    ["outcome"] [] [] ["form"];
  define "displayed" "event" "a confirmation appears"
    [] ["confirmation"] [] [];
  define "prior-success" "action" "have received a timely successful acknowledgement for the current attempt"
    ["confirmation"] [] [] ["form"];
  define "prior-pending" "action" "have visibly indicated that attempt as pending before the confirmation"
    ["confirmation"] [] [] ["form"];
  define "late" "event" "an outcome arrives for an already resolved attempt"
    [] ["obsolete"] [] [];
  define "unchanged" "action" "preserve the current draft, status and available actions"
    ["obsolete"] [] [] ["form"];
  define "replay-service" "feature" "the service supports replay protection"
    [] ["replay"] [] [];
  define "endpoint" "object" "receiver"
    ["replay"] [] [] [];
  define "commit-once" "action" "record exactly one contribution per distinct accepted submission key"
    ["replay"] [] [] ["endpoint"];
  define "interaction" "event" "a worker interacts with one form"
    [] ["interaction"] [] [];
  define "others" "object" "other open forms"
    ["interaction"] [] [] [];
  define "unaffected" "action" "behave as they would without that interaction"
    ["interaction"] [] [] ["others"];
  define "platforms" "feature" "several clients support the same interaction"
    [] ["platforms"] [] [];
  define "clients" "object" "supported clients"
    ["platforms"] [] [] [];
  define "agree" "action" "agree on the common observations under equivalent histories"
    ["platforms"] [] [] ["clients"];
  define "timed-run" "feature" "the reference performance conditions hold"
    [] ["timed"] [] [];
  define "within-budget" "action" "display confirmation within the agreed time from activation"
    ["timed"] [] [] ["form"]
]

let names (trial:bool) = shared @ (if trial then extended else small)
