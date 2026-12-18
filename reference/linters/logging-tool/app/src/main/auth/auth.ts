import {
    createDecipheriv,
    scryptSync,
} from "node:crypto";
import {
    FALSE,
    TRUE,
} from "../../shared/contracts/contracts.js";
import type {
    IAsyncPromise,
    TTextPair,
} from "../../shared/contracts/contracts.js";
import { VAULT } from "./auth.consts.js";
import type { IDecipher } from "./auth.interfaces.js";
import type {
    TAccountMatch,
    TAccountMatchFor,
    TAccountOf,
    TAccessFor,
    TAccessForGrants,
    TAccessOf,
    TAccessesOf,
    TAccessesResult,
    TAuthenticate,
    TAuthenticationArm,
    TAuthenticationArmDeps,
    TAuthenticationArmFor,
    TAuthenticatedWire,
    TAuthFailureOf,
    TAuthSessionSelect,
    TAuthSuccessOf,
    TCipherDecrypt,
    TCipherMatch,
    TCipherMatchFor,
    TCipherOf,
    TCredentialsOf,
    TCredentialGrant,
    TCredentialGrants,
    TCredentialFieldsOf,
    TCredentialFieldOf,
    TGrant,
    TGrantDeps,
    TGrantFor,
    TGrantMatch,
    TGrantMatchFor,
    TGrantOf,
    TGrantSelect,
    TGrantWires,
    TKeyOf,
    TMaybeVaultAccount,
    TMaybeVaultCipher,
    TMaybeCredentialGrant,
    TMaybeAccess,
    TSessionOf,
    TVaultAccount,
    TVaultCipher,
} from "./auth.types.js";

const cipherDecrypt: TCipherDecrypt = (...input) => {
    const initialization: Buffer = Buffer.from(input[0].iv, "base64");
    const tag: Buffer = Buffer.from(input[0].tag, "base64");
    const encrypted: Buffer = Buffer.from(
        input[0].ciphertext,
        "base64",
    );
    const decipher: IDecipher = createDecipheriv(
        "aes-256-gcm",
        input[1],
        initialization,
    );
    decipher.setAuthTag(tag);
    const chunks: Array<Buffer> = [
        decipher.update(encrypted),
        decipher.final(),
    ];
    return [Buffer.concat(chunks), input];
};

const keyOf: TKeyOf = (...input) => {
    const salt: Buffer = Buffer.from(input[1], "base64");
    const key: Buffer = scryptSync(input[0], salt, 32);
    return [key, input];
};

const accountMatchFor: TAccountMatchFor = (...username) =>
    (...account) => account[0].username === username[0];

const accountOf: TAccountOf = (...input) => {
    const match: TAccountMatch = accountMatchFor(input[1]);
    return [input[0].accounts.find(match) ?? null, input];
};

const cipherMatchFor: TCipherMatchFor = (...credentialId) =>
    (...cipher) => cipher[0].credentialId === credentialId[0];

const cipherOf: TCipherOf = (...input) => {
    const match: TCipherMatch = cipherMatchFor(input[1]);
    return [input[0].credentials.find(match) ?? null, input];
};

const credentialFieldsOf: TCredentialFieldsOf = (...plaintext) => [
    plaintext[0].toString("utf8").split("\n"),
    plaintext[0],
];

const credentialFieldOf: TCredentialFieldOf = (...input) => [
    input[0][input[1]] ?? "",
    input,
];

const credentialsOf: TCredentialsOf = (...plaintext) => {
    const fields: ReturnType<TCredentialFieldsOf> = credentialFieldsOf(
        plaintext[0],
    );
    return [[
        credentialFieldOf(fields[0], 0)[0],
        credentialFieldOf(fields[0], 1)[0],
    ], plaintext[0]];
};

const grantFor: TGrantFor = (...deps) => (...wrapped) => {
    const credentialKey: Buffer = cipherDecrypt(
        wrapped[0],
        deps[0],
    )[0];
    const encrypted: TMaybeVaultCipher = cipherOf(
        deps[1],
        wrapped[0].credentialId,
    )[0];
    const selected: TVaultCipher = encrypted ?? wrapped[0];
    const plaintext: Buffer = cipherDecrypt(
        selected,
        credentialKey,
    )[0];
    const credentials: TTextPair = credentialsOf(plaintext)[0];
    const grant: TCredentialGrant = [
        wrapped[0].credentialId,
        credentials,
    ];
    return [grant, deps, wrapped[0]];
};

const grantSelect: TGrantSelect = (...grant) => grant[0][0];

const grantMatchFor: TGrantMatchFor = (...credentialId) =>
    (...grant) => grant[0][0] === credentialId[0];

const grantOf: TGrantOf = (...input) => {
    const match: TGrantMatch = grantMatchFor(input[1]);
    return [input[0].find(match) ?? null, input];
};

const accessOf: TAccessOf = (...input) => {
    const grant: TMaybeCredentialGrant = grantOf(
        input[0],
        input[1].connection.credentialId,
    )[0];
    const access: TMaybeAccess<
        typeof input[1],
        typeof input[0]
    > = grant === null
        ? null
        : [input[1], grant[1]];
    return access;
};

const accessForGrants: TAccessForGrants = (...grants) =>
    (...device) => accessOf(grants[0], device[0]);

const accessesOf: TAccessesOf = (...input) => {
    const access: TAccessFor<typeof input[1]> = accessForGrants(input[1]);
    const accesses: TAccessesResult<
        typeof input[0],
        typeof input[1]
    > = input[0].map(access);
    return accesses;
};

const sessionOf: TSessionOf = (...input) => {
    const key: Buffer = keyOf(input[1], input[0].salt)[0];
    const grantDeps: TGrantDeps = [key, input[2]];
    const grant: TGrant<TGrantDeps> = grantFor(...grantDeps);
    const grantWires: TGrantWires =
        input[0].wrappedCredentials.map(grant);
    const grants: TCredentialGrants = grantWires.map(grantSelect);
    const identity: TTextPair = [input[0].username, input[0].role];
    return [[identity, grants], input];
};

const authenticationArmFor: TAuthenticationArmFor = (...deps) =>
    (...account) => [
        sessionOf(account[0], deps[0], deps[1])[0],
        deps[2],
        account[0],
    ];

const authenticate: TAuthenticate = (...query) => {
    const account: TMaybeVaultAccount = accountOf(VAULT, query[0])[0];
    const reason: Error = new Error("Incorrect username or password");
    const selected: IAsyncPromise<TVaultAccount> = account === null
        ? Promise.reject(reason)
        : Promise.resolve(account);
    const armDeps: TAuthenticationArmDeps<typeof query> = [
        query[1],
        VAULT,
        query,
    ];
    const arm: TAuthenticationArm<typeof armDeps> =
        authenticationArmFor(...armDeps);
    const authenticated: IAsyncPromise<TAuthenticatedWire<
        typeof query,
        TVaultAccount
    >> = selected.then(arm);
    return authenticated;
};

const authSessionSelect: TAuthSessionSelect = (...authenticated) =>
    authenticated[0][0];

const authSuccessOf: TAuthSuccessOf = (...session) => [
    TRUE,
    session[0],
    null,
];

const authFailureOf: TAuthFailureOf = (...reason) => [
    [FALSE, null, reason[0].message],
    reason[0],
];

export {
    authenticate,
    accessesOf,
    authFailureOf,
    authSessionSelect,
    authSuccessOf,
};
