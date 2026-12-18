import { createContext, useContext, useState } from "react";

import { Checkbox } from "../checkbox/checkbox";
import type { TToggle } from "../checkbox/checkbox.types";
import {
    Disclosure,
    DisclosureContent,
    OpenContext,
} from "../disclosure/disclosure";
import type { TOpenCell } from "../disclosure/disclosure.types";
import { DropdownPanel } from "../dropdown-panel/dropdown-panel";
import {
    FilterTrigger,
    SelectTrigger,
} from "../dropdown-trigger/dropdown-trigger";
import { IconCheck } from "../icon/icon";
import type {
    IChildrenComponent,
    IStepClick,
} from "../react/react.interfaces";
import type { IStyle } from "../style/style.interfaces";
import type {
    IReactNode,
    ITabControl,
    ITabList,
} from "../tab-bar/tab-bar.interfaces";
import type { TIndex, TToLeaf } from "../tab-bar/tab-bar.types";
import type { TPickDisc } from "../wizard/wizard.types";
import {
    ALL,
    EMPTY,
    FILTER,
    NONE,
    PLACEHOLDER,
    SELECT_ALL,
} from "./popover-select.consts";
import type { ISetFlags } from "./popover-select.interfaces";
import {
    CHECK,
    LIST,
    MULTI_ROW,
    MULTI_ROW_ON,
    OPTION_ROW,
    OPTION_ROW_ON,
    TRIGGER_EMPTY,
    TRIGGER_SET,
} from "./popover-select.styles";
import type {
    TCount,
    TFill,
    TFlag,
    TFlagCell,
    TFlagContext,
    TFlags,
    TIsOn,
    TMakeChoose,
    TMakeFlip,
    TMakeSet,
} from "./popover-select.types";

const NOOP: ISetFlags<TFlags> = (...rest) => rest[0];

const SelectionContext: TFlagContext = createContext<TFlagCell>([NONE, NOOP]);

const toggle: TToggle<boolean> = (...prev) => !prev[0];

const isTrue: TToggle<boolean> = (...flag) => flag[0];

const fill: TFill = (...args) => new Array(args[0]).fill(args[1]);

const count: TCount = (...flags) => flags[0].filter(isTrue).length;

const isOn: TIsOn = (...args) => !!args[0][args[1]];

const pickRow: TPickDisc = (...args) => (args[0] ? args[1] : args[2]);

const makeFlip: TMakeFlip = (...deps) => (...event) => {
    deps[0](deps[1]);
    return [deps, event[0]];
};

const makeSet: TMakeSet = (...deps) => (...event) => {
    deps[0](deps[1]);
    return [deps, event[0]];
};

const makeChoose: TMakeChoose = (...deps) => (...event) => {
    deps[0](deps[1]);
    deps[2](deps[3]);
    return [deps, event[0]];
};

const SingleOption: ITabControl = (...props) => {
    const cell: TFlagCell = useContext(SelectionContext);
    const open: TOpenCell = useContext(OpenContext);
    const idx: TIndex = Number(props[0].value);
    const on: TFlag = isOn(cell[0], idx);
    const row: IStyle<string> = pickRow(on, OPTION_ROW_ON, OPTION_ROW);
    const next: TFlags = [...fill(idx, false), ...fill(1, true)];
    const click: IStepClick = makeChoose(cell[1], next, open[1], toggle);
    return (
        <button type="button" onClick={click} style={row}>
            <span>{props[0].children}</span>
            {on ? <IconCheck style={CHECK} /> : EMPTY}
        </button>
    );
};

const MultiOption: ITabControl = (...props) => {
    const cell: TFlagCell = useContext(SelectionContext);
    const idx: TIndex = Number(props[0].value);
    const after: TIndex = idx + 1;
    const on: TFlag = isOn(cell[0], idx);
    const row: IStyle<string> = pickRow(on, MULTI_ROW_ON, MULTI_ROW);
    const flip: TFlag = !on;
    const next: TFlags = [
        ...cell[0].slice(0, idx),
        flip,
        ...cell[0].slice(after),
    ];
    const click: IStepClick = makeSet(cell[1], next);
    return (
        <button type="button" onClick={click} style={row}>
            <Checkbox checked={on} />
            <span>{props[0].children}</span>
        </button>
    );
};

