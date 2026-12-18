import type {
    INativeNode,
} from "../../../engine/native/native.interfaces.ts";
import type {
    TNativeNodeArg,
} from "../../../engine/native/native.types.ts";
import type { TNativeFinding } from "../dedupe/dedupe.types.ts";

type TBoundaryExportFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "inline export scatters the boundary surface",
    "export through the single grouped export type statement"
>;

type TForeignStatementFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "non-interface declaration in the boundary file",
    "the boundary holds external contracts and imports only"
>;

type TForeignStatementStep = <TNode extends INativeNode>(
    ...args: TNativeNodeArg<TNode>
) => TForeignStatementFinding<TNode>;
export type {
    TBoundaryExportFinding,
    TForeignStatementFinding,
    TForeignStatementStep,
};
