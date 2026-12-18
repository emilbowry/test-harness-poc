import { useContext } from "react";

import {
    NavList,
    ShellBurger,
    SidePanel,
} from "../components/app-shell/app-shell";

import { BrandLogo } from "../components/brand-logo/brand-logo";
import { Disclosure } from "../components/disclosure/disclosure";
import { Overlay } from "../components/overlay/overlay";
import type {
    IChildrenComponent,
} from "../components/react/react.interfaces";
import {
    ActiveTabContext,
    TabList,
    WithTabBar,
} from "../components/tab-bar/tab-bar";
import type {
    ITabControl,
    ITabList,
} from "../components/tab-bar/tab-bar.interfaces";
import type {
    TActiveCell,
    TIndex,
    TIsActive,
    TToLeaf,
} from "../components/tab-bar/tab-bar.types";
import type {
    TFlag,
} from "../components/popover-select/popover-select.types";
import {
    EMPTY,
} from "../components/popover-select/popover-select.consts";
import { WithTheme } from "../components/theme/theme";
import { APP_TITLE } from "../components/tokens/tokens.consts";
import type {
    TFragmentCell,
} from "../components/metadata-line/metadata-line.types";
import {
    StrideContext,
    WalkContext,
    WalkGate,
    WalkNext,
    WalkScrim,
    WithWalk,
} from "../components/walkthrough/walkthrough";
import { liftOf } from "../components/walkthrough/walkthrough.styles";
import {
    DOCK,
    DOCK_TIP,
    TRACK_SPAN,
} from "../components/walkthrough/walkthrough.styles";
import type {
    TLiftCss,
} from "../components/walkthrough/walkthrough.types";
import DATA from "../features/data/data.json";
import { NONE_TASKS } from "../features/session/session.consts";
import { WithSession } from "../features/session/session";
import type {
    TTask,
    TTasks,
} from "../features/session/session.types";
import type {
    TPickGroup,
    TPickOf,
} from "../pages/submit/submit.types";
import {
    StepContext,
    WizardBar,
} from "../components/wizard/wizard";
import { Admin } from "../pages/admin/admin";
import { CmsScreen } from "../pages/cms/cms";
import { Guide } from "../pages/guide/guide";
import { History } from "../pages/history/history";
import { Home } from "../pages/home/home";
import { SubmitScreen } from "../pages/submit/submit";
import { APP_CSS, LABELS, WT_TABS } from "./app.consts";
import { HEADER_BAR, PANEL, TITLE_TEXT, TOP_ROW } from "./app.styles";

const isHere: TIsActive = (...ids) => ids[0] === ids[1];

const rowAt: TPickGroup = (...args) => args[0][args[1]] ?? args[2];

const itemAt: TPickOf = (...args) => args[0][args[1]] ?? args[2];

const WalkCss: IChildrenComponent = (...props) => {
    const cell: TActiveCell = useContext(WalkContext);
    const row: TTasks = rowAt(DATA.walkthrough, cell[0], NONE_TASKS);
    const cls: TTask = itemAt(row, 0, EMPTY);
    const css: TLiftCss<TTask> = liftOf(cls);
    return (
        <style>
            {css}
            {props[0].children}
        </style>
    );
};

const WalkTip: IChildrenComponent = (...props) => {
    const cell: TActiveCell = useContext(WalkContext);
    const row: TTasks = rowAt(DATA.walkthrough, cell[0], NONE_TASKS);
    const tip: TTask = itemAt(row, 1, EMPTY);
    return (
        <span style={DOCK_TIP}>
            {tip}
            {props[0].children}
        </span>
    );
};

const WalkSteps: IChildrenComponent = (...props) => {
    const cell: TActiveCell = useContext(WalkContext);
    const len: TIndex = DATA.walkthrough.length;
    const blanks: TTasks = new Array(len).fill(EMPTY);
    return (
        <StepContext value={cell}>
            <WizardBar>{blanks}</WizardBar>
            {props[0].children}
        </StepContext>
    );
};

const WalkRail: IChildrenComponent = (...props) => (
    <span style={TRACK_SPAN}>
        <WalkSteps />
        {props[0].children}
    </span>
);

