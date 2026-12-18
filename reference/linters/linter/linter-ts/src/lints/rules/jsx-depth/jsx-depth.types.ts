import type {
    INativeNode,
} from "../../../engine/native/native.interfaces.ts";
import type {
    TNativeNodeArg,
} from "../../../engine/native/native.types.ts";
import type { TNativeFinding } from "../dedupe/dedupe.types.ts";

type TJsxDepthFinding<TNode extends INativeNode> = TNativeFinding<
    TNode,
    "JSX returned from a function nests more than two levels",
    "split nested JSX into named child components"
>;

type TJsxDepthStep = <TNode extends INativeNode>(
    ...args: TNativeNodeArg<TNode>
) => TJsxDepthFinding<TNode>;
export type {
    TJsxDepthFinding,
    TJsxDepthStep,
};
