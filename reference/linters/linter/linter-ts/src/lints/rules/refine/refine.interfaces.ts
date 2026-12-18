import type {
    NodeHandle as NativeNodeHandle,
    ReferencedSymbolEntry as NativeReferencedSymbolEntry,
} from "typescript7/unstable/sync";

interface IRefHandle extends NativeNodeHandle {}

interface IRefEntry extends NativeReferencedSymbolEntry {}
export type { IRefEntry, IRefHandle };
