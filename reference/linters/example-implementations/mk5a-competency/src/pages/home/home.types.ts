import type {
    TFragmentCell,
    TItemCell,
} from "../../components/metadata-line/metadata-line.types";
import type { ITab } from "../../components/tab-bar/tab-bar.interfaces";
import type { TIndex } from "../../components/tab-bar/tab-bar.types";
import type {
    TEntries,
    TTask,
} from "../../features/session/session.types";

type THomeIntro =
    "Record completed tasks and evidence your competency.";

type THomeAbout =
    "A Visaris platform proof: theme, overlay, and shell built in-house.";

type TCounts = Array<TIndex>;

type TEntriesCell = [TEntries];

type TCountOf = (...cell: TItemCell) => number;

type TMakeCount = (...deps: TEntriesCell) => TCountOf;

type TNumCell = [number];

type TIsPos = (...n: TNumCell) => boolean;

type TTrackCell<S extends TIndex> = [S, TIndex];

type TTrackOf = <S extends TIndex>(...args: TTrackCell<S>) => ITab<S>;

type TCountsCell<G extends TCounts> = [G];

type TRowMark<S extends TTask, G extends TCounts> = [S, G[number]];

type TRowOf<G extends TCounts> = <S extends TTask>(
    ...cell: TFragmentCell<S>
) => ITab<TRowMark<S, G>>;

type TMakeRow = <G extends TCounts>(...counts: TCountsCell<G>) => TRowOf<G>;

type TCoverSub = `of ${string} subsystems`;

type TWtKpis = "wt-kpis";

type TWtBars = "wt-bars";

type TPct = `${string}%`;

export type {
    TCountOf,
    TCounts,
    TCoverSub,
    TEntriesCell,
    THomeAbout,
    THomeIntro,
    TIsPos,
    TMakeCount,
    TMakeRow,
    TCountsCell,
    TNumCell,
    TRowMark,
    TRowOf,
    TPct,
    TTrackCell,
    TTrackOf,
    TWtBars,
    TWtKpis,
};
