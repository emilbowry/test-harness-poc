type TPhase = 0 | 1 | 2;

type TState = [TPhase];

type TProgram = { readonly tag: "pure"; readonly value: number };

export type { TPhase, TState, TProgram };
