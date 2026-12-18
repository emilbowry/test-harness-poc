import { API } from "typescript7/unstable/sync";
import { SyntaxKind } from "typescript7/unstable/ast";
import type {
    INativeApi,
    INativeNode,
    INativeSnapshot,
} from "./native.interfaces.ts";
import type {
    TBucketGrowStep,
    TGroupFoldStep,
    TGroupIndex,
    TGroupPlaceStep,
    TGroupProbeStage,
    TGroupSeededStep,
    THeadStep,
    TMaybeGroupOf,
    TMaybeProject,
    TMaybeTypedOf,
    TNativeIsNodeStep,
    TNativeKindStage,
    TNativeNodeNumStep,
    TNativeWalkStage,
    TOpenStep,
    TTypedListProbeStep,
    TTypedNode,
    TTypeMatchStage,
    TTypePairStep,
} from "./native.types.ts";

const openSession: TOpenStep = (...params) => {
    const api: INativeApi = new API();
    const snapshot: INativeSnapshot = api.updateSnapshot(params[0]);
    const project: TMaybeProject = snapshot.getProjects()[0] ?? null;
    return [api, snapshot, project, params[0]];
};

const walkInto: TNativeWalkStage = (...cell) =>
    (...node) => {
        cell[0].push(node[0]);
        const descend: TNativeIsNodeStep = walkInto(cell[0]);
        node[0].forEachChild(descend);
        return node[0].kind < 0;
    };

const holdInto: TNativeWalkStage = (...cell) =>
    (...node) => {
        cell[0].push(node[0]);
        return node[0].kind < 0;
    };

const kindProbe: TNativeKindStage = (...kind) =>
    (...node) => node[0].kind === kind[0];

const hasParent: TNativeIsNodeStep = (...node) =>
    node[0].parent !== undefined;

const rawParentKindOf: TNativeNodeNumStep = (...node) => node[0].parent.kind;

const parentKindOf: TNativeNodeNumStep = (...node) => {
    const held: Array<INativeNode> = [node[0]].filter(hasParent);
    const kinds: Array<ReturnType<TNativeNodeNumStep>> = held
        .map(rawParentKindOf);
    return kinds[0] ?? SyntaxKind.Unknown;
};

const mutuallyAssignable: TTypeMatchStage = (...checker) =>
    (...pair) =>
        checker[0].isTypeAssignableTo(pair[0], pair[1]) &&
        checker[0].isTypeAssignableTo(pair[1], pair[0]);

const headTyped: THeadStep = (...list) => list[0][0] ?? null;

const groupMatches: TGroupProbeStage = (...seed) =>
    (...group) => {
        const lead: TMaybeTypedOf<TTypedNode> = headTyped(group[0]);
        const match: TTypePairStep = mutuallyAssignable(seed[0]);
        return lead !== null && match(seed[1][1], lead[1]);
    };

const growBucket: TBucketGrowStep = (...args) =>
    args[0] === null ? [args[1]] : args[0].concat([args[1]]);

const growGroup: TGroupPlaceStep = (...args) => {
    const after: TGroupIndex = args[1] + 1;
    const head: Array<typeof args[0][0]> = args[0].slice(0, args[1]);
    const tail: Array<typeof args[0][0]> = args[0].slice(after);
    const bucket: TMaybeGroupOf<typeof args[0][0][0]> = args[0][args[1]] ??
        null;
    const grown: Array<typeof args[0][0][0]> = growBucket(bucket, args[2]);
    return head.concat([grown], tail);
};

const placeTyped: TGroupPlaceStep = (...args) =>
    args[1] < 0
        ? args[0].concat([[args[2]]])
        : growGroup(args[0], args[1], args[2]);

const groupSeeded: TGroupSeededStep = (...args) => {
    const probe: TTypedListProbeStep = groupMatches(args[0], args[1]);
    const at: TGroupIndex = args[3].findIndex(probe);
    const placed: Array<typeof args[3][0]> = placeTyped(
        args[3],
        at,
        args[1],
    );
    return groupTyped(args[0], args[2], placed);
};

const groupTyped: TGroupFoldStep = (...args) => {
    const lead: TMaybeTypedOf<typeof args[1][0]> = headTyped(args[1]);
    const rest: Array<typeof args[1][0]> = args[1].slice(1);
    return lead === null
        ? args[2]
        : groupSeeded(args[0], lead, rest, args[2]);
};
export {
    groupTyped,
    holdInto,
    kindProbe,
    mutuallyAssignable,
    openSession,
    parentKindOf,
    walkInto,
};
