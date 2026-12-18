export async function measure(from, to) {
    const runtime = await import("./runtime.cjs");
    return { value: runtime.default(from, to), units: "ticks" };
}
