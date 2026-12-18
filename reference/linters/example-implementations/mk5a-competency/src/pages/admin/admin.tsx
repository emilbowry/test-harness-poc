import { useContext } from "react";

import {
    AdminTableHeader,
    AdminTableRow,
    AdminTableRowStriped,
    StatusPill,
} from "../../components/admin-table-row/admin-table-row";
import {
    BarCount,
    BarName,
    BarPiece,
    BarRow,
} from "../../components/bar-chart/bar-chart";
import {
    Donut,
    DonutSlice,
} from "../../components/donut-chart/donut-chart";
import {
    DONUT_RADIUS,
} from "../../components/donut-chart/donut-chart.consts";
import { sliceOf } from "../../components/donut-chart/donut-chart.styles";
import { Z_OVERLAY } from "../../components/overlay/overlay.consts";
import {
    EMPTY,
} from "../../components/popover-select/popover-select.consts";
import type {
    IChildrenComponent,
} from "../../components/react/react.interfaces";
import {
    SearchContext,
    SearchField,
    WithSearch,
} from "../../components/search-bar/search-bar";
import {
    CardLabel,
    CardValue,
    StatBanner,
    StatCard,
} from "../../components/stat-banner/stat-banner";
import type { IStyle } from "../../components/style/style.interfaces";
import type {
    ITabControl,
} from "../../components/tab-bar/tab-bar.interfaces";
import type { TIndex } from "../../components/tab-bar/tab-bar.types";
import type {
    TValueCell,
} from "../../components/text-input/text-input.types";
import {
    VAR_ACCENT,
    VAR_ACCENT_SECONDARY,
    VAR_STATUS_CLOSED,
} from "../../components/tokens/tokens.consts";
import DATA from "../../features/data/data.json";
import type {
    TTask,
    TTasks,
    TToRow,
} from "../../features/session/session.types";
import { AT_SUBSYSTEM, AT_TASK } from "../submit/submit.consts";
import type { TPickOf } from "../submit/submit.types";
import { SHIFT_MS, USER_STATS } from "./admin.consts";
import { PIE_ROW, SWATCHES, SWATCH_A } from "./admin.styles";
import type {
    TCellNodes,
    TMakeRows,
    TPickMark,
    TRowProbe,
    TUserStat,
} from "./admin.types";

const cellAt: TPickOf = (...args) => args[0][args[1]] ?? args[2];

const pickAt: TPickMark = (...args) => args[0][args[1]] ?? args[2];

const makeRows: TMakeRows = (...needle) => (...row) =>
    row[0].join(" ").includes(needle[0]);

const toAdminRow: TToRow = (...cell) => {
    const raw: TTask = cellAt(cell[0], 6, EMPTY);
    const stamp: TIndex = Date.parse(raw);
    const at: TIndex = stamp + SHIFT_MS;
    const when: Date = new Date(at);
    const due: TTask = when.toISOString().slice(0, 10);
    const status: TTask = cellAt(cell[0], 5, EMPTY);
    const head: TTasks = cell[0].slice(0, 5);
    const cells: TCellNodes = [
        ...head,
        <StatusPill key={status}>{status}</StatusPill>,
        raw,
        due,
    ];
    const odd: TIndex = cell[1] % 2;
    return odd === 1 ? (
        <AdminTableRowStriped key={cell[1]}>{cells}</AdminTableRowStriped>
    ) : (
        <AdminTableRow key={cell[1]}>{cells}</AdminTableRow>
    );
};

const KpiUsers: IChildrenComponent = (...props) => (
    <StatCard>
        <CardLabel>Active users</CardLabel>
        <CardValue>{USER_STATS.length}</CardValue>
        {props[0].children}
    </StatCard>
);

