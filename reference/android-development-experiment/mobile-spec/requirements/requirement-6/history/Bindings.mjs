// Map the public comparison and zero-based visit index to domain observations.
// Do not parse timestamps, compute ordinals or select an opening in the adapter.
import * as ontology from '@visaris/ontology';
function sign(result) {
    if (!Number.isFinite(result)) throw Error('Invalid chronological comparison');
    return Math.sign(result);
}
export const compareCreatedAt = (a,b) => sign(ontology.compareCreatedAt(a,b));
export const compareDatumPresentationOrder = (a,b) => sign(ontology.compareDatumPresentationOrder(a,b));

// Ask the public phase operation about every supplied holding. A minimum
// across all nodes would hide an error on a non-minimal holding.
export const heldTotals = ({nodes, rows}) =>
    nodes.map(node => ontology.phase(rows.filter(row => row.node === node)));
