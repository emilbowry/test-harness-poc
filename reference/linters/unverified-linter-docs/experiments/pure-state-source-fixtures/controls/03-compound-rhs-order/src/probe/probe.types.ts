type TCell = [number];
type TDelta = [number];
type TObservation = [TCell, number];
type TReport = (...args: TObservation) => void;
type TStep = (...args: TDelta) => TObservation;
type TFactoryInput = [number, TReport];
type TSingleOutput = [TCell, TStep];
type TSingleFactory = (...args: TFactoryInput) => TSingleOutput;
type TMutateInput = [TCell, number];
type TMutate = (...args: TMutateInput) => number;

export type {
    TCell, TDelta, TObservation, TReport, TStep, TFactoryInput, TSingleOutput, TSingleFactory, TMutateInput, TMutate
};
