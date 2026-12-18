import type { IStyle } from "../../components/style/style.interfaces";
import { FULL_WIDTH } from "../../components/text-input/text-input.consts";
import { SPACING_MD } from "../../components/tokens/tokens.consts";
import { FORM_WIDTH } from "./submit.consts";

const FORM: IStyle<string> = {
    display: "flex",
    flexDirection: "column",
    alignItems: "stretch",
    gap: SPACING_MD,
    width: FULL_WIDTH,
    maxWidth: FORM_WIDTH,
};

const FOOT_ROW: IStyle<string> = {
    display: "flex",
    flexDirection: "row",
    justifyContent: "flex-end",
};

export { FOOT_ROW, FORM };
