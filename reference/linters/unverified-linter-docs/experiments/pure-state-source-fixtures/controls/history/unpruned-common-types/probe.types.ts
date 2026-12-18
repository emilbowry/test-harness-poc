type TCell = [number];
type TDelta = [number];
type TObservation = [TCell, number];
type TReport = (...args: TObservation) => void;
type TStep = (...args: TDelta) => TObservation;
type TFactoryInput = [number, TReport];
type TFactoryOutput = [TCell, TStep, TStep];
type TFactory = (...args: TFactoryInput) => TFactoryOutput;
type TIndependentOutput = [TCell, TCell, TStep, TStep];
type TIndependentFactory = (...args: TFactoryInput) => TIndependentOutput;
type TSingleOutput = [TCell, TStep];
type TSingleFactory = (...args: TFactoryInput) => TSingleOutput;
type TMutateInput = [TCell, number];
type TMutate = (...args: TMutateInput) => number;
type TCapability = [TReport];
type TMemberInput = [number, TCapability];
type TMemberFactory = (...args: TMemberInput) => TSingleOutput;
type TPlainFactory = (...args: TDelta) => TCell;
type TUnknown = (...args: TDelta) => number;
type TPair = [number, number];
type TBinary = (...args: TPair) => number;
type TMath = { [K in "max"]: TBinary };

export type {
    TCell, TDelta, TObservation, TReport, TStep,
    TFactoryInput, TFactoryOutput, TFactory,
    TIndependentOutput, TIndependentFactory,
    TSingleOutput, TSingleFactory, TMutateInput, TMutate,
    TCapability, TMemberInput, TMemberFactory,
    TPlainFactory, TUnknown, TPair, TBinary, TMath
};