const KpiSigned: IChildrenComponent = (...props) => {
    const ab: TIndex = USER_STATS[0][1] + USER_STATS[1][1];
    const total: TIndex = ab + USER_STATS[2][1];
    return (
        <StatCard>
            <CardLabel>Subsystems signed off</CardLabel>
            <CardValue>{total}</CardValue>
            {props[0].children}
        </StatCard>
    );
};

const KpiQueue: IChildrenComponent = (...props) => (
    <StatCard>
        <CardLabel>Review queue</CardLabel>
        <CardValue>{DATA.adminCells.length}</CardValue>
        {props[0].children}
    </StatCard>
);

const AdminKpis: IChildrenComponent = (...props) => (
    <StatBanner>
        <KpiUsers />
        <KpiSigned />
        <KpiQueue />
        {props[0].children}
    </StatBanner>
);

const DonutBody: IChildrenComponent = (...props) => {
    const ab: TIndex = USER_STATS[0][1] + USER_STATS[1][1];
    const total: TIndex = ab + USER_STATS[2][1];
    const safe: TIndex = Math.max(total, 1);
    const twoPi: TIndex = Z_OVERLAY * Math.PI;
    const stretched: TIndex = twoPi * DONUT_RADIUS;
    const girth: TIndex = stretched / 50;
    const scaledA: TIndex = girth * USER_STATS[0][1];
    const scaledB: TIndex = girth * USER_STATS[1][1];
    const lenA: TIndex = scaledA / safe;
    const lenB: TIndex = scaledB / safe;
    const lenAB: TIndex = lenA + lenB;
    const lenC: TIndex = girth - lenAB;
    const offC: TIndex = lenAB;
    const arcA: IStyle<string> = sliceOf(lenA, 0, girth, VAR_ACCENT);
    const arcB: IStyle<string> = sliceOf(
        lenB,
        lenA,
        girth,
        VAR_ACCENT_SECONDARY,
    );
    const arcC: IStyle<string> = sliceOf(lenC, offC, girth, VAR_STATUS_CLOSED);
    return (
        <Donut>
            <DonutSlice style={arcA} />
            <DonutSlice style={arcB} />
            <DonutSlice style={arcC} />
            {props[0].children}
        </Donut>
    );
};

const LegendRow: ITabControl = (...props) => {
    const idx: TIndex = Number(props[0].value);
    const stat: TUserStat = USER_STATS[idx] ?? USER_STATS[0];
    const mark: IStyle<string> = pickAt(SWATCHES, idx, SWATCH_A);
    return (
        <BarRow>
            <BarPiece style={mark} />
            <BarName>{stat[0]}</BarName>
            <BarCount>{stat[1]}</BarCount>
            {props[0].children}
        </BarRow>
    );
};

const PieLegend: IChildrenComponent = (...props) => {
    const last: TIndex = AT_TASK + 1;
    return (
        <div>
            <LegendRow value={AT_SUBSYSTEM} />
            <LegendRow value={AT_TASK} />
            <LegendRow value={last} />
            {props[0].children}
        </div>
    );
};

const UserPie: IChildrenComponent = (...props) => (
    <div style={PIE_ROW}>
        <DonutBody />
        <PieLegend />
        {props[0].children}
    </div>
);

const FilteredTable: IChildrenComponent = (...props) => {
    const query: TValueCell = useContext(SearchContext);
    const probe: TRowProbe = makeRows(query[0]);
    return (
        <div>
            <AdminTableHeader>{DATA.adminHeader}</AdminTableHeader>
            {DATA.adminCells.filter(probe).map(toAdminRow)}
            {props[0].children}
        </div>
    );
};

const AdminTools: IChildrenComponent = (...props) => (
    <WithSearch>
        <SearchField />
        <FilteredTable />
        {props[0].children}
    </WithSearch>
);

const Admin: IChildrenComponent = (...props) => (
    <div>
        <h2>Admin</h2>
        <AdminKpis />
        <UserPie />
        <AdminTools />
        {props[0].children}
    </div>
);

export { Admin };
