import type { TState, TOutcome } from "../generator/generator.types.ts";
const idleQueue: TState = [["first"], ["idle"], ["cons", ["q0", "next", "undefined"], ["nil"]], ["nil"]];
const doneAwait: TState = [["done"], ["await-finally", ["q0", "return", "stop-a"], ["return", "stop-a"]], ["nil"], ["nil"]];
const firstTerminal: TState = [["first"], ["pending", ["q0", "fulfilled", "body-return", true]], ["nil"], ["nil"]];
const falseTerminal: TOutcome = ["q0", "fulfilled", "body-return", false];
export { idleQueue, doneAwait, firstTerminal, falseTerminal };
