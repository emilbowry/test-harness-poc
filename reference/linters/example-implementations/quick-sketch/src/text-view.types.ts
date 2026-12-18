import type {
    IAsyncError,
    IAsyncPromise,
    IAsyncResponse,
    ISetAsyncState,
} from "./text-view.interfaces";

type TLoading = ["loading", "loading"];

type TResponseText<R extends IAsyncResponse, T extends string> = [T, R];

type TSuccess<R extends IAsyncResponse, T extends string> = [
    "success",
    T,
    R,
];

type TFailure<E extends IAsyncError> = ["error", E];

type TSettledText =
    | TSuccess<IAsyncResponse, string>
    | TFailure<IAsyncError>;

type TTextState = TLoading | TSettledText;

type TResponseCell<R extends IAsyncResponse> = [R];

type TStringCell<T extends string> = [T];

type TErrorCell<E extends IAsyncError> = [E];

type TResponseTextCell<R extends IAsyncResponse, T extends string> = [
    TResponseText<R, T>,
];

type TTextPairer<R extends IAsyncResponse> = <T extends string>(
    ...text: TStringCell<T>
) => TResponseText<R, T>;

type TMakeTextPairer = <R extends IAsyncResponse>(
    ...response: TResponseCell<R>
) => TTextPairer<R>;

type TReadResponse = <R extends IAsyncResponse>(
    ...response: TResponseCell<R>
) => IAsyncPromise<TResponseText<R, string>>;

type TToSuccess = <R extends IAsyncResponse, T extends string>(
    ...result: TResponseTextCell<R, T>
) => TSuccess<R, T>;

type TToFailure = <E extends IAsyncError>(
    ...error: TErrorCell<E>
) => TFailure<E>;

type TFetchWire<U extends string> = [IAsyncPromise<TTextState>, U];

type TFetchText = <U extends string>(...url: TStringCell<U>) => TFetchWire<U>;

type TLoadDep =
    | ISetAsyncState<TTextState>
    | string;

type TLoadList = [
    ISetAsyncState<TTextState>,
    string,
    ...Array<TLoadDep>,
];

type TLoadWire<T extends Array<TLoadDep>> = [VoidFunction, T];

type TMakeLoad = <T extends TLoadList>(...deps: T) => TLoadWire<T>;

type TLoadingCell<L extends TLoading> = [L];

type TLoadingPresentation<L extends TLoading> = ["loading", L];

type TSettledPresentation<S extends TSettledText> = [string, S];

type TTextPresentation = [string, TTextState];

type TPresentLoading = <L extends TLoading>(
    ...state: TLoadingCell<L>
) => TLoadingPresentation<L>;

type TPresentSettled = <S extends TSettledText>(
    ...state: TSettledCell<S>
) => TSettledPresentation<S>;

type TSettledCell<S extends TSettledText> = [S];

export type {
    TErrorCell,
    TFailure,
    TFetchText,
    TFetchWire,
    TLoading,
    TLoadingCell,
    TLoadingPresentation,
    TLoadDep,
    TLoadList,
    TLoadWire,
    TMakeLoad,
    TMakeTextPairer,
    TPresentLoading,
    TPresentSettled,
    TReadResponse,
    TResponseCell,
    TResponseText,
    TResponseTextCell,
    TSettledPresentation,
    TSettledCell,
    TSettledText,
    TSuccess,
    TStringCell,
    TTextPairer,
    TTextPresentation,
    TTextState,
    TToFailure,
    TToSuccess,
};
