import type { TItems } from "./itemList.types";
import type { IChildrenComponent } from "./react.interfaces";

const items: TItems = ["alpha", "beta", "gamma"];

const ItemList: IChildrenComponent = (...props) => (
    <ul>
        <li key={items[0]}>{items[0]}</li>
        <li key={items[1]}>{items[1]}</li>
        <li key={items[2]}>{items[2]}</li>
        {props[0].children}
    </ul>
);

export { ItemList };
