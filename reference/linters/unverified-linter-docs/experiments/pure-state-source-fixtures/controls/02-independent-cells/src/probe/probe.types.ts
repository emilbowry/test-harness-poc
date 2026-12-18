type TCell = [number];
type TDelta = [number];
type TObservation = [TCell, number];
type TReport = (...args: TObservation) => void;
type TStep = (...args: TDelta) => TObservation;
type TFactoryInput = [number, TReport];
type TIndependentOutput = [TCell, TCell, TStep, TStep];
type TIndependentFactory = (...args: TFactoryInput) => TIndependentOutput;

export type {
    TCell, TDelta, TObservation, TReport, TStep, TFactoryInput, TIndependentOutput, TIndependentFactory
};
