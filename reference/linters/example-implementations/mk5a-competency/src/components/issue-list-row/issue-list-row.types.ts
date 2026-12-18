import type { TStyleCell } from "../style/style.types";
import type { IPill } from "./issue-list-row.interfaces";

type TIssueTitle = "Cracked weld near bay door";

type TPills = ["High", "Door seal", "Bay 4"];

type TToPill = <S extends string>(...cell: TStyleCell<S>) => IPill<S>;

export type { TIssueTitle, TPills, TToPill };
