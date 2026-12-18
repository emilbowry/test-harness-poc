const build = (...args: []): number => later;
const eager: number = build();
const later: number = 7;
export { build, eager };
