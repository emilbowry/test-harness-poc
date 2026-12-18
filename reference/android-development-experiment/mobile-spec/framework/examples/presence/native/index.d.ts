export type Slot = Readonly<{ value?: number | undefined | null }>;

export declare function describe(slot: Slot): string;
export declare function negate(slot: Slot): Slot;
