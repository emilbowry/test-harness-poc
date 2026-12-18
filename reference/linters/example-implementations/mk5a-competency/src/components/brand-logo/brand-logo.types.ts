type TSvg = `<svg${string}</svg>`;

type TUriPrefix = "data:image/svg+xml;utf8,";

type TDataUri = `${TUriPrefix}${string}`;

type TInkArgs<S extends TSvg> = [boolean, S, S];

type TInkOf = <S extends TSvg>(...args: TInkArgs<S>) => S;

type TLogoHeight = 28;

export type {
    TDataUri,
    TInkArgs,
    TInkOf,
    TLogoHeight,
    TSvg,
    TUriPrefix,
};
