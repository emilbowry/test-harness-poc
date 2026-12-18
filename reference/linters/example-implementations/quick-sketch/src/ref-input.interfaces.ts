import type {
    FunctionComponent,
    PropsWithChildren,
    RefAttributes,
} from "react";
// All external API's must be wrapped at the boundary with an interface 
// to enforce purity
interface IRefInputProps extends
    PropsWithChildren,
    RefAttributes<HTMLInputElement> {}

interface IRefInput extends FunctionComponent<IRefInputProps> {}

export type { IRefInput, IRefInputProps };
