import type { IChildrenComponent } from "../react/react.interfaces";
import { CAPACITY, IMAGES } from "./thumbnail-stack.consts";
import {
    overflowStyle,
    stackStyle,
    thumbStyle,
} from "./thumbnail-stack.styles";
import type { TToThumb } from "./thumbnail-stack.types";

const toThumb: TToThumb = (...cell) => (
    <img key={cell[0]} src={cell[0]} alt="" style={thumbStyle} />
);

const ThumbnailOverflow: IChildrenComponent = (...props) => (
    <span style={overflowStyle}>
        +{IMAGES.length - CAPACITY}
        {props[0].children}
    </span>
);

const ThumbnailStack: IChildrenComponent = (...props) => (
    <span style={stackStyle} role="group" aria-label="Image thumbnails">
        {IMAGES.slice(0, CAPACITY).map(toThumb)}
        {IMAGES.length > CAPACITY ? <ThumbnailOverflow /> : null}
        {props[0].children}
    </span>
);

export { ThumbnailStack };
