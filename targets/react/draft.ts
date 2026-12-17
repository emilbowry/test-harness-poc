export function sanitise(raw: string): string {
  return raw.replace(/^ +| +$/g, "");
}

export function classify(raw: string) {
  const text = sanitise(raw);
  const count = Array.from(text).length;
  return { text, count, eligible: count >= 1 && count <= 5 };
}
