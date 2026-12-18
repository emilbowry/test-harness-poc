import { Label } from "../label/label";
import { MetadataLine } from "../metadata-line/metadata-line";
import type { IChildrenComponent } from "../react/react.interfaces";
import { StatusDotClosed, StatusDotOpen } from "../status-dot/status-dot";
import { TextAction } from "../text-action/text-action";
import { ThumbnailStack } from "../thumbnail-stack/thumbnail-stack";
import { ISSUE_TITLE, PILL_ITEMS } from "./issue-list-row.consts";
import {
    BODY,
    HEADER,
    LEAD,
    PILL_ITEM,
    PILLS,
    ROW,
    ROW_CLOSED,
    TITLE,
    TRAIL,
} from "./issue-list-row.styles";
import type { TToPill } from "./issue-list-row.types";

const IssueTitle: IChildrenComponent = (...props) => (
    <span style={TITLE}>
        {ISSUE_TITLE}
        {props[0].children}
    </span>
);

const toPill: TToPill = (...cell) => (
    <li key={cell[0]} style={PILL_ITEM}>
        <Label>{cell[0]}</Label>
    </li>
);

const IssuePills: IChildrenComponent = (...props) => (
    <ul style={PILLS}>
        {PILL_ITEMS.map(toPill)}
        {props[0].children}
    </ul>
);

const IssueHeader: IChildrenComponent = (...props) => (
    <div style={HEADER}>
        <IssueTitle />
        <IssuePills />
        {props[0].children}
    </div>
);

const IssueBody: IChildrenComponent = (...props) => (
    <div style={BODY}>
        <IssueHeader />
        <MetadataLine />
        {props[0].children}
    </div>
);

const IssueLeadOpen: IChildrenComponent = (...props) => (
    <div style={LEAD}>
        <StatusDotOpen />
        <IssueBody />
        {props[0].children}
    </div>
);

const IssueLeadClosed: IChildrenComponent = (...props) => (
    <div style={LEAD}>
        <StatusDotClosed />
        <IssueBody />
        {props[0].children}
    </div>
);

const IssueTrail: IChildrenComponent = (...props) => (
    <div style={TRAIL}>
        <ThumbnailStack />
        <TextAction>View</TextAction>
        {props[0].children}
    </div>
);

const IssueRowOpen: IChildrenComponent = (...props) => (
    <div style={ROW}>
        <IssueLeadOpen />
        <IssueTrail />
        {props[0].children}
    </div>
);

const IssueRowClosed: IChildrenComponent = (...props) => (
    <div style={ROW_CLOSED}>
        <IssueLeadClosed />
        <IssueTrail />
        {props[0].children}
    </div>
);

export { IssueRowClosed, IssueRowOpen };
