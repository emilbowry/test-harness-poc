import assert from "node:assert/strict"
import { defineTest } from "../../../../support/specification.mts"
import { catalogueNominalMatch } from "../../../../support/contracts/localdataRegressions.mts"
import { catalogueNominalCases } from "../../../../support/fixtures/localdataRegressions.mts"

export default defineTest(catalogueNominalMatch, catalogueNominalCases, (scenario, outcome) => {
  assert.equal(outcome.directMatchId, scenario.expectedDirectId)
  const { actualNodeId, siblings } = scenario.input
  const selected = siblings.find(item => item.id === scenario.expectedDirectId)
  if (selected) {
    assert.equal(outcome.editorResolved, true)
    if (selected.id !== actualNodeId || outcome.editorSelectedCatalogueId !== null) {
      assert.equal(outcome.editorSelectedCatalogueId, selected.id)
    }
    assert.ok(outcome.surfaceLineageValues.some(value =>
      value === selected.label || (selected.nominalId === null && value === actualNodeId)))
  } else {
    assert.equal(outcome.editorSelectedCatalogueId, null)
    assert.ok(!outcome.surfaceLineageValues.some(value => siblings.some(item => item.label === value)))
  }
})
