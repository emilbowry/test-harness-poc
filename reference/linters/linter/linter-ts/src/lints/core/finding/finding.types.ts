type TProductionId =
    | "F-T"
    | "F-E"
    | "T1"
    | "T3"
    | "T5"
    | "T6"
    | "T7"
    | "T8"
    | "T9"
    | "T10"
    | "T11"
    | "E0"
    | "E1"
    | "E2"
    | "E3"
    | "E4"
    | "E5"
    | "E6"
    | "E7"
    | "P4"
    | "D11"
    | "G1"
    | "G1:A"
    | "G1:B"
    | "G3"
    | "G4"
    | "G7";

type TCounterpart = [string, string, number];

type TMaybeCounterpart = TCounterpart | null;

type TMaybeText = string | null;
export type {
    TCounterpart,
    TMaybeCounterpart,
    TMaybeText, TProductionId
};

