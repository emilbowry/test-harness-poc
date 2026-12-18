import type {
    CallExpression,
    ElementAccessExpression,
    FunctionDeclaration,
    PropertyAccessExpression,
    VariableStatement,
} from "typescript7/unstable/ast";

interface IPropAccess extends PropertyAccessExpression {}

interface IElementAccess extends ElementAccessExpression {}

interface ICallExpr extends CallExpression {}

interface IVarStatement extends VariableStatement {}

interface IFunctionDecl extends FunctionDeclaration {}
export type {
    ICallExpr,
    IElementAccess,
    IFunctionDecl,
    IPropAccess,
    IVarStatement,
};
