import { useContext } from "react";

import {
    EMPTY,
} from "../../components/popover-select/popover-select.consts";
import {
    MultiSelect,
    SelectionContext,
    WithMultiSelect,
} from "../../components/popover-select/popover-select";
import type {
    TFlagCell,
} from "../../components/popover-select/popover-select.types";
import type {
    IChildrenComponent,
} from "../../components/react/react.interfaces";
import {
    EmptyState,
    SearchableList,
} from "../../components/searchable-list/searchable-list";
import DATA from "../../features/data/data.json";
import { NONE_TASKS } from "../../features/session/session.consts";
import type { TTasks, TToRow } from "../../features/session/session.types";
import type { TPickOf } from "../submit/submit.types";
import { SHEET } from "./cms.styles";
import type { TGroups, TMakeKept, TToKept } from "./cms.types";

const sheetAt: TPickOf = (...args) => args[0][args[1]] ?? args[2];

const toSheet: TToRow = (...cell) => (
    <a key={cell[1]} style={SHEET} href={sheetAt(cell[0], 1, EMPTY)}>
        {sheetAt(cell[0], 0, EMPTY)}
    </a>
);

const makeKept: TMakeKept = (...flags) => (...cell) =>
    flags[0][cell[1]] ? cell[0] : NONE_TASKS;

const FilteredTasks: IChildrenComponent = (...props) => {
    const cell: TFlagCell = useContext(SelectionContext);
    const kept: TToKept = makeKept(cell[0]);
    const groups: TGroups = DATA.taskGroups.map(kept);
    const items: TTasks = groups.flat();
    return items.length === 0 ? (
        <EmptyState>
            No subsystems selected.
            {props[0].children}
        </EmptyState>
    ) : (
        <SearchableList>{items}</SearchableList>
    );
};

const CmsDocs: IChildrenComponent = (...props) => (
    <div>
        <h3>CMS process docs</h3>
        <p>No process documents yet.</p>
        {props[0].children}
    </div>
);

const CmsSheets: IChildrenComponent = (...props) => (
    <div>
        <h3>Train technical data sheets</h3>
        {DATA.dataSheets.map(toSheet)}
        {props[0].children}
    </div>
);

const CmsVmis: IChildrenComponent = (...props) => (
    <div>
        <h3>All VMIs</h3>
        <SearchableList>{DATA.allVmis}</SearchableList>
        {props[0].children}
    </div>
);

const CmsTasks: IChildrenComponent = (...props) => (
    <WithMultiSelect value={DATA.subsystems.length}>
        <h3>Subtasks</h3>
        <MultiSelect>{DATA.subsystems}</MultiSelect>
        <FilteredTasks />
        {props[0].children}
    </WithMultiSelect>
);

const CmsScreen: IChildrenComponent = (...props) => (
    <div>
        <h2>CMS Technical Documentation</h2>
        <CmsDocs />
        <CmsSheets />
        <CmsVmis />
        <CmsTasks />
        {props[0].children}
    </div>
);

export { CmsScreen };
