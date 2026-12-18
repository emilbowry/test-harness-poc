import { createContext, useContext, useRef, useState } from "react";

import type { TToggle } from "../checkbox/checkbox.types";
import { OpenContext } from "../disclosure/disclosure";
import type { TOpenCell } from "../disclosure/disclosure.types";
import type { IStop } from "../dropdown-panel/dropdown-panel.interfaces";
import { IconMenu } from "../icon/icon";
import { OFF } from "../overlay/overlay.consts";
import type { TMakeFlip } from "../popover-select/popover-select.types";
import type {
    IChildrenComponent,
    IStepClick,
} from "../react/react.interfaces";
import type { IStyle } from "../style/style.interfaces";
import { ActiveTabContext } from "../tab-bar/tab-bar";
import type {
    ISetActive,
    ITabControl,
    ITabList,
} from "../tab-bar/tab-bar.interfaces";
import type {
    TActiveCell,
    TActiveContext,
    TIndex,
    TToLeaf,
} from "../tab-bar/tab-bar.types";
import type { IFieldRef } from "../text-input/text-input.interfaces";
import { useFocusTrap } from "../use-focus-trap/use-focus-trap";
import {
    PANEL_MIN,
    PANEL_MIN_PX,
    PANEL_START,
} from "./app-shell.consts";
import type { IPointHandler } from "./app-shell.interfaces";
import {
    BURGER,
    GRIP,
    NAV_ITEM,
    NAV_LIST,
    PANEL,
    wideOf,
} from "./app-shell.styles";
import type {
    TMakeGo,
    TMakeGrip,
    TMakeSlide,
} from "./app-shell.types";

const stop: IStop = (...event) => event[0].stopPropagation();

const NOOP: ISetActive<number> = (...rest) => rest[0];

const WidthContext: TActiveContext = createContext<TActiveCell>([
    PANEL_START,
    NOOP,
]);

const toggleFlag: TToggle<boolean> = (...prev) => !prev[0];

const flip: TMakeFlip = (...deps) => (...event) => {
    deps[0](deps[1]);
    return [deps, event[0]];
};

const makeGo: TMakeGo = (...deps) => (...event) => {
    deps[0](deps[1]);
    deps[2](OFF);
    return [deps, event[0]];
};

const makeGrip: TMakeGrip = (...deps) => (...event) => {
    event[0].currentTarget.setPointerCapture(event[0].pointerId);
    deps[0](true);
    return [deps, event[0]];
};

const makeStill: TMakeGrip = (...deps) => (...event) => {
    deps[0](OFF);
    return [deps, event[0]];
};

const makeSlide: TMakeSlide = (...deps) => (...event) => {
    const wide: TIndex = Math.max(event[0].clientX, PANEL_MIN);
    if (deps[1]) {
        deps[0](wide);
    }
    return [deps, event[0]];
};

const ShellBurger: IChildrenComponent = (...props) => {
    const cell: TOpenCell = useContext(OpenContext);
    const click: IStepClick = flip(cell[1], toggleFlag);
    return (
        <button
            type="button"
            aria-expanded={cell[0]}
            style={BURGER}
            onClick={click}
        >
            <IconMenu />
            {props[0].children}
        </button>
    );
};

const PanelBody: IChildrenComponent = (...props) => {
    const cell: TOpenCell = useContext(OpenContext);
    const ref: IFieldRef<HTMLDivElement> = useRef<HTMLDivElement>(null);
    useFocusTrap(ref, cell[0]);
    return (
        <div ref={ref} style={PANEL}>
            {props[0].children}
        </div>
    );
};

const PanelGrip: IChildrenComponent = (...props) => {
    const wide: TActiveCell = useContext(WidthContext);
    const drag: TOpenCell = useState(false);
    const down: IPointHandler = makeGrip(drag[1]);
    const lift: IPointHandler = makeStill(drag[1]);
    const move: IPointHandler = makeSlide(wide[1], drag[0]);
    return (
        <button
            type="button"
            style={GRIP}
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={lift}
        >
            {props[0].children}
        </button>
    );
};

const PanelFrame: IChildrenComponent = (...props) => {
    const wide: TActiveCell = useContext(WidthContext);
    const span: IStyle<string> = wideOf(wide[0], PANEL_MIN_PX);
    return (
        <div style={span} onMouseDown={stop}>
            <PanelBody>{props[0].children}</PanelBody>
            <PanelGrip />
        </div>
    );
};

const SidePanel: IChildrenComponent = (...props) => {
    const wide: TActiveCell = useState<number>(PANEL_START);
    return (
        <WidthContext value={wide}>
            <PanelFrame>{props[0].children}</PanelFrame>
        </WidthContext>
    );
};

const NavItem: ITabControl = (...props) => {
    const nav: TActiveCell = useContext(ActiveTabContext);
    const cell: TOpenCell = useContext(OpenContext);
    const idx: TIndex = Number(props[0].value);
    const go: IStepClick = makeGo(nav[1], idx, cell[1]);
    return (
        <button type="button" style={NAV_ITEM} onClick={go}>
            {props[0].children}
        </button>
    );
};

const toNav: TToLeaf = (...cell) => (
    <NavItem key={cell[1]} value={cell[1]}>
        {cell[0]}
    </NavItem>
);

const NavList: ITabList = (...props) => (
    <nav style={NAV_LIST}>{props[0].children.map(toNav)}</nav>
);

export {
    makeGrip,
    makeStill,
    NavList,
    ShellBurger,
    SidePanel,
    WidthContext,
};
