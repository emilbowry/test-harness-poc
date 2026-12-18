type TCallbackSource = "alpha" | "beta";

type TCallbackResult<S extends TCallbackSource> = `${S}!`;

type TCallbackSourceCell<S extends TCallbackSource> = [S];

type TRenderCallback = <S extends TCallbackSource>(
    ...args: TCallbackSourceCell<S>
) => TCallbackResult<S>;

type TApplyCallbackArgs<S extends TCallbackSource> = [TRenderCallback, S];

type TApplyCallback = <S extends TCallbackSource>(
    ...args: TApplyCallbackArgs<S>
) => TCallbackResult<S>;

export type {
    TApplyCallback,
    TApplyCallbackArgs,
    TCallbackResult,
    TCallbackSource,
    TCallbackSourceCell,
    TRenderCallback,
};