const toSingle: TToLeaf = (...cell) => (
    <SingleOption key={cell[1]} value={cell[1]}>
        {cell[0]}
    </SingleOption>
);

const toMulti: TToLeaf = (...cell) => (
    <MultiOption key={cell[1]} value={cell[1]}>
        {cell[0]}
    </MultiOption>
);

const SelectAllRow: IChildrenComponent = (...props) => {
    const cell: TFlagCell = useContext(SelectionContext);
    const on: TFlag = count(cell[0]) === cell[0].length;
    const row: IStyle<string> = pickRow(on, MULTI_ROW_ON, MULTI_ROW);
    const off: TFlag = !on;
    const next: TFlags = fill(cell[0].length, off);
    const click: IStepClick = makeSet(cell[1], next);
    return (
        <button type="button" onClick={click} style={row}>
            <Checkbox checked={on} />
            <span>{SELECT_ALL}</span>
            {props[0].children}
        </button>
    );
};

const SingleList: ITabList = (...props) => (
    <ul style={LIST}>{props[0].children.map(toSingle)}</ul>
);

const MultiList: ITabList = (...props) => (
    <div style={LIST}>
        <SelectAllRow />
        {props[0].children.map(toMulti)}
    </div>
);

const SinglePanel: ITabList = (...props) => (
    <DropdownPanel>
        <SingleList>{props[0].children}</SingleList>
    </DropdownPanel>
);

const MultiPanel: ITabList = (...props) => (
    <DropdownPanel>
        <MultiList>{props[0].children}</MultiList>
    </DropdownPanel>
);

const SingleContent: ITabList = (...props) => (
    <DisclosureContent>
        <SinglePanel>{props[0].children}</SinglePanel>
    </DisclosureContent>
);

const MultiContent: ITabList = (...props) => (
    <DisclosureContent>
        <MultiPanel>{props[0].children}</MultiPanel>
    </DisclosureContent>
);

const SingleTrigger: ITabList = (...props) => {
    const open: TOpenCell = useContext(OpenContext);
    const cell: TFlagCell = useContext(SelectionContext);
    const at: TIndex = cell[0].findIndex(isTrue);
    const empty: TFlag = at < 0;
    const tag: IStyle<string> = pickRow(empty, TRIGGER_EMPTY, TRIGGER_SET);
    const click: IStepClick = makeFlip(open[1], toggle);
    const label: IReactNode = empty ? PLACEHOLDER : props[0].children[at];
    return (
        <SelectTrigger aria-expanded={open[0]} onClick={click}>
            <span style={tag}>{label}</span>
        </SelectTrigger>
    );
};

const MultiTrigger: IChildrenComponent = (...props) => {
    const open: TOpenCell = useContext(OpenContext);
    const cell: TFlagCell = useContext(SelectionContext);
    const n: TIndex = count(cell[0]);
    const click: IStepClick = makeFlip(open[1], toggle);
    return (
        <FilterTrigger aria-expanded={open[0]} onClick={click}>
            {FILTER}
            {n === cell[0].length ? ALL : `(${n})`}
            {props[0].children}
        </FilterTrigger>
    );
};

const SingleSelect: ITabList = (...props) => (
    <Disclosure>
        <SingleTrigger>{props[0].children}</SingleTrigger>
        <SingleContent>{props[0].children}</SingleContent>
    </Disclosure>
);

const MultiSelect: ITabList = (...props) => (
    <Disclosure>
        <MultiTrigger />
        <MultiContent>{props[0].children}</MultiContent>
    </Disclosure>
);

const WithSingleSelect: IChildrenComponent = (...props) => {
    const cell: TFlagCell = useState<TFlags>(NONE);
    return (
        <SelectionContext value={cell}>{props[0].children}</SelectionContext>
    );
};

const WithMultiSelect: ITabControl = (...props) => {
    const n: TIndex = Number(props[0].value);
    const seed: TFlags = fill(n, true);
    const cell: TFlagCell = useState<TFlags>(seed);
    return (
        <SelectionContext value={cell}>{props[0].children}</SelectionContext>
    );
};

export {
    MultiSelect,
    SelectionContext,
    SingleSelect,
    WithMultiSelect,
    WithSingleSelect,
};
