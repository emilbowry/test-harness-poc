import type { ITextInput } from "./text-input.interfaces.js";
import { TEXT_INPUT } from "./text-input.styles.js";

const TextInput: ITextInput = (...props) => (
    <input {...props[0]} style={TEXT_INPUT} />
);

export { TextInput };
