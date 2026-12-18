import { createContext, useContext, useState } from "react";

import type { TFlag } from "../popover-select/popover-select.types";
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
import type { TMakeStep, TPickDisc } from "../wizard/wizard.types";
import { SEG_ROLE } from "./segmented-control.consts";
import { SEG_OFF, SEG_ON, SEG_ROW } from "./segmented-control.styles";

const NOOP: ISetActive<number> = (...rest) => rest[0];

const SegContext: TActiveContext = createContext<TActiveCell>([0, NOOP]);

const isHere: TIsActive = (...ids) => ids[0] === ids[1];

const pickSeg: TPickDisc = (...args) => (args[0] ? args[1] : args[2]);

const jump: TMakeStep = (...deps) => (...event) => {
    deps[0](deps[1]);
    return [deps, event[0]];
};

const WithSegments: IChildrenComponent = (...props) => {
    const cell: TActiveCell = useState(0);
    return <SegContext value={cell}>{props[0].children}</SegContext>;
};

const Segment: ITabControl = (...props) => {
    const cell: TActiveCell = useContext(SegContext);
    const idx: TIndex = Number(props[0].value);
    const on: TFlag = isHere(cell[0], idx);
    const seg: IStyle<string> = pickSeg(on, SEG_ON, SEG_OFF);
    const click: IStepClick = jump(cell[1], idx);
    return (
        <button
            type="button"
            style={seg}
            onClick={click}
            aria-pressed={on}
        >
            {props[0].children}
        </button>
    );
};

const toSeg: TToLeaf = (...cell) => (
    <Segment key={cell[1]} value={cell[1]}>
        {cell[0]}
    </Segment>
);

const SegRow: ITabList = (...props) => (
    <div style={SEG_ROW} role={SEG_ROLE}>
        {props[0].children.map(toSeg)}
    </div>
);

const SegPanel: ITabControl = (...props) => {
    const cell: TActiveCell = useContext(SegContext);
    const idx: TIndex = Number(props[0].value);
    return isHere(cell[0], idx) ? <div>{props[0].children}</div> : null;
};

export { SegContext, SegPanel, SegRow, WithSegments };
