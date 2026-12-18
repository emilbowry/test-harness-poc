import type { TIndex } from "../../components/tab-bar/tab-bar.types";
import type { TAtSubsystem, TFormWidth, TSteps } from "./submit.types";

const FORM_WIDTH: TFormWidth = "480px";

const STEPS: TSteps = ["Subsystem", "Task / VMI", "Details"];

const AT_SUBSYSTEM: TAtSubsystem = 0;

const AT_TASK: TIndex = AT_SUBSYSTEM + 1;

const AT_DETAILS: TIndex = AT_TASK + 1;

export { AT_DETAILS, AT_SUBSYSTEM, AT_TASK, FORM_WIDTH, STEPS };
