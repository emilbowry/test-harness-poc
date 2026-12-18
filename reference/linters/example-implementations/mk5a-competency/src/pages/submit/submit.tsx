import { useContext } from "react";

import { SubmitButton } from "../../components/button/button";
import { DateInput } from "../../components/date-input/date-input";
import { FileUpload } from "../../components/file-upload/file-upload";
import { FieldLabel } from "../../components/form-field/form-field";
import {
    EMPTY,
} from "../../components/popover-select/popover-select.consts";
import {
    SelectionContext,
    WithSingleSelect,
} from "../../components/popover-select/popover-select";
import type {
    TFlag,
    TFlagCell,
} from "../../components/popover-select/popover-select.types";
import type {
    IChildrenComponent,
} from "../../components/react/react.interfaces";
import { ActiveTabContext } from "../../components/tab-bar/tab-bar";
import type {
    ITabControl,
    ITabList,
} from "../../components/tab-bar/tab-bar.interfaces";
import type {
    TActiveCell,
    TIndex,
} from "../../components/tab-bar/tab-bar.types";
import {
    TextArea,
    TextInput,
} from "../../components/text-input/text-input";
import {
    AdvanceList,
    NextButton,
    StepPanel,
    WithWizard,
    WizardBar,
} from "../../components/wizard/wizard";
import DATA from "../../features/data/data.json";
import { NONE_TASKS } from "../../features/session/session.consts";
import { TasksContext } from "../../features/session/session";
import type {
    TEntries,
    TEntry,
    TTask,
    TTaskCell,
    TTasks,
} from "../../features/session/session.types";
import {
    AT_DETAILS,
    AT_SUBSYSTEM,
    AT_TASK,
    STEPS,
} from "./submit.consts";
import type { IFormData, ISubmit } from "./submit.interfaces";
import { FOOT_ROW, FORM } from "./submit.styles";
import type {
    TDestOf,
    TEntryValue,
    TIsValid,
    TMakeSubmit,
    TPickGroup,
    TPickOf,
} from "./submit.types";

const pickOf: TPickOf = (...args) => args[0][args[1]] ?? args[2];

const pickGroup: TPickGroup = (...args) => args[0][args[1]] ?? args[2];

const isValid: TIsValid = (...args) => {
    const low: TIndex = Math.min(args[0], args[1]);
    return low >= 0 && args[2].length > 0;
};

const destOf: TDestOf = (...args) => (args[0] ? args[1] : args[2]);

const makeSubmit: TMakeSubmit = (...deps) => (...event) => {
    event[0].preventDefault();
    const fd: IFormData = new FormData(event[0].currentTarget);
    const q1v: TEntryValue = fd.get("q1");
    const q2v: TEntryValue = fd.get("q2");
    const at1: TIndex = Number(q1v);
    const at2: TIndex = Number(q2v);
    const grp: TTasks = pickGroup(DATA.taskGroups, at1, NONE_TASKS);
    const sub: TTask = pickOf(DATA.subsystems, at1, EMPTY);
    const task: TTask = pickOf(grp, at2, EMPTY);
    const t1: TEntryValue = fd.get("title");
    const t2: TEntryValue = fd.get("e2m");
    const t3: TEntryValue = fd.get("completed");
    const title: TTask = String(t1);
    const e2m: TTask = String(t2);
    const done: TTask = String(t3);
    const entry: TEntry = [title, sub, task, e2m, done];
    const ok: TFlag = isValid(at1, at2, title);
    const next: TEntries = ok ? [...deps[1], entry] : deps[1];
    const dest: TIndex = destOf(ok, 2, 1);
    deps[0](next);
    deps[2](dest);
    return [deps, event[0]];
};

const Echo: ITabControl = (...props) => {
    const cell: TFlagCell = useContext(SelectionContext);
    const at: TIndex = cell[0].indexOf(true);
    return <input type="hidden" name={props[0].name} value={at} readOnly />;
};

const StepOne: ITabList = (...props) => (
    <StepPanel value={AT_SUBSYSTEM}>
        <FieldLabel>Subsystem</FieldLabel>
        <AdvanceList>{props[0].children}</AdvanceList>
    </StepPanel>
);

const StepTwo: ITabList = (...props) => (
    <StepPanel value={AT_TASK}>
        <FieldLabel>Task / VMI</FieldLabel>
        <AdvanceList>{props[0].children}</AdvanceList>
    </StepPanel>
);

const Q2Steps: IChildrenComponent = (...props) => {
    const cell: TFlagCell = useContext(SelectionContext);
    const at1: TIndex = cell[0].indexOf(true);
    const opts: TTasks = pickGroup(DATA.taskGroups, at1, NONE_TASKS);
    return at1 < 0 ? null : (
        <WithSingleSelect key={at1}>
            <Echo name="q2" />
            <StepTwo>{opts}</StepTwo>
            {props[0].children}
        </WithSingleSelect>
    );
};

const Q1Wizard: IChildrenComponent = (...props) => (
    <WithSingleSelect>
        <Echo name="q1" />
        <StepOne>{DATA.subsystems}</StepOne>
        <Q2Steps />
        {props[0].children}
    </WithSingleSelect>
);

const SubmitRow: IChildrenComponent = (...props) => (
    <div style={FOOT_ROW}>
        <SubmitButton>Submit</SubmitButton>
        {props[0].children}
    </div>
);

const StepThree: IChildrenComponent = (...props) => (
    <StepPanel value={AT_DETAILS}>
        <FieldLabel>Log-entry title</FieldLabel>
        <TextInput name="title" />
        <FieldLabel>Date completed</FieldLabel>
        <DateInput name="completed" />
        <FieldLabel>E2M reference</FieldLabel>
        <TextInput name="e2m" />
        <FieldLabel>Learning points</FieldLabel>
        <TextArea name="learning" />
        <FieldLabel>Evidence narrative</FieldLabel>
        <TextArea name="narrative" />
        <FieldLabel>Evidence file</FieldLabel>
        <FileUpload name="evidence" />
        <SubmitRow />
        {props[0].children}
    </StepPanel>
);

const WizardFoot: IChildrenComponent = (...props) => (
    <div style={FOOT_ROW}>
        <NextButton value={AT_DETAILS} />
        {props[0].children}
    </div>
);

const WizardBody: IChildrenComponent = (...props) => (
    <WithWizard>
        <WizardBar>{STEPS}</WizardBar>
        <Q1Wizard />
        <StepThree />
        <WizardFoot />
        {props[0].children}
    </WithWizard>
);

const SubmitBody: IChildrenComponent = (...props) => {
    const tasks: TTaskCell = useContext(TasksContext);
    const nav: TActiveCell = useContext(ActiveTabContext);
    const submit: ISubmit = makeSubmit(tasks[1], tasks[0], nav[1]);
    return (
        <form style={FORM} onSubmit={submit}>
            <WizardBody />
            {props[0].children}
        </form>
    );
};

const SubmitScreen: IChildrenComponent = (...props) => (
    <div>
        <h2>Submit task</h2>
        <SubmitBody />
        {props[0].children}
    </div>
);

export { SubmitScreen };
