import type {
    TItemCell,
} from "../../components/metadata-line/metadata-line.types";
import type {
    ITabListProps,
} from "../../components/tab-bar/tab-bar.interfaces";
import type { IStyle } from "../../components/style/style.interfaces";
import type { TTasks } from "../../features/session/session.types";

type TShiftMs = 14515200000;

type TCellNodes = ITabListProps["children"];

type TStatOkafor = ["j.okafor@visaris", 2];

type TStatMensah = ["a.mensah@visaris", 1];

type TStatHughes = ["s.hughes@visaris", 3];

type TUserStats = [TStatOkafor, TStatMensah, TStatHughes];

type TUserStat = TUserStats[number];

type TStyleRef = IStyle<string>;

type TRowCell = [TTasks];

type TMarkCell<S extends TStyleRef> = [Array<S>, number, S];

type TPickMark = <S extends TStyleRef>(...args: TMarkCell<S>) => S;

type TSwatchRow = [TStyleRef, TStyleRef, TStyleRef];

type TRowProbe = (...row: TRowCell) => boolean;

type TMakeRows = (...needle: TItemCell) => TRowProbe;

export type {
    TCellNodes,
    TMakeRows,
    TMarkCell,
    TPickMark,
    TRowCell,
    TRowProbe,
    TShiftMs,
    TStatHughes,
    TStatMensah,
    TStatOkafor,
    TStyleRef,
    TSwatchRow,
    TUserStat,
    TUserStats,
};
