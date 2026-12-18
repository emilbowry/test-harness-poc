module Tagged

// Names at a use site identify definitions. Occurrences in a history are separate.
type site = {
  uid : string;
  parents : list string;
  guard : Generate.modifier string string string string;
  owner : string;
  arguments : list (string & string);
  links : list (string & string)
}

type sentence = { site : site; verb : string; bound : option Domain.limit }

// Distinguish a definition from its application to an observed value.
type relation =
  | ScalarSequence
  | RequireDecision
  | CountClean : Domain.limit -> relation
  | DefineClean
  | ObserveTrim
  | PendingCue
  | NoAddedRequest
  | RetainSubmitted
  | CountDeliveries
  | ExactPayload
  | ClearCompleted
  | PreserveEdit
  | Deferred : string -> relation

type obligation = { context : site; law : relation }
