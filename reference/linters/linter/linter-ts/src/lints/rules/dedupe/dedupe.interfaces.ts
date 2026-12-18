import type {
    InterfaceDeclaration as NativeInterfaceDeclaration,
    NodeArray as NativeNodeArray,
    TemplateHead as NativeTemplateHead,
    TemplateLiteralTypeSpan as NativeTemplateLiteralTypeSpan,
    TypeAliasDeclaration as NativeTypeAliasDeclaration,
    TypeParameterDeclaration as NativeTypeParameterDeclaration,
} from "typescript7/unstable/ast";
import type { SourceFileMetadata } from "typescript7/unstable/proto";

interface IAliasDecl extends NativeTypeAliasDeclaration {}

interface IWrapDecl extends NativeInterfaceDeclaration {}

interface ITypeParamDecl extends NativeTypeParameterDeclaration {}

interface ITypeParamList
    extends NativeNodeArray<NativeTypeParameterDeclaration> {}

interface ITemplateHeadToken extends NativeTemplateHead {}

interface ITemplateSpanDecl extends NativeTemplateLiteralTypeSpan {}

interface ISourceMeta extends SourceFileMetadata {}
export type {
    IAliasDecl,
    ISourceMeta,
    ITemplateHeadToken,
    ITemplateSpanDecl,
    ITypeParamDecl,
    ITypeParamList,
    IWrapDecl,
};
