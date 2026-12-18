type TId = "q0" | "q1";
type TResult<I extends TId> = ["result", I];
type TArguments<I extends TId> = [I];
type TExact = <I extends TId>(...args: TArguments<I>) => TResult<I>;
type TBroad = <I extends TId>(...args: TArguments<I>) => TResult<TId>;
type TIdentityArguments<T> = [T];
type TIdentity = <T>(...args: TIdentityArguments<T>) => T;
type TTrace = ["nil"] | ["cons", TId, TTrace];
type TCallable = (...args: [string]) => string;
type TOpen<T> = [T];

export type { TId, TExact, TBroad, TIdentity, TTrace, TCallable, TOpen };
