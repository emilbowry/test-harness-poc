type TCell = [number];
type TDelta = [number];
type TObservation = [TCell, number];
type TReport = (...args: TObservation) => void;
type TStep = (...args: TDelta) => TObservation;
type TFactoryInput = [number, TReport];
type TFactoryOutput = [TCell, TStep, TStep];
type TFactory = (...args: TFactoryInput) => TFactoryOutput;

export type {
    TCell, TDelta, TObservation, TReport, TStep, TFactoryInput, TFactoryOutput, TFactory
};
