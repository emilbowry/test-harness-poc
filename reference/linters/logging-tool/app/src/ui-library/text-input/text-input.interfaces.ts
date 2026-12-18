import type {
    FunctionComponent,
    InputHTMLAttributes,
} from "react";

interface ITextInputProps extends InputHTMLAttributes<HTMLInputElement> {}

interface ITextInput extends FunctionComponent<ITextInputProps> {}

export type {
    ITextInput,
    ITextInputProps,
};
