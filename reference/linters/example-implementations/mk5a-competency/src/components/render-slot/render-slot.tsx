import type { IRender } from "./render-slot.interfaces";
import type {
    TMaterialiseNode,
    TMaterialiseRender,
} from "./render-slot.types";

const materialiseNode: TMaterialiseNode = (...slot) => slot[0] ?? slot[1];

const materialiseRender: TMaterialiseRender = (...fn) => {
    const Render: IRender = fn[0];
    return <Render />;
};

export { materialiseNode, materialiseRender };
