import type {
    TAppend, TOffer, TMeasure, TRecord, TEmitDescriptor, TBuildCentral,
    TResume, TFilesOf, TCancel, TFail,
} from "./archive.types.ts";

const append: TAppend = (...args) => args[0][0] === "nil"
    ? ["cons", args[1], ["nil"]]
    : ["cons", args[0][1], append(args[0][2], args[1])];

const offer: TOffer = (...args) => [
    "contents", args[1], args[0][1],
];

const finishContents: TMeasure = (...args) => [
    "measured", args[0][1], args[0][2],
];

const recordFile: TRecord = (...args) =>
    args[0][1][2] === args[1][0]
        ? [
            "accepted",
            [
                "recorded", args[0][1],
                args[0][1][0] === "manifest"
                    ? args[0][2]
                    : append(args[0][2], [
                        args[0][1][1], args[1][0], args[1][1], args[1][2],
                    ]),
            ],
        ]
        : ["wrong-entry", args[0]];

const emitDescriptor: TEmitDescriptor = (...args) => [
    "descriptor", args[0][1], args[0][2],
];

const buildCentral: TBuildCentral = (...args) => [
    "central", args[0][1], args[0][2],
];

const resumeOwner: TResume = (...args) => ["ready", args[0][2]];

const filesOf: TFilesOf = (...args) => args[0][0] === "ready"
    ? args[0][1]
    : args[0][2];

const cancel: TCancel = (...args) => ["stopped", filesOf(args[0])];
const fail: TFail = (...args) => ["failed", args[1], filesOf(args[0])];

export {
    offer, finishContents, recordFile, emitDescriptor, buildCentral,
    resumeOwner, filesOf, cancel, fail,
};
