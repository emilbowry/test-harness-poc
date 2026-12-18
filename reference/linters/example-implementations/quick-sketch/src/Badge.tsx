import type { IBadge } from "./badge.interfaces";
import type { TBadgeStyle } from "./badge.types";

const badgeStyle: TBadgeStyle = ".badge{color:navy}.badge:hover{color:blue}";
const Badge: IBadge = (...props) => (
    <span className="badge">
        <style>{badgeStyle}</style>        
        {props[0].children}
    </span>
);

export { Badge };

