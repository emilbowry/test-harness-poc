import { useContext } from "react";

import {
    BarChart,
    BarCount,
    BarName,
    BarPiece,
    BarRow,
    BarTrack,
} from "../../components/bar-chart/bar-chart";
import { fillOf, restOf } from "../../components/bar-chart/bar-chart.styles";
import {
    Disclosure,
    DisclosureTrigger,
} from "../../components/disclosure/disclosure";
import { ModalDialog } from "../../components/modal-dialog/modal-dialog";
import { Overlay } from "../../components/overlay/overlay";
import { Z_OVERLAY } from "../../components/overlay/overlay.consts";
import type {
    IChildrenComponent,
} from "../../components/react/react.interfaces";
import {
    CardLabel,
    CardSub,
    CardValue,
    StatBanner,
    StatCard,
} from "../../components/stat-banner/stat-banner";
import type { IStyle } from "../../components/style/style.interfaces";
import type {
    TIndex,
} from "../../components/tab-bar/tab-bar.types";
import {
    APP_TITLE,
    ZERO_PX,
} from "../../components/tokens/tokens.consts";
import {
    WalkStart,
    WalkTarget,
} from "../../components/walkthrough/walkthrough";
import DATA from "../../features/data/data.json";
import { TasksContext } from "../../features/session/session";
import type {
    TTaskCell,
} from "../../features/session/session.types";
import type { TEntryProbe, TMakeIn } from "../history/history.types";
import {
    HOME_ABOUT,
    HOME_INTRO,
    WT_BARS,
    WT_KPIS,
} from "./home.consts";
import type {
    TCounts,
    TCoverSub,
    TIsPos,
    TMakeCount,
    TMakeRow,
    TPct,
    TRowOf,
    TTrackOf,
} from "./home.types";

const makeIn: TMakeIn = (...sub) => (...entry) => entry[0][1] === sub[0];

const makeCount: TMakeCount = (...deps) => (...cell) => {
    const probe: TEntryProbe = makeIn(cell[0]);
    return deps[0].filter(probe).length;
};

const isPos: TIsPos = (...n) => n[0] > 0;

const trackOf: TTrackOf = (...args) => {
    const rest: TIndex = args[1] - args[0];
    const on: IStyle<string> = fillOf(args[0], ZERO_PX);
    const off: IStyle<string> = restOf(rest, ZERO_PX);
    return (
        <BarTrack>
            <BarPiece style={on} />
            <BarPiece style={off} />
        </BarTrack>
    );
};

const makeRow: TMakeRow = (...counts) => (...cell) => {
    const most: TIndex = Math.max(...counts[0], 1);
    const n: TIndex = counts[0][cell[1]] ?? 0;
    return (
        <BarRow key={cell[1]}>
            <BarName>{cell[0]}</BarName>
            {trackOf(n, most)}
            <BarCount>{n}</BarCount>
        </BarRow>
    );
};

const KpiDone: IChildrenComponent = (...props) => {
    const cell: TTaskCell = useContext(TasksContext);
    return (
        <StatCard>
            <CardLabel>Tasks completed</CardLabel>
            <CardValue>{cell[0].length}</CardValue>
            {props[0].children}
        </StatCard>
    );
};

const KpiCover: IChildrenComponent = (...props) => {
    const cell: TTaskCell = useContext(TasksContext);
    const toCount: ReturnType<TMakeCount> = makeCount(cell[0]);
    const counts: TCounts = DATA.subsystems.map(toCount);
    const covered: TIndex = counts.filter(isPos).length;
    const total: TIndex = DATA.subsystems.length;
    const sub: TCoverSub = `of ${String(total)} subsystems`;
    return (
        <StatCard>
            <CardLabel>Subsystems covered</CardLabel>
            <CardValue>{covered}</CardValue>
            <CardSub>{sub}</CardSub>
            {props[0].children}
        </StatCard>
    );
};

const KpiRate: IChildrenComponent = (...props) => {
    const cell: TTaskCell = useContext(TasksContext);
    const toCount: ReturnType<TMakeCount> = makeCount(cell[0]);
    const counts: TCounts = DATA.subsystems.map(toCount);
    const covered: TIndex = counts.filter(isPos).length;
    const scaled: TIndex = Z_OVERLAY * covered;
    const frac: TIndex = scaled / DATA.subsystems.length;
    const pct: TIndex = Math.round(frac);
    const shown: TPct = `${String(pct)}%`;
    return (
        <StatCard>
            <CardLabel>Coverage</CardLabel>
            <CardValue>{shown}</CardValue>
            {props[0].children}
        </StatCard>
    );
};

const HomeKpis: IChildrenComponent = (...props) => (
    <StatBanner>
        <KpiDone />
        <KpiCover />
        <KpiRate />
        {props[0].children}
    </StatBanner>
);

const HomeBars: IChildrenComponent = (...props) => {
    const cell: TTaskCell = useContext(TasksContext);
    const toCount: ReturnType<TMakeCount> = makeCount(cell[0]);
    const counts: TCounts = DATA.subsystems.map(toCount);
    const toRow: TRowOf<TCounts> = makeRow(counts);
    return (
        <BarChart>
            {DATA.subsystems.map(toRow)}
            {props[0].children}
        </BarChart>
    );
};

const AboutCard: IChildrenComponent = (...props) => (
    <ModalDialog>
        <h3>About</h3>
        <p>{HOME_ABOUT}</p>
        {props[0].children}
    </ModalDialog>
);

const AboutOverlay: IChildrenComponent = (...props) => (
    <Overlay>
        <AboutCard />
        {props[0].children}
    </Overlay>
);

const HomeAbout: IChildrenComponent = (...props) => (
    <Disclosure>
        <DisclosureTrigger>About</DisclosureTrigger>
        <AboutOverlay />
        {props[0].children}
    </Disclosure>
);

const TourKpis: IChildrenComponent = (...props) => (
    <WalkTarget className={WT_KPIS}>
        <HomeKpis />
        {props[0].children}
    </WalkTarget>
);

const TourBars: IChildrenComponent = (...props) => (
    <WalkTarget className={WT_BARS}>
        <HomeBars />
        {props[0].children}
    </WalkTarget>
);

const Home: IChildrenComponent = (...props) => (
    <div>
        <h2>{APP_TITLE}</h2>
        <p>{HOME_INTRO}</p>
        <WalkStart>Take the tour</WalkStart>
        <TourKpis />
        <TourBars />
        <HomeAbout />
        {props[0].children}
    </div>
);

export { Home };
