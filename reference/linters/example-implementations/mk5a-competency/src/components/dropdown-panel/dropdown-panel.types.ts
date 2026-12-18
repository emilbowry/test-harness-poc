import type { IStyle } from "../style/style.interfaces";
import type {
    IRect,
    ISetState,
    ISpanRef,
} from "./dropdown-panel.interfaces";

type TPanelKeyframes =
    `@keyframes dropdown-panel-in{from{opacity:0;${
        "transform:translateY(-4px)"
    }}to{opacity:1;transform:translateY(0)}}`;

type TZIndex = 110;

type TOffset = 6;

type TPanelWidth = "220px";

type TMaybeRect = IRect | null;

type TSetRect = ISetState<TMaybeRect>;

type TRectCell = [TMaybeRect, TSetRect];

type TPxValue = `${number}px`;

type TPxArgs<P extends TPxValue> = [TMaybeRect, P];

type TPxOut<P extends TPxValue> = TPxValue | P;

type TPx = <P extends TPxValue>(...args: TPxArgs<P>) => TPxOut<P>;

type TFloatCell<L extends string> = [L, L];

type TFloatStyle = <L extends string>(...pos: TFloatCell<L>) => IStyle<L>;

type TSyncArgs<R extends ISpanRef> = [R, TSetRect];

type TSyncRect = <R extends ISpanRef>(...deps: TSyncArgs<R>) => R;

type TMeasureWire<R extends ISpanRef> = [VoidFunction, TSyncArgs<R>];

type TMakeMeasure = <R extends ISpanRef>(
    ...deps: TSyncArgs<R>
) => TMeasureWire<R>;

export type {
    TFloatCell,
    TFloatStyle,
    TMakeMeasure,
    TMaybeRect,
    TMeasureWire,
    TOffset,
    TPanelKeyframes,
    TPanelWidth,
    TPx,
    TPxArgs,
    TPxOut,
    TPxValue,
    TRectCell,
    TSyncArgs,
    TSyncRect,
    TZIndex,
};
