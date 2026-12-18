import type {
    IChildrenComponent,
} from "../../components/react/react.interfaces";
import { GUIDE_TITLE } from "./guide.consts";

const Guide: IChildrenComponent = (...props) => (
    <div>
        <h2>{GUIDE_TITLE}</h2>
        <p>Open Submit task and choose the subsystem you worked on.</p>
        <p>Pick the task or VMI, then complete the log-entry fields.</p>
        <p>Attach an evidence file and press Submit.</p>
        <p>The entry appears in Task History for this session.</p>
        {props[0].children}
    </div>
);

export { Guide };
