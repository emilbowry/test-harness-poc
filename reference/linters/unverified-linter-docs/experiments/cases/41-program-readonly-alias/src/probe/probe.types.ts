type TLabel = "first" | "second";

type TMutableProgram = ["pure", TLabel];

type TProgram = Readonly<TMutableProgram>;

type TInput = [TLabel];

type TChange = (...input: TInput) => boolean;

export type { TLabel, TMutableProgram, TProgram, TInput, TChange };
