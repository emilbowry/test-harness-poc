import type {
    INativeNode,
    INativeProgram,
    INativeProject,
    INativeSourceFile,
} from "../../../engine/native/native.interfaces.ts";
import type {
    IAliasDecl,
    ITypeParamDecl,
} from "../dedupe/dedupe.interfaces.ts";
import type {
    TAliasOf,
    TDedupeBatch,
    TFetchedTypes,
    TFileOf,
    TFormSite,
    TMaybeNativeTypeArg,
    TNativeFinding,
    TProjectOf,
    TTextBatch,
} from "../dedupe/dedupe.types.ts";
import type {
    TTextArg,
} from "../provenance-comments/provenance-comments.types.ts";
import type { IUnionKind } from "./unify.interfaces.ts";

type TEndpointG<TText extends string> = [TText, boolean, number];

type TEndpoint = TEndpointG<string>;

type TRefSeed = TTextBatch<INativeNode>;

type TRefSeedList = Array<TRefSeed>;

type TArrowPreG<TAlias extends IAliasDecl> = [
    TAlias,
    TFormSite,
    TRefSeedList,
    TRefSeedList,
];

type TArrowPre = TArrowPreG<IAliasDecl>;

type TArrowFactG<TAlias extends IAliasDecl> = [
    TAlias,
    TFormSite,
    Array<TEndpoint>,
    Array<TEndpoint>,
];

type TArrowFact = TArrowFactG<IAliasDecl>;

type TFamilyFactG<TAlias extends IAliasDecl> = [
    TAlias,
    TFormSite,
    Array<string>,
    number,
    string,
];

type TFamilyFact = TFamilyFactG<IAliasDecl>;

type TUnifyFacts = [Array<TArrowFact>, Array<TFamilyFact>];

type TParallelFamilyFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "parallel families over one base differ only in leaves",
    "unify the families; parameterise the differing leaves"
>;

type TMismatchedConverseFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "converse arrows between unions of different sizes",
    "no bijection exists; fix a domain or keep one arrow"
>;

type TUndecidableConverseFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "converse arrows over non-enumerable endpoints",
    "carry the claim on named finite literal unions"
>;

type TEndpointArg = [TEndpoint];

type TEndpointListArg = [Array<TEndpoint>];

type TArrowFactArg = [TArrowFact];

type TArrowListArg = [Array<TArrowFact>];

type TFamilyFactArg = [TFamilyFact];

type TFamilyListArg = [Array<TFamilyFact>];

type TAliasOnlyArg = [IAliasDecl];

type TParamOnlyArg = [ITypeParamDecl];

type TUnionOnlyArg = [IUnionKind];

type TUnifyArmArgs<TPath extends string> = [TUnifyFacts, TPath];

type TEndpointTextDrainArg<TText extends string> = [TEndpointG<TText>];

type TSeedNodeDrainArg<TNode extends INativeNode> = [TTextBatch<TNode>];

type TFamilyFactHeadArg<TAlias extends IAliasDecl> = [TFamilyFactG<TAlias>];

type TArrowFactHeadArg<TAlias extends IAliasDecl> = [TArrowFactG<TAlias>];

type TArrowPresBatch<TFile extends INativeSourceFile> = [
    Array<TArrowPre>,
    TFile,
];

type TArrowPresDrainPair<TList extends Array<TArrowPre>> = [
    TList,
    INativeSourceFile,
];

type TArrowPresDrainArg<TList extends Array<TArrowPre>> = [
    TArrowPresDrainPair<TList>,
];

type TFamilyFactsBatch<TFile extends INativeSourceFile> = [
    Array<TFamilyFact>,
    TFile,
];

type TFamilyDrainPair<TList extends Array<TFamilyFact>> = [
    TList,
    INativeSourceFile,
];

type TFamilyDrainArg<TList extends Array<TFamilyFact>> = [
    TFamilyDrainPair<TList>,
];

type TSeedFoldPair<TProgram extends INativeProgram> = [
    TProgram,
    TRefSeedList,
];

type TSeedFoldArgs<TProgram extends INativeProgram> = [
    TSeedFoldPair<TProgram>,
    TArrowPre,
];

type TEndpointZipAcc<TGot extends TFetchedTypes> = [Array<TEndpoint>, TGot];

type TEndpointZipArgs<TGot extends TFetchedTypes> = [
    TEndpointZipAcc<TGot>,
    TRefSeed,
];

type TArrowZipAcc<TGot extends TFetchedTypes> = [
    Array<TArrowFact>,
    Array<TEndpoint>,
    TGot,
];

type TArrowZipArgs<TGot extends TFetchedTypes> = [
    TArrowZipAcc<TGot>,
    TArrowPre,
];

type TUnifyFactsBatch<TProject extends INativeProject> = [
    TUnifyFacts,
    TProject,
];

type TEndpointProbeStep = (...args: TEndpointArg) => boolean;

type TArrowFactProbeStep = (...args: TArrowFactArg) => boolean;

type TFamilyFactProbeStep = (...args: TFamilyFactArg) => boolean;

type TAliasProbeStep = (...args: TAliasOnlyArg) => boolean;

type TParamProbeStep = (...args: TParamOnlyArg) => boolean;

type TUnionCountStep = (...args: TUnionOnlyArg) => number;

type TMaybeCountStep = (...args: TMaybeNativeTypeArg) => number;

type TEndpointSeedStage = (...args: TEndpointArg) => TEndpointProbeStep;

