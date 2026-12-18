import type { TStyleCell } from "../style/style.types";
import type { IThumb } from "./thumbnail-stack.interfaces";

type TItems = [
    "https://i.pravatar.cc/80?img=11",
    "https://i.pravatar.cc/80?img=12",
    "https://i.pravatar.cc/80?img=13",
    "https://i.pravatar.cc/80?img=14",
    "https://i.pravatar.cc/80?img=15",
];

type TCapacity = 3;

type TToThumb = <S extends string>(...cell: TStyleCell<S>) => IThumb<S>;

export type { TCapacity, TItems, TToThumb };
