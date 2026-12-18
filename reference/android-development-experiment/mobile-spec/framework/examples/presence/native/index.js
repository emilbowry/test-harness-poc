export function describe(slot) {
    if (!Object.hasOwn(slot, "value")) return "missing";
    const value = slot.value;
    if (value === undefined) return "undefined";
    if (value === null) return "null";
    return value === 0 ? "zero" : value > 0 ? "+" : "-";
}

export function negate(slot) {
    const { value } = slot;
    return typeof value === "number" ? { value: 0 - value } : { ...slot };
}