const WalkDock: IChildrenComponent = (...props) => {
    const len: TIndex = DATA.walkthrough.length;
    return (
        <div style={DOCK}>
            <WalkTip />
            <WalkRail />
            <WalkNext value={len}>Next</WalkNext>
            {props[0].children}
        </div>
    );
};

const WalkChrome: IChildrenComponent = (...props) => {
    const len: TIndex = DATA.walkthrough.length;
    return (
        <div>
            <WalkCss />
            <WalkScrim value={len} />
            <WalkDock />
            {props[0].children}
        </div>
    );
};

const WalkLayer: IChildrenComponent = (...props) => {
    const cell: TActiveCell = useContext(WalkContext);
    const on: TFlag = cell[0] >= 0;
    return on ? <WalkChrome>{props[0].children}</WalkChrome> : null;
};

const Panel: ITabControl = (...props) => {
    const cell: TActiveCell = useContext(ActiveTabContext);
    const idx: TIndex = Number(props[0].value);
    return isHere(cell[0], idx) ? (
        <div style={PANEL}>{props[0].children}</div>
    ) : null;
};

const toPanel: TToLeaf = (...cell) => (
    <Panel key={cell[1]} value={cell[1]}>
        {cell[0]}
    </Panel>
);

const Panels: ITabList = (...props) => (
    <div>{props[0].children.map(toPanel)}</div>
);

const TopRow: IChildrenComponent = (...props) => (
    <div style={TOP_ROW}>
        <ShellBurger />
        <BrandLogo />
        <h1 style={TITLE_TEXT}>{APP_TITLE}</h1>
        {props[0].children}
    </div>
);

const TabsTarget: IChildrenComponent = (...props) => (
    <WalkGate className={WT_TABS}>
        <TabList>{LABELS}</TabList>
        {props[0].children}
    </WalkGate>
);

const Header: IChildrenComponent = (...props) => (
    <header style={HEADER_BAR}>
        <TopRow />
        <TabsTarget />
        {props[0].children}
    </header>
);

const SideNavBody: IChildrenComponent = (...props) => (
    <SidePanel>
        <NavList>{LABELS}</NavList>
        {props[0].children}
    </SidePanel>
);

const SideNav: IChildrenComponent = (...props) => (
    <Overlay>
        <SideNavBody />
        {props[0].children}
    </Overlay>
);

const Screens: IChildrenComponent = (...props) => (
    <Panels>
        <Home />
        <SubmitScreen />
        <History />
        <Guide />
        <CmsScreen />
        <Admin />
        {props[0].children}
    </Panels>
);

const Body: IChildrenComponent = (...props) => (
    <WithSession>
        <Screens />
        {props[0].children}
    </WithSession>
);

const Shell: IChildrenComponent = (...props) => (
    <Disclosure>
        <Header />
        <SideNav />
        <Body />
        {props[0].children}
    </Disclosure>
);

const WalkScope: IChildrenComponent = (...props) => {
    const cell: TActiveCell = useContext(WalkContext);
    const row: TTasks = rowAt(DATA.walkthrough, cell[0], NONE_TASKS);
    const cls: TTask = itemAt(row, 0, EMPTY);
    const len: TIndex = DATA.walkthrough.length;
    const duo: TFragmentCell<TTask> = [cls, len];
    return (
        <StrideContext value={duo}>{props[0].children}</StrideContext>
    );
};

const WalkBody: IChildrenComponent = (...props) => (
    <WalkScope>
        <Shell />
        <WalkLayer />
        {props[0].children}
    </WalkScope>
);

const WalkRoot: IChildrenComponent = (...props) => (
    <WithWalk>
        <WalkBody />
        {props[0].children}
    </WithWalk>
);

const Root: IChildrenComponent = (...props) => (
    <WithTabBar>
        <style>{APP_CSS}</style>
        <WalkRoot />
        {props[0].children}
    </WithTabBar>
);

const App: IChildrenComponent = (...props) => (
    <WithTheme>
        <Root />
        {props[0].children}
    </WithTheme>
);

export { App };
