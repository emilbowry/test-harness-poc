type TProgress = [number, number, number];
type TPair = [number, number];
type TBinary = (...args: TPair) => number;
type TBuild = (...args: TProgress) => TProgress;

export type { TProgress, TBinary, TBuild };
