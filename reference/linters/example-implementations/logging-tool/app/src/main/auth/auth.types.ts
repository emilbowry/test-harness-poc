import type {
    IAsyncPromise,
    TCell,
    TLoginFailure,
    TLoginSuccess,
    TTextPair,
    TTruth,
} from "../../shared/contracts/contracts.js";
import type {
    TDeviceAccess,
} from "../download/download.types.js";
import type {
    TConfigJson,
    TDeviceConfig,
} from "../settings/settings.types.js";

type TVaultJson = typeof import("../../../vault.json");

type TVaultAccount = TVaultJson["accounts"][number];

type TVaultCipher = TVaultJson["credentials"][number];

type TMaybeVaultAccount = TVaultAccount | null;

type TMaybeVaultCipher = TVaultCipher | null;

type TCredentialGrant = [string, TTextPair];

type TCredentialGrants = Array<TCredentialGrant>;

type TMaybeCredentialGrant = TCredentialGrant | null;

type TAuthSession = [TTextPair, TCredentialGrants];

type TMaybeAuthSession = TAuthSession | null;

type TCipherInput<C extends TVaultCipher> = [C, Buffer];

type TCipherWire<I extends TCipherInput<TVaultCipher>> = [Buffer, I];

type TCipherDecrypt = <C extends TVaultCipher>(
    ...input: TCipherInput<C>
) => TCipherWire<TCipherInput<C>>;

type TKeyWire<I extends TTextPair> = [Buffer, I];

type TKeyOf = <I extends TTextPair>(...input: I) => TKeyWire<I>;

type TAccountMatch = (
    ...account: TCell<TVaultAccount>
) => TTruth;

type TAccountMatchFor = (
    ...username: TCell<string>
) => TAccountMatch;

type TVaultLookupInput = [TVaultJson, string];

type TAccountLookupWire<I extends TVaultLookupInput> = [
    TMaybeVaultAccount,
    I,
];

type TAccountOf = <I extends TVaultLookupInput>(
    ...input: I
) => TAccountLookupWire<I>;

type TCipherMatch = (
    ...cipher: TCell<TVaultCipher>
) => TTruth;

type TCipherMatchFor = (
    ...credentialId: TCell<string>
) => TCipherMatch;

type TCipherLookupWire<I extends TVaultLookupInput> = [
    TMaybeVaultCipher,
    I,
];

type TCipherOf = <I extends TVaultLookupInput>(
    ...input: I
) => TCipherLookupWire<I>;

type TCredentialsWire<B extends Buffer> = [TTextPair, B];

type TCredentialFieldsWire<B extends Buffer> = [Array<string>, B];

type TCredentialFieldsOf = <B extends Buffer>(
    ...plaintext: TCell<B>
) => TCredentialFieldsWire<B>;

type TCredentialFieldInput = [Array<string>, number];

type TCredentialFieldWire<I extends TCredentialFieldInput> = [string, I];

type TCredentialFieldOf = <I extends TCredentialFieldInput>(
    ...input: I
) => TCredentialFieldWire<I>;

type TCredentialsOf = <B extends Buffer>(
    ...plaintext: TCell<B>
) => TCredentialsWire<B>;

type TGrantDeps = [Buffer, TVaultJson];

type TGrantWire<
    D extends TGrantDeps,
    C extends TVaultCipher,
> = [TCredentialGrant, D, C];

type TGrant<D extends TGrantDeps> = <C extends TVaultCipher>(
    ...wrapped: TCell<C>
) => TGrantWire<D, C>;

type TGrantFor = <D extends TGrantDeps>(...deps: D) => TGrant<D>;

type TAnyGrantWire = TGrantWire<TGrantDeps, TVaultCipher>;

type TGrantWires = Array<TAnyGrantWire>;

type TGrantSelect = <W extends TAnyGrantWire>(
    ...grant: TCell<W>
) => W[0];

type TSessionInput<
    A extends TVaultAccount,
    P extends string,
> = [A, P, TVaultJson];

type TSessionWire<
    A extends TVaultAccount,
    P extends string,
> = [TAuthSession, TSessionInput<A, P>];

type TSessionOf = <
    A extends TVaultAccount,
    P extends string,
>(...input: TSessionInput<A, P>) => TSessionWire<A, P>;

type TAuthenticatedWire<
    Q extends TTextPair,
    A extends TVaultAccount,
> = [TAuthSession, Q, A];

type TAuthenticate = <Q extends TTextPair>(
    ...query: Q
) => IAsyncPromise<TAuthenticatedWire<Q, TVaultAccount>>;

type TAuthSessionSelect = <W extends TAuthenticatedWire<
    TTextPair,
    TVaultAccount
