const releases = {
  backend: "deploy.zsh", admin: "republish-spa.zsh", operations: "republish-operations.zsh",
  testflight: "ios-testflight-upload.zsh",
}
export function* plans() {
  for (const [surface, command] of Object.entries(releases)) for (const environment of ["dev", "testing"]) {
    yield { input: { surface, environment, current: true, endpoint: "https://release.example.test/ready" }, command }
  }
}
export function* refusals() {
  for (const { input } of plans()) {
    yield { input: { ...input, current: false } }
    yield { input: { ...input, environment: "nonexistent-stage" } }
    yield { input: { ...input, endpoint: "https://user:password@example.test/ready" } }
  }
}
export function* checkouts() {
  for (const nested of [true, false]) yield { input: { placement: "external" as const, nested } }
}
export function* privatePaths() {
  for (const placement of ["inside", "linked"] as const) for (const nested of [true, false]) {
    yield { input: { placement, nested } }
  }
}
