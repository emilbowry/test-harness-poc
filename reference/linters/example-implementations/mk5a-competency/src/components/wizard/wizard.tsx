import { createContext, useContext, useState } from "react";

import { Button } from "../button/button";
import { IconCheck } from "../icon/icon";
import { EMPTY } from "../popover-select/popover-select.consts";
import { SelectionContext } from "../popover-select/popover-select";
import { CHECK } from "../popover-select/popover-select.styles";
import type {
    TFill,
    TFlag,
    TFlagCell,
    TFlags,
    TIsOn,
} from "../popover-select/popover-select.types";
import type {
    IChildrenComponent,
    IStepClick,
} from "../react/react.interfaces";
import type { IStyle } from "../style/style.interfaces";
import type {
    ISetActive,
    ITabControl,
    ITabList,
} from "../tab-bar/tab-bar.interfaces";
import type {
    TActiveCell,
    TActiveContext,
    TIndex,
    TIsActive,
    TToLeaf,
} from "../tab-bar/tab-bar.types";
import { NEXT_LABEL } from "./wizard.consts";
import {
    COLUMN,
    DISC_DONE,
    DISC_HERE,
    DISC_NEXT,
    LABEL_OFF,
    LABEL_ON,
    LINK_OFF,
    LINK_ON,
    STEP_LIST,
    STEP_ROW,
    TRACK_ROW,
} from "./wizard.styles";
import type { TMakeAdvance, TMakeStep, TPickDisc } from "./wizard.types";

const NOOP: ISetActive<number> = (...rest) => rest[0];

const StepContext: TActiveContext = createContext<TActiveCell>([0, NOOP]);

const isHere: TIsActive = (...ids) => ids[0] === ids[1];

const isOn: TIsOn = (...args) => !!args[0][args[1]];

const fill: TFill = (...args) => new Array(args[0]).fill(args[1]);

const makeStep: TMakeStep = (...deps) => (...event) => {
    deps[0](deps[1]);
    return [deps, event[0]];
};

const makeAdvance: TMakeAdvance = (...deps) => (...event) => {
    deps[0](deps[1]);
    deps[2](deps[3]);
    return [deps, event[0]];
};

const WithWizard: IChildrenComponent = (...props) => {
    const cell: TActiveCell = useState(0);
    return <StepContext value={cell}>{props[0].children}</StepContext>;
};

const pickDisc: TPickDisc = (...args) => (args[0] ? args[1] : args[2]);

const Link: ITabControl = (...props) => {
    const cell: TActiveCell = useContext(StepContext);
    const idx: TIndex = Number(props[0].value);
    const on: TFlag = idx <= cell[0];
    const bar: IStyle<string> = pickDisc(on, LINK_ON, LINK_OFF);
    return idx === 0 ? null : <span style={bar} />;
};

const StepDisc: ITabControl = (...props) => {
    const cell: TActiveCell = useContext(StepContext);
    const idx: TIndex = Number(props[0].value);
    const done: TFlag = idx < cell[0];
    const here: TFlag = idx === cell[0];
    const locked: TFlag = !done;
    const late: IStyle<string> = pickDisc(here, DISC_HERE, DISC_NEXT);
    const disc: IStyle<string> = pickDisc(done, DISC_DONE, late);
    const num: TIndex = idx + 1;
    const click: IStepClick = makeStep(cell[1], idx);
    return (
        <button
            type="button"
            style={disc}
            onClick={click}
            disabled={locked}
            aria-disabled={locked}
        >
            {done ? <IconCheck /> : num}
        </button>
    );
};

const StepTag: ITabControl = (...props) => {
    const cell: TActiveCell = useContext(StepContext);
    const idx: TIndex = Number(props[0].value);
    const here: TFlag = idx === cell[0];
    const tag: IStyle<string> = pickDisc(here, LABEL_ON, LABEL_OFF);
    return <span style={tag}>{props[0].children}</span>;
};

const StepColumn: ITabControl = (...props) => (
    <span style={COLUMN}>
        <Link value={props[0].value} />
        <StepDisc value={props[0].value} />
        <StepTag value={props[0].value}>{props[0].children}</StepTag>
    </span>
);

const toStep: TToLeaf = (...cell) => (
    <StepColumn key={cell[1]} value={cell[1]}>
        {cell[0]}
    </StepColumn>
);

const WizardBar: ITabList = (...props) => {
    const cell: TActiveCell = useContext(StepContext);
    const len: TIndex = props[0].children.length;
    const done: TIndex = cell[0] + 1;
    return (
        <div
            style={TRACK_ROW}
            role="progressbar"
            aria-valuenow={done}
            aria-valuemax={len}
        >
            {props[0].children.map(toStep)}
        </div>
    );
};

const StepPanel: ITabControl = (...props) => {
    const cell: TActiveCell = useContext(StepContext);
    const idx: TIndex = Number(props[0].value);
    return isHere(cell[0], idx) ? <div>{props[0].children}</div> : null;
};

const AdvanceOption: ITabControl = (...props) => {
    const sel: TFlagCell = useContext(SelectionContext);
    const cell: TActiveCell = useContext(StepContext);
    const idx: TIndex = Number(props[0].value);
    const next: TFlags = [...fill(idx, false), ...fill(1, true)];
    const to: TIndex = cell[0] + 1;
    const click: IStepClick = makeAdvance(sel[1], next, cell[1], to);
    return (
        <button type="button" onClick={click} style={STEP_ROW}>
            <span>{props[0].children}</span>
            {isOn(sel[0], idx) ? <IconCheck style={CHECK} /> : EMPTY}
        </button>
    );
};

const toAdvance: TToLeaf = (...cell) => (
    <AdvanceOption key={cell[1]} value={cell[1]}>
        {cell[0]}
    </AdvanceOption>
);

const AdvanceList: ITabList = (...props) => (
    <div style={STEP_LIST}>{props[0].children.map(toAdvance)}</div>
);

const NextButton: ITabControl = (...props) => {
    const cell: TActiveCell = useContext(StepContext);
    const last: TIndex = Number(props[0].value);
    const stop: TFlag = isHere(cell[0], last);
    const to: TIndex = cell[0] + 1;
    const click: IStepClick = makeStep(cell[1], to);
    return stop ? null : (
        <Button onClick={click}>
            {NEXT_LABEL}
            {props[0].children}
        </Button>
    );
};

export {
    AdvanceList,
    NextButton,
    StepContext,
    StepPanel,
    WithWizard,
    WizardBar,
};
