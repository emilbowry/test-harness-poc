import type {
    TCountArgs,
} from "../../components/popover-select/popover-select.types";
import type { TData } from "../../features/data/data.types";
import type { TListCell, TTasks } from "../../features/session/session.types";

type TGroups = TData["taskGroups"];

type TKept<G extends TTasks> = G | TTasks;

type TToKept = <G extends TTasks>(...cell: TListCell<G>) => TKept<G>;

type TMakeKept = (
    ...flags: TCountArgs
) => <G extends TTasks>(...cell: TListCell<G>) => TKept<G>;

export type { TGroups, TKept, TMakeKept, TToKept };
