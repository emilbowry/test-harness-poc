import { transferCompleteFor } from "../oracle/oracle.ts";
import type {
    TRefinedDeps, TComplete, TResult, TProbe
} from "./probe.types.ts";

const probe: TProbe = (...deps) => {
    const complete: TComplete = transferCompleteFor<TRefinedDeps>(...deps);
    const result: TResult = complete<0>(0);
    return result[0][3][1];
};

export { probe };