type TEndpointListStage = (...args: TEndpointListArg) => TEndpointProbeStep;

type TArrowSeedStage = (...args: TArrowFactArg) => TArrowFactProbeStep;

type TArrowScanStage = (...args: TArrowListArg) => TArrowFactProbeStep;

type TFamilySeedStage = (...args: TFamilyFactArg) => TFamilyFactProbeStep;

type TFamilyPeersStage = (...args: TFamilyListArg) => TFamilyFactProbeStep;

type TArrowPathStage = (...args: TTextArg) => TArrowFactProbeStep;

type TFamilyPathStage = (...args: TTextArg) => TFamilyFactProbeStep;

type TEndpointTextDrainStep = <TText extends string>(
    ...args: TEndpointTextDrainArg<TText>
) => TText;

type TSeedNodeDrainStep = <TNode extends INativeNode>(
    ...args: TSeedNodeDrainArg<TNode>
) => TNode;

type TArrowPreStep = <TAlias extends IAliasDecl>(
    ...args: TAliasOf<TAlias>
) => TArrowPreG<TAlias>;

type TFamilyFactStep = <TAlias extends IAliasDecl>(
    ...args: TAliasOf<TAlias>
) => TFamilyFactG<TAlias>;

type TArrowPresStep = <TFile extends INativeSourceFile>(
    ...args: TFileOf<TFile>
) => TArrowPresBatch<TFile>;

type TArrowPresDrainStep = <TList extends Array<TArrowPre>>(
    ...args: TArrowPresDrainArg<TList>
) => TList;

type TFamilyFactsStep = <TFile extends INativeSourceFile>(
    ...args: TFileOf<TFile>
) => TFamilyFactsBatch<TFile>;

type TFamilyDrainStep = <TList extends Array<TFamilyFact>>(
    ...args: TFamilyDrainArg<TList>
) => TList;

type TSeedFoldStep = <TProgram extends INativeProgram>(
    ...args: TSeedFoldArgs<TProgram>
) => TSeedFoldPair<TProgram>;

type TEndpointZipStep = <TGot extends TFetchedTypes>(
    ...args: TEndpointZipArgs<TGot>
) => TEndpointZipAcc<TGot>;

type TArrowZipStep = <TGot extends TFetchedTypes>(
    ...args: TArrowZipArgs<TGot>
) => TArrowZipAcc<TGot>;

type TUnifyFactsStep = <TProject extends INativeProject>(
    ...args: TProjectOf<TProject>
) => TUnifyFactsBatch<TProject>;

type TUnifyArmStep = <TPath extends string>(
    ...args: TUnifyArmArgs<TPath>
) => TDedupeBatch<TPath>;

type TParallelFamilyStep = <TAlias extends IAliasDecl>(
    ...args: TFamilyFactHeadArg<TAlias>
) => TParallelFamilyFinding<TAlias>;

type TMismatchedConverseStep = <TAlias extends IAliasDecl>(
    ...args: TArrowFactHeadArg<TAlias>
) => TMismatchedConverseFinding<TAlias>;

type TUndecidableConverseStep = <TAlias extends IAliasDecl>(
    ...args: TArrowFactHeadArg<TAlias>
) => TUndecidableConverseFinding<TAlias>;
export type {
    TAliasOnlyArg,
    TAliasProbeStep,
    TArrowFact,
    TArrowFactArg,
    TArrowFactG,
    TArrowFactHeadArg,
    TArrowFactProbeStep,
    TArrowListArg,
    TArrowPathStage,
    TArrowPre,
    TArrowPreG,
    TArrowPresBatch,
    TArrowPresDrainArg,
    TArrowPresDrainPair,
    TArrowPresDrainStep,
    TArrowPresStep,
    TArrowPreStep,
    TArrowScanStage,
    TArrowSeedStage,
    TArrowZipAcc,
    TArrowZipArgs,
    TArrowZipStep,
    TEndpoint,
    TEndpointArg,
    TEndpointG,
    TEndpointListArg,
    TEndpointListStage,
    TEndpointProbeStep,
    TEndpointSeedStage,
    TEndpointTextDrainArg,
    TEndpointTextDrainStep,
    TEndpointZipAcc,
    TEndpointZipArgs,
    TEndpointZipStep,
    TFamilyDrainArg,
    TFamilyDrainPair,
    TFamilyDrainStep,
    TFamilyFact,
    TFamilyFactArg,
    TFamilyFactG,
    TFamilyFactHeadArg,
    TFamilyFactProbeStep,
    TFamilyFactsBatch,
    TFamilyFactsStep,
    TFamilyFactStep,
    TFamilyListArg,
    TFamilyPathStage,
    TFamilyPeersStage,
    TFamilySeedStage,
    TMaybeCountStep,
    TMismatchedConverseFinding,
    TMismatchedConverseStep,
    TParallelFamilyFinding,
    TParallelFamilyStep,
    TParamOnlyArg,
    TParamProbeStep,
    TRefSeed,
    TRefSeedList,
    TSeedFoldArgs,
    TSeedFoldPair,
    TSeedFoldStep,
    TSeedNodeDrainArg,
    TSeedNodeDrainStep,
    TUndecidableConverseFinding,
    TUndecidableConverseStep,
    TUnifyArmArgs,
    TUnifyArmStep,
    TUnifyFacts,
    TUnifyFactsBatch,
    TUnifyFactsStep,
    TUnionCountStep,
    TUnionOnlyArg,
};
