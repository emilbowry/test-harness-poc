import type { IFragment } from "./metadata-line.interfaces";

type TSeparator = " · ";

type TItems = ["Updated 2 hours ago", "3 photos", "", "v4"];

type TItemCell = [string];

type TIsPresent = (...cell: TItemCell) => boolean;

type TFragmentCell<S extends string> = [S, number];

type TToFragment = <S extends string>(
    ...cell: TFragmentCell<S>
) => IFragment<S>;

export type {
    TFragmentCell,
    TIsPresent,
    TItemCell,
    TItems,
    TSeparator,
    TToFragment,
};
