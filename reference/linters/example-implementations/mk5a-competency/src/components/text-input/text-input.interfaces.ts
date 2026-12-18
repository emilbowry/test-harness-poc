import type {
    Dispatch,
    FunctionComponent,
    InputHTMLAttributes,
    RefObject,
    SetStateAction,
    TextareaHTMLAttributes,
} from "react";

interface ISetValue<S extends string> extends Dispatch<SetStateAction<S>> {}

interface IField extends HTMLInputElement {}

interface IArea extends HTMLTextAreaElement {}

interface IFieldRef<E extends HTMLElement> extends RefObject<E | null> {}

interface IInputProps extends InputHTMLAttributes<HTMLInputElement> {}

interface IInputControl extends FunctionComponent<IInputProps> {}

interface IAreaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {}

interface IAreaControl extends FunctionComponent<IAreaProps> {}

export type {
    IArea,
    IAreaControl,
    IAreaProps,
    IField,
    IFieldRef,
    IInputControl,
    IInputProps,
    ISetValue,
};