>>(
    ...authenticated: TCell<W>
) => W[0];

type TAuthenticationArmDeps<Q extends TTextPair> = [
    string,
    TVaultJson,
    Q,
];

type TAuthenticationArm<
    D extends TAuthenticationArmDeps<TTextPair>,
> = <A extends TVaultAccount>(
    ...account: TCell<A>
) => TAuthenticatedWire<D[2], A>;

type TAuthenticationArmFor = <
    D extends TAuthenticationArmDeps<TTextPair>,
>(...deps: D) => TAuthenticationArm<D>;

type TAuthSuccessOf = <I extends TTextPair>(
    ...identity: TCell<I>
) => TLoginSuccess<I>;

type TAuthFailureWire<R extends Error> = [TLoginFailure, R];

type TAuthFailureOf = <R extends Error>(
    ...reason: TCell<R>
) => TAuthFailureWire<R>;

type TGrantMatch = (
    ...grant: TCell<TCredentialGrant>
) => TTruth;

type TGrantMatchFor = (
    ...credentialId: TCell<string>
) => TGrantMatch;

type TGrantLookupInput = [TCredentialGrants, string];

type TGrantLookupWire<I extends TGrantLookupInput> = [
    TMaybeCredentialGrant,
    I,
];

type TGrantOf = <I extends TGrantLookupInput>(
    ...input: I
) => TGrantLookupWire<I>;

type TAccessInput<
    C extends TDeviceConfig,
    G extends TCredentialGrants,
> = [G, C];

type TGrantedPair<
    C extends TDeviceConfig,
    G extends TCredentialGrants,
> = [C, G[number][1]];

type TGrantedAccess<
    C extends TDeviceConfig,
    G extends TCredentialGrants,
> = TDeviceAccess<C> & TGrantedPair<C, G>;

type TMaybeAccess<
    C extends TDeviceConfig,
    G extends TCredentialGrants,
> = TGrantedAccess<C, G> | null;

type TAccessOf = <
    C extends TDeviceConfig,
    G extends TCredentialGrants,
>(...input: TAccessInput<C, G>) => TMaybeAccess<C, G>;

type TAccessFor<G extends TCredentialGrants> = <C extends TDeviceConfig>(
    ...device: TCell<C>
) => TMaybeAccess<C, G>;

type TAccessForGrants = <G extends TCredentialGrants>(
    ...grants: TCell<G>
) => TAccessFor<G>;

type TAccessesInput<
    D extends TConfigJson["devices"],
    G extends TCredentialGrants,
> = [D, G];

type TAccessesResult<
    D extends TConfigJson["devices"],
    G extends TCredentialGrants,
> = Array<TMaybeAccess<D[number], G>>;

type TAccessesOf = <
    D extends TConfigJson["devices"],
    G extends TCredentialGrants,
>(...input: TAccessesInput<D, G>) => TAccessesResult<D, G>;

export type {
    TAuthFailureOf,
    TAuthFailureWire,
    TAuthSession,
    TAuthSuccessOf,
    TAuthenticate,
    TAuthenticationArm,
    TAuthenticationArmDeps,
    TAuthenticationArmFor,
    TAuthenticatedWire,
    TAuthSessionSelect,
    TAccountLookupWire,
    TAccountMatch,
    TAccountMatchFor,
    TAccountOf,
    TAccessInput,
    TAccessFor,
    TAccessForGrants,
    TAccessOf,
    TAccessesInput,
    TAccessesOf,
    TAccessesResult,
    TCipherDecrypt,
    TCipherInput,
    TCipherLookupWire,
    TCipherMatch,
    TCipherMatchFor,
    TCipherOf,
    TCipherWire,
    TCredentialGrant,
    TCredentialFieldsOf,
    TCredentialFieldsWire,
    TCredentialFieldInput,
    TCredentialFieldOf,
    TCredentialFieldWire,
    TCredentialGrants,
    TCredentialsOf,
    TCredentialsWire,
    TGrant,
    TGrantDeps,
    TGrantFor,
    TGrantLookupInput,
    TGrantLookupWire,
    TGrantMatch,
    TGrantMatchFor,
    TGrantOf,
    TGrantedAccess,
    TGrantedPair,
    TGrantSelect,
    TGrantWire,
    TGrantWires,
    TKeyOf,
    TKeyWire,
    TMaybeAuthSession,
    TMaybeAccess,
    TMaybeCredentialGrant,
    TMaybeVaultAccount,
    TMaybeVaultCipher,
    TSessionInput,
    TSessionOf,
    TSessionWire,
    TVaultAccount,
    TVaultCipher,
    TVaultJson,
    TVaultLookupInput,
};
