import { useContext } from "react";

import {
    Disclosure,
    DisclosureTrigger,
} from "../../components/disclosure/disclosure";
import {
    Board,
    BoardCard,
    BoardColumn,
    ColumnTitle,
    EmptyColumn,
} from "../../components/kanban-board/kanban-board";
import { Overlay } from "../../components/overlay/overlay";
import {
    EMPTY,
} from "../../components/popover-select/popover-select.consts";
import type {
    TFlag,
} from "../../components/popover-select/popover-select.types";
import type {
    IChildrenComponent,
} from "../../components/react/react.interfaces";
import {
    EmptyState,
    SearchableList,
} from "../../components/searchable-list/searchable-list";
import {
    SegPanel,
    SegRow,
    WithSegments,
} from "../../components/segmented-control/segmented-control";
import {
    SlideoverPanel,
} from "../../components/slideover-panel/slideover-panel";
import type {
    ITabControl,
} from "../../components/tab-bar/tab-bar.interfaces";
import type {
    TIndex,
    TToLeaf,
} from "../../components/tab-bar/tab-bar.types";
import DATA from "../../features/data/data.json";
import { NONE_TASKS } from "../../features/session/session.consts";
import { TasksContext } from "../../features/session/session";
import type {
    TTask,
    TTaskCell,
    TTasks,
} from "../../features/session/session.types";
import { AT_DETAILS, AT_SUBSYSTEM, AT_TASK } from "../submit/submit.consts";
import { WalkGate } from "../../components/walkthrough/walkthrough";
import {
    HISTORY_TITLE,
    STAGES,
    VIEWS,
    WT_SEGS,
} from "./history.consts";
import { TOOLS } from "./history.styles";
import type {
    TEntryProbe,
    TMakeIn,
    TMakeStage,
    TToLead,
    TToLine,
} from "./history.types";

const leadOf: TToLead = (...cell) =>
    `${cell[0][0]} — ${cell[0][1]} / ${cell[0][2]}`;

const toLine: TToLine = (...cell) =>
    `${leadOf(cell[0])} — ${cell[0][3]} — ${cell[0][4]}`;

const makeIn: TMakeIn = (...sub) => (...entry) => entry[0][1] === sub[0];

const makeStage: TMakeStage = (...deps) => (...cell) => {
    const probe: TEntryProbe = makeIn(cell[0]);
    const n: TIndex = deps[0].filter(probe).length;
    const grp: TTasks = deps[1][cell[1]] ?? NONE_TASKS;
    const begun: TFlag = n > 0;
    const filled: TFlag = n >= grp.length;
    const some: TIndex = Number(begun);
    const done: TIndex = Number(filled);
    const stage: TIndex = some + done;
    return stage === deps[2];
};

const toCard: TToLeaf = (...cell) => (
    <BoardCard key={cell[1]}>{cell[0]}</BoardCard>
);

const HistoryList: IChildrenComponent = (...props) => {
    const cell: TTaskCell = useContext(TasksContext);
    const lines: TTasks = cell[0].map(toLine);
    return lines.length === 0 ? (
        <EmptyState>
            No entries in this scope.
            {props[0].children}
        </EmptyState>
    ) : (
        <SearchableList>{lines}</SearchableList>
    );
};

const StageColumn: ITabControl = (...props) => {
    const cell: TTaskCell = useContext(TasksContext);
    const idx: TIndex = Number(props[0].value);
    const probe: ReturnType<TMakeStage> = makeStage(
        cell[0],
        DATA.taskGroups,
        idx,
    );
    const subs: TTasks = DATA.subsystems.filter(probe);
    const cards: Array<ReturnType<TToLeaf>> = subs.map(toCard);
    return (
        <BoardColumn>
            <ColumnTitle>{props[0].children}</ColumnTitle>
            {subs.length === 0 ? <EmptyColumn /> : cards}
        </BoardColumn>
    );
};

const CoverageBoard: IChildrenComponent = (...props) => (
    <Board>
        <StageColumn value={AT_SUBSYSTEM}>{STAGES[0]}</StageColumn>
        <StageColumn value={AT_TASK}>{STAGES[1]}</StageColumn>
        <StageColumn value={AT_DETAILS}>{STAGES[2]}</StageColumn>
        {props[0].children}
    </Board>
);

const TourSegs: IChildrenComponent = (...props) => (
    <WalkGate className={WT_SEGS}>
        <SegRow>{VIEWS}</SegRow>
        {props[0].children}
    </WalkGate>
);

const HistoryTools: IChildrenComponent = (...props) => (
    <div style={TOOLS}>
        <TourSegs />
        {props[0].children}
    </div>
);

const PaneList: IChildrenComponent = (...props) => (
    <SegPanel value={AT_SUBSYSTEM}>
        <HistoryList />
        {props[0].children}
    </SegPanel>
);

const PaneBoard: IChildrenComponent = (...props) => (
    <SegPanel value={AT_TASK}>
        <CoverageBoard />
        {props[0].children}
    </SegPanel>
);

const HistorySegs: IChildrenComponent = (...props) => (
    <WithSegments>
        <HistoryTools />
        <PaneList />
        <PaneBoard />
        {props[0].children}
    </WithSegments>
);



const LatestBody: IChildrenComponent = (...props) => {
    const cell: TTaskCell = useContext(TasksContext);
    const lines: TTasks = cell[0].map(toLine);
    const last: TTask = lines[lines.length - 1] ?? EMPTY;
    return (
        <SlideoverPanel>
            <h3>Latest entry</h3>
            <p>{last}</p>
            {props[0].children}
        </SlideoverPanel>
    );
};

const LatestOverlay: IChildrenComponent = (...props) => (
    <Overlay>
        <LatestBody />
        {props[0].children}
    </Overlay>
);

const HistoryLatest: IChildrenComponent = (...props) => (
    <Disclosure>
        <DisclosureTrigger>View latest</DisclosureTrigger>
        <LatestOverlay />
        {props[0].children}
    </Disclosure>
);

const History: IChildrenComponent = (...props) => (
    <div>
        <h2>{HISTORY_TITLE}</h2>
        <HistorySegs />
        <HistoryLatest />
        {props[0].children}
    </div>
);

export { History };
