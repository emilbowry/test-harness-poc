import type { IStyle } from "../../components/style/style.interfaces";
import { SPACING_MD } from "../../components/tokens/tokens.consts";

const TOOLS: IStyle<string> = {
    display: "flex",
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: SPACING_MD,
};

export { TOOLS };
