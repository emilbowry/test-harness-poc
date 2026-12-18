type TCell = [number];
type TDelta = [number];
type TObservation = [TCell, number];
type TReport = (...args: TObservation) => void;
type TStep = (...args: TDelta) => TObservation;
type TSingleOutput = [TCell, TStep];
type TCapability = [TReport];
type TMemberInput = [number, TCapability];
type TMemberFactory = (...args: TMemberInput) => TSingleOutput;

export type {
    TCell, TDelta, TObservation, TReport, TStep, TSingleOutput, TCapability, TMemberInput, TMemberFactory
};
