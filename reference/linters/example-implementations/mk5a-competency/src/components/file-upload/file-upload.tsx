import type { IInputControl } from "../text-input/text-input.interfaces";
import { FILE } from "./file-upload.styles";

const FileUpload: IInputControl = (...props) => (
    <input
        type="file"
        name={props[0].name}
        disabled={props[0].disabled}
        style={FILE}
    />
);

export { FileUpload };
