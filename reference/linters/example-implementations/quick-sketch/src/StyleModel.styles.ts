import type {
    IInlineStyle,
    ISheetDeclarations,
} from "./style-model.interfaces";
import type { TMakeComputedStyle } from "./style-model.types";

const InlineStyle: IInlineStyle = {
    color: "navy",
    display: "inline-block",
};

const SheetDeclarations: ISheetDeclarations = {
    color: "navy",
    display: "inline-block",
};

const makeComputedStyle: TMakeComputedStyle = (...length) => (...time) => ({
    padding: length[0],
    transitionDuration: time[0],
});

export {
    InlineStyle,
    makeComputedStyle,
    SheetDeclarations,
};
