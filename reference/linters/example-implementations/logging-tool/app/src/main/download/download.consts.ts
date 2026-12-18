import type {
    TOne,
} from "../../shared/contracts/contracts.js";
import type {
    TProgressInterval,
    TRunStem,
} from "./download.types.js";

const PROGRESS_INTERVAL: TProgressInterval = 250;

const COUNT_INCREMENT: TOne = 1;

const RUN_STEM: TRunStem = "run-";

export { COUNT_INCREMENT, PROGRESS_INTERVAL, RUN_STEM };
