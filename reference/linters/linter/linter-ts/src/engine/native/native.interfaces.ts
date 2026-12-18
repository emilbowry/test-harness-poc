import type {
    Node as NativeNode,
    SourceFile as NativeSourceFile,
} from "typescript7/unstable/ast";
import type { UpdateSnapshotParams } from "typescript7/unstable/proto";
import type {
    API,
    Checker,
    Program as NativeProgram,
    Project as NativeProject,
    Snapshot,
    Symbol as NativeSymbol,
    Type as NativeType,
} from "typescript7/unstable/sync";

interface INativeApi extends API {}

interface INativeSnapshot extends Snapshot {}

interface INativeProject extends NativeProject {}

interface INativeProgram extends NativeProgram {}

interface INativeChecker extends Checker {}

interface INativeType extends NativeType {}

interface INativeSymbol extends NativeSymbol {}

interface INativeNode extends NativeNode {}

interface INativeSourceFile extends NativeSourceFile {}

interface INativeSnapshotParams extends UpdateSnapshotParams {}
export type {
    INativeApi,
    INativeChecker,
    INativeNode,
    INativeProgram,
    INativeProject,
    INativeSnapshot,
    INativeSnapshotParams,
    INativeSourceFile,
    INativeSymbol,
    INativeType,
};
