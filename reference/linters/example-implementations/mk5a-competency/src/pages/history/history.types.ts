import type {
    TFragmentCell,
    TItemCell,
} from "../../components/metadata-line/metadata-line.types";
import type { TIndex } from "../../components/tab-bar/tab-bar.types";
import type {
    TEntries,
    TEntry,
    TTask,
} from "../../features/session/session.types";
import type { TGroups } from "../cms/cms.types";

type THistoryTitle = "Task History";

type TViews = ["List", "Board"];

type TWtSegs = "wt-segs";

type TStages = ["Not started", "In progress", "Complete"];

type TLeadCell<E extends TEntry> = [E];

type TLead<E extends TEntry> = `${E[0]} — ${E[1]} / ${E[2]}`;

type TToLead = <E extends TEntry>(...cell: TLeadCell<E>) => TLead<E>;

type TLine<E extends TEntry> = `${TLead<E>} — ${E[3]} — ${E[4]}`;

type TToLine = <E extends TEntry>(...cell: TLeadCell<E>) => TLine<E>;

type TEntryProbe = (...entry: TLeadCell<TEntry>) => boolean;

type TMakeIn = (...sub: TItemCell) => TEntryProbe;

type TStageDeps = [TEntries, TGroups, TIndex];

type TStageProbe = (...cell: TFragmentCell<TTask>) => boolean;

type TMakeStage = (...deps: TStageDeps) => TStageProbe;

export type {
    TEntryProbe,
    THistoryTitle,
    TLead,
    TLeadCell,
    TLine,
    TMakeIn,
    TMakeStage,
    TStageDeps,
    TStageProbe,
    TStages,
    TToLead,
    TToLine,
    TViews,
    TWtSegs,
};
