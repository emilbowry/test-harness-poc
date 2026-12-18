module Suite
open Conformance
let operations = [
  distinguish Coordination.checkout Coordination.checkout_laws Coordination.checkout_complete Coordination.checkout_consistent;
  distinguish Coordination.delivery Coordination.delivery_laws Coordination.delivery_complete Coordination.delivery_consistent;
  distinguish Uploads.spec Uploads.laws Uploads.complete Uploads.consistent;
  distinguish Row.spec Row.laws Row.complete Row.consistent;
  distinguish Batch.spec Batch.laws Batch.complete Batch.consistent]
