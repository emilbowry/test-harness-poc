type TEntryKind = "file" | "manifest";
type TEntry = [TEntryKind, string, string];
type TFile = [string, string, number, string];
type TNil = ["nil"];
type TFiles = TNil | ["cons", TFile, TFiles];
type TReady = ["ready", TFiles];
type TContents = ["contents", TEntry, TFiles];
type TMeasured = ["measured", TEntry, TFiles];
type TRecorded = ["recorded", TEntry, TFiles];
type TDescriptor = ["descriptor", TEntry, TFiles];
type TCentral = ["central", TEntry, TFiles];
type TActive = TContents | TMeasured | TRecorded | TDescriptor | TCentral;
type TState = TReady | TActive;
type TAck = [string, number, string];
type TAccepted = ["accepted", TRecorded];
type TRejected = ["wrong-entry", TMeasured];
type TRecordResult = TAccepted | TRejected;
type TStopped = ["stopped", TFiles];
type TFailed = ["failed", string, TFiles];

type TAppendArgs = [TFiles, TFile];
type TAppend = (...args: TAppendArgs) => TFiles;
type TOfferArgs = [TReady, TEntry];
type TOffer = (...args: TOfferArgs) => TContents;
type TMeasureArgs = [TContents];
type TMeasure = (...args: TMeasureArgs) => TMeasured;
type TRecordArgs = [TMeasured, TAck];
type TRecord = (...args: TRecordArgs) => TRecordResult;
type TDescriptorArgs = [TRecorded];
type TEmitDescriptor = (...args: TDescriptorArgs) => TDescriptor;
type TCentralArgs = [TDescriptor];
type TBuildCentral = (...args: TCentralArgs) => TCentral;
type TResumeArgs = [TCentral];
type TResume = (...args: TResumeArgs) => TReady;
type TFilesArgs = [TState];
type TFilesOf = (...args: TFilesArgs) => TFiles;
type TCancel = (...args: TFilesArgs) => TStopped;
type TFailArgs = [TState, string];
type TFail = (...args: TFailArgs) => TFailed;

export type {
    TEntryKind, TEntry, TFile, TNil, TFiles, TReady, TContents, TMeasured,
    TRecorded, TDescriptor, TCentral, TActive, TState, TAck, TAccepted,
    TRejected, TRecordResult, TStopped, TFailed, TAppendArgs, TAppend,
    TOfferArgs, TOffer, TMeasureArgs, TMeasure, TRecordArgs, TRecord,
    TDescriptorArgs, TEmitDescriptor, TCentralArgs, TBuildCentral,
    TResumeArgs, TResume, TFilesArgs, TFilesOf, TCancel, TFailArgs, TFail,
};
