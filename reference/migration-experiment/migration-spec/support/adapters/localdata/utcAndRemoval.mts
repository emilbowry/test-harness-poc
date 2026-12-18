import { z } from "zod"
import { defineAdapter } from "../../adapter.mts"
import {
  scopedClearSaved,
  scopedRemoveLocalCopy,
  utcInstantOrdering,
} from "../../contracts/localdataRegressions.mts"
import { answer, BuildError, Failure } from "../../interfaces.mts"
import type { Operations } from "../../production.mts"
import { database } from "./database.mts"

type Handler = (name: string, inputs: unknown[], operations: Operations) => Promise<unknown[]>

const rootRow = z.object({
  node: z.string(),
  datum: z.string(),
  createdAt: z.string(),
})
const subtreeRow = z.object({
  node: z.string(),
  datum: z.string(),
})
const storedState = z.object({
  localData: z.object({
    datums: z.array(z.object({
      id: z.string(),
      createdAt: z.string(),
    })),
  }),
})
const performResponse = z.object({ applied: z.boolean() })
const removalScopeShape = z.object({
  savedNodes: z.array(z.string()),
  removalToken: z.string().nullable(),
})
const historyEntryShape = z.object({
  workflowId: z.string(),
  isTerminal: z.boolean(),
  savedNodes: z.array(z.string()),
  removalToken: z.string().nullable(),
})
const historyShape = z.object({
  availableOffline: z.array(historyEntryShape),
  availableOnline: z.array(historyEntryShape),
  completed: z.array(historyEntryShape),
})

interface ConfigEntity {
  id: string
  category: "type" | "term"
  kind: string
  typeId?: string
  nominal_id?: string
  children: Array<{ childKind: string; ordered: boolean; members: Array<{ id: string }> }>
}

function buildFleetConfiguration(project: string, unit: string, assets: readonly string[], view: string) {
  const sealId = "seal-gasket"
  const entities: ConfigEntity[] = [
    { id: "type-0-Project", category: "type", kind: "Project", children: [] },
    {
      id: project,
      category: "term",
      kind: "Project",
      typeId: "type-0-Project",
      nominal_id: project,
      children: [{ childKind: "Unit", ordered: false, members: [{ id: unit }] }],
    },
    { id: "type-1-Unit", category: "type", kind: "Unit", children: [] },
    {
      id: unit,
      category: "term",
      kind: "Unit",
      typeId: "type-1-Unit",
      nominal_id: unit,
      children: [{ childKind: "Vehicle", ordered: true, members: assets.map(id => ({ id })) }],
    },
    { id: "type-2-Vehicle", category: "type", kind: "Vehicle", children: [] },
    ...assets.map((asset): ConfigEntity => ({
      id: asset,
      category: "term",
      kind: "Vehicle",
      typeId: "type-2-Vehicle",
      nominal_id: asset,
      children: [{ childKind: "Seal", ordered: false, members: [{ id: sealId }] }],
    })),
    { id: "type-3-Seal", category: "type", kind: "Seal", children: [] },
    {
      id: sealId,
      category: "term",
      kind: "Seal",
      typeId: "type-3-Seal",
      nominal_id: sealId,
      children: [],
    },
  ]
  const semanticNames: Record<string, string> = {
    [project]: project,
    [unit]: unit,
    ...Object.fromEntries(assets.map(asset => [asset, asset])),
    [sealId]: "Gasket",
  }
  return {
    kinds: ["Project", "Unit", "Vehicle", "Seal"],
    dispatchKind: "Vehicle",
    entities,
    constituentIndices: [],
    entryViewDomains: [{}],
    views: [{ id: "Side", values: [{ id: view }] }],
    semanticNames,
    roles: ["Inspection", "Repair"],
    capabilities: {
      Inspection: { commit: true, propagate: true },
      Repair: { commit: true, propagate: false },
    },
    workerAccountCaps: { Inspection: 2, Repair: 2 },
    photosPerWorkerPerEntity: 4,
  }
}

function makeNode(key: string, view: string, location: [number, number, number] | "n/a", nominal: string) {
  return {
    node: key,
    nominal_id: nominal,
    meta_data: { severity: "medium", views: [view], location },
  }
}

const handleUtcOrdering = defineAdapter(utcInstantOrdering, (input, load) => {
  const orderingAndCutoff = database(input.subject, load, api => {
    const graph = buildFleetConfiguration(input.project, input.unit, [input.asset], input.view)
    const configurationId = answer(z.string(), api.fn("pin")(graph), "Configuration identity")
    const pinned = { ...graph, configuration_id: configurationId }
    const hierarchy = [input.project, input.unit, input.asset]
    const workflowId = answer(
      z.string(),
      api.fn("identify")({ hierarchy, selectedViews: [input.view] }),
      "Workflow address",
    )
    const boundaryDatums = input.boundaries.map(boundary => ({
      id: boundary.id,
      createdAt: boundary.createdAt,
      createdBy: input.subject,
      photos: [],
      note: null,
      witness: "opening@example.test",
      delta: boundary.delta,
    }))
    const findingDatums = input.findingDatums.map((datum, index) => ({
      node: "finding-" + index,
      datum: {
        id: datum.id,
        createdAt: datum.createdAt,
        createdBy: input.subject,
        photos: [],
        note: "Finding " + datum.id,
        witness: "inspection@example.test",
        delta: datum.delta,
      },
    }))
    api.fn("open")({
      workflowId,
      acquisition: {
        configuration: pinned,
        workflow: {
          workflow_id: workflowId,
          configuration_id: configurationId,
          nodes: [
            ...hierarchy.map(id => makeNode(id, input.view, "n/a", id)),
            ...findingDatums.map(({ node }, index) =>
              makeNode(node, input.view, [0.2 + index * 0.2, 0.5, 0], "seal-gasket"),
            ),
          ],
          entity_tree: [
            { parent: input.project, child: input.unit },
            { parent: input.unit, child: input.asset },
            ...findingDatums.map(({ node }) => ({ parent: input.asset, child: node })),
          ],
          datums: [...boundaryDatums, ...findingDatums.map(entry => entry.datum)],
          holdings: [
            ...boundaryDatums.map(boundary => ({ node: input.project, datum: boundary.id })),
            ...findingDatums.map(({ node, datum }) => ({ node, datum: datum.id })),
          ],
          members: [input.subject],
        },
      },
    })

    const roots = answer(
      z.array(rootRow),
      api.fn("roots")({ workflow: workflowId }),
      "Ordered root occurrences",
    )
    const subtree = answer(
      z.array(subtreeRow),
      api.fn("subtree")({ workflow: workflowId }, input.asset, input.cutoff),
      "Subtree rows at cutoff",
    )
    const stored = answer(storedState, api.fn("read")(workflowId), "Stored workflow state")
    return {
      orderedBoundaries: roots.map(({ datum, createdAt }) => ({ datum, createdAt })),
      subtreeAtCutoff: subtree.map(row => row.datum).sort(),
      storedCreatedAts: Object.fromEntries(
        stored.localData.datums.map(datum => [datum.id, datum.createdAt]),
      ),
    }
  })

  const actionResults = database(input.subject, load, api => {
    const graph = buildFleetConfiguration(input.project, input.unit, [input.asset], input.view)
    const configurationId = answer(z.string(), api.fn("pin")(graph), "Configuration identity")
    const pinned = { ...graph, configuration_id: configurationId }
    const hierarchy = [input.project, input.unit, input.asset]
    const workflowId = answer(
      z.string(),
      api.fn("identify")({ hierarchy, selectedViews: [input.view] }),
      "Workflow address",
    )
    const boundaryDatums = input.boundaries.map(boundary => ({
      id: boundary.id,
      createdAt: boundary.createdAt,
      createdBy: input.subject,
      photos: [],
      note: null,
      witness: "opening@example.test",
      delta: boundary.delta,
    }))
    const actionNodes = input.actionAttempts.map((_, index) => ({
      node: "action-" + index,
      datum: {
        id: "action-base-" + index,
        createdAt: "2026-08-16T05:59:00Z",
        createdBy: input.subject,
        photos: [],
        note: "Prior snag " + index,
        witness: "inspection@example.test",
        delta: 0,
      },
    }))
    api.fn("open")({
      workflowId,
      acquisition: {
        configuration: pinned,
        workflow: {
          workflow_id: workflowId,
          configuration_id: configurationId,
          nodes: [
            ...hierarchy.map(id => makeNode(id, input.view, "n/a", id)),
            ...actionNodes.map(({ node }, index) =>
              makeNode(node, input.view, [0.15 + index * 0.15, 0.5, 0], "seal-gasket"),
            ),
          ],
          entity_tree: [
            { parent: input.project, child: input.unit },
            { parent: input.unit, child: input.asset },
            ...actionNodes.map(({ node }) => ({ parent: input.asset, child: node })),
          ],
          datums: [...boundaryDatums, ...actionNodes.map(entry => entry.datum)],
          holdings: [
            ...boundaryDatums.map(boundary => ({ node: input.project, datum: boundary.id })),
            ...actionNodes.map(({ node, datum }) => ({ node, datum: datum.id })),
          ],
          members: [input.subject],
        },
      },
    })
    return input.actionAttempts.map((attempt, index) => {
      const raw = answer(
        z.string(),
        api.fn("perform")(JSON.stringify({
          workflowId,
          roleIndex: 0,
          node: "action-" + index,
          control: "pass",
          createdAt: attempt.createdAt,
        })),
        "Perform action response",
      )
      return answer(performResponse, JSON.parse(raw), "Perform action").applied
    })
  })

  return { ...orderingAndCutoff, actionResults }
})

const handleScopedClearSaved = defineAdapter(scopedClearSaved, (input, load) =>
  database(input.subject, load, api => {
    const assets = [input.assetA, input.assetB, input.assetClosing]
    const graph = buildFleetConfiguration(input.project, input.unit, assets, input.view)
    const configurationId = answer(z.string(), api.fn("pin")(graph), "Configuration identity")
    const pinned = { ...graph, configuration_id: configurationId }

    function openWithDraft(asset: string, draftNode: string, draftId: string) {
      const hierarchy = [input.project, input.unit, asset]
      const workflowId = answer(
        z.string(),
        api.fn("identify")({ hierarchy, selectedViews: [input.view] }),
        "Workflow address",
      )
      api.fn("open")({
        workflowId,
        acquisition: {
          configuration: pinned,
          workflow: {
            workflow_id: workflowId,
            configuration_id: configurationId,
            nodes: [
              ...hierarchy.map(id => makeNode(id, input.view, "n/a", id)),
              makeNode(draftNode, input.view, [0.3, 0.5, 0], "seal-gasket"),
            ],
            entity_tree: [
              { parent: input.project, child: input.unit },
              { parent: input.unit, child: asset },
              { parent: asset, child: draftNode },
            ],
            datums: [
              {
                id: "boundary-" + asset,
                createdAt: input.opening,
                createdBy: input.subject,
                photos: [],
                note: null,
                witness: "opening@example.test",
                delta: 0,
              },
              {
                id: draftId,
                createdAt: input.firstDraftAt,
                createdBy: input.subject,
                photos: [],
                note: "Saved draft " + asset,
              },
            ],
            holdings: [
              { node: input.project, datum: "boundary-" + asset },
              { node: draftNode, datum: draftId },
            ],
            members: [input.subject],
          },
        },
      })
      return workflowId
    }

    const readScope = (workflowId: string, closedHistory: boolean) =>
      answer(removalScopeShape, api.fn("scope")(workflowId, closedHistory), "Removal scope")

    const wfA = openWithDraft(input.assetA, "draft-a1", "datum-a1")
    const wfB = openWithDraft(input.assetB, "draft-b1", "datum-b1")
    const wfClosing = openWithDraft(input.assetClosing, "draft-c1", "datum-c1")

    const scopeA1 = readScope(wfA, false)
    const initialTokenPresent = scopeA1.removalToken !== null && scopeA1.savedNodes.includes("draft-a1")
    if (scopeA1.removalToken === null) throw new Failure("Expected removal token for saved draft")

    // Cross-workflow token must be rejected.
    api.fn("close")(wfB, false, scopeA1.removalToken)
    const crossWorkflowClearBlocked = readScope(wfB, false).savedNodes.includes("draft-b1")

    // Clear Saved token must not operate on the closed-history view.
    api.fn("close")(wfA, true, scopeA1.removalToken)
    const wrongHistoryViewBlocked = readScope(wfA, false).savedNodes.includes("draft-a1")

    // Adding another saved holding must invalidate the previously issued token.
    api.fn("create")({
      workflowId: wfA,
      roleIndex: 0,
      parentNode: input.assetA,
      catalogueSelections: ["seal-gasket"],
      nodeIDs: [["draft-a2"]],
      location: [0.6, 0.4, 0],
      severity: "medium",
      content: {
        createdAt: input.secondDraftAt,
        createdBy: input.subject,
        photos: [],
        note: "Second saved draft",
      },
    })
    api.fn("close")(wfA, false, scopeA1.removalToken)
    const scopeA2 = readScope(wfA, false)
    const staleAfterAddBlocked =
      scopeA2.savedNodes.includes("draft-a1") && scopeA2.savedNodes.includes("draft-a2")
    if (scopeA2.removalToken === null) throw new Failure("Expected refreshed removal token")

    // Fresh token clears all saved drafts while preserving the active workflow.
    api.fn("close")(wfA, false, scopeA2.removalToken)
    const scopeAfterFresh = readScope(wfA, false)
    const freshClearRemovedDrafts =
      scopeAfterFresh.savedNodes.length === 0 && scopeAfterFresh.removalToken === null
    const activeWorkflowPreservedAfterClear = answer(
      z.boolean(),
      api.fn("exists")(wfA),
      "Active workflow presence",
    )

    // A later closure turns the workflow into a closed copy; Clear Saved must never delete it.
    const clearTokenBeforeClose = readScope(wfClosing, false).removalToken
    if (clearTokenBeforeClose === null) throw new Failure("Expected Clear Saved token prior to closure")
    api.fn("observe")({
      response: {
        configurations: [],
        workflows: [],
        partial: [],
        closedWorkflows: [{
          workflowId: wfClosing,
          configurationId,
          completedAt: input.closedAt,
        }],
      },
    })
    api.fn("close")(wfClosing, false, clearTokenBeforeClose)
    const closedCopyPreservedAfterStaleClear = answer(
      z.boolean(),
      api.fn("exists")(wfClosing),
      "Closed workflow presence after stale Clear Saved",
    )
    api.fn("close")(wfClosing, false)
    const closedCopyPreservedAfterUntokenedClearSaved = answer(
      z.boolean(),
      api.fn("exists")(wfClosing),
      "Closed workflow presence after Clear Saved",
    )

    return {
      initialTokenPresent,
      crossWorkflowClearBlocked,
      wrongHistoryViewBlocked,
      staleAfterAddBlocked,
      freshClearRemovedDrafts,
      activeWorkflowPreservedAfterClear,
      closedCopyPreservedAfterStaleClear,
      closedCopyPreservedAfterUntokenedClearSaved,
    }
  }),
)

const handleScopedRemoveLocalCopy = defineAdapter(scopedRemoveLocalCopy, (input, load) =>
  database(input.subject, load, api => {
    const graph = buildFleetConfiguration(
      input.project,
      input.unit,
      [input.reopenedAsset, input.closedAsset],
      input.view,
    )
    const configurationId = answer(z.string(), api.fn("pin")(graph), "Configuration identity")
    const pinned = { ...graph, configuration_id: configurationId }

    const readScope = (workflowId: string, closedHistory: boolean) =>
      answer(removalScopeShape, api.fn("scope")(workflowId, closedHistory), "Removal scope")

    // 1. Reopened workflow holding both closed-history rows and a current private draft.
    const reopenedHierarchy = [input.project, input.unit, input.reopenedAsset]
    const wfReopened = answer(
      z.string(),
      api.fn("identify")({ hierarchy: reopenedHierarchy, selectedViews: [input.view] }),
      "Reopened workflow address",
    )
    api.fn("open")({
      workflowId: wfReopened,
      acquisition: {
        configuration: pinned,
        workflow: {
          workflow_id: wfReopened,
          configuration_id: configurationId,
          nodes: [
            ...reopenedHierarchy.map(id => makeNode(id, input.view, "n/a", id)),
            makeNode("closed-item-1", input.view, [0.2, 0.3, 0], "seal-gasket"),
            makeNode("draft-1", input.view, [0.7, 0.4, 0], "seal-gasket"),
          ],
          entity_tree: [
            { parent: input.project, child: input.unit },
            { parent: input.unit, child: input.reopenedAsset },
            { parent: input.reopenedAsset, child: "closed-item-1" },
            { parent: input.reopenedAsset, child: "draft-1" },
          ],
          datums: [
            {
              id: "closed-root-1",
              createdAt: input.firstOpening,
              createdBy: input.subject,
              photos: [],
              note: null,
              witness: "opening@example.test",
            },
            {
              id: "closed-d1",
              createdAt: input.firstOpening,
              createdBy: input.subject,
              photos: [],
              note: "Prior closed finding",
              witness: "inspection@example.test",
            },
            {
              id: "open-root-2",
              createdAt: input.secondOpening,
              createdBy: input.subject,
              photos: [],
              note: null,
              witness: "opening@example.test",
              delta: 0,
            },
            {
              id: "draft-d1",
              createdAt: input.draftAt,
              createdBy: input.subject,
              photos: [],
              note: "Current private draft",
            },
          ],
          holdings: [
            { node: input.project, datum: "closed-root-1" },
            { node: "closed-item-1", datum: "closed-d1" },
            { node: input.project, datum: "open-root-2" },
            { node: "draft-1", datum: "draft-d1" },
          ],
          members: [input.subject],
        },
      },
    })

    const rawHistory = answer(
      z.string(),
      api.fn("history")(JSON.stringify({
        roleIndex: 0,
        isOnline: false,
        usesDispatchCompletionScope: false,
      })),
      "Work History response",
    )
    const parsedHistory = answer(historyShape, JSON.parse(rawHistory), "Work History")
    const offlineEntry = parsedHistory.availableOffline.find(entry => entry.workflowId === wfReopened)
    const completedEntry = parsedHistory.completed.find(entry => entry.workflowId === wfReopened)
    const historySeparatesViews =
      offlineEntry !== undefined &&
      completedEntry !== undefined &&
      offlineEntry.removalToken !== null && completedEntry.removalToken !== null &&
      offlineEntry.savedNodes.includes("draft-1") &&
      completedEntry.savedNodes.length === 0

    // Adding a second current private draft changes only the Clear Saved scope, not closed history.
    api.fn("create")({
      workflowId: wfReopened,
      roleIndex: 0,
      parentNode: input.reopenedAsset,
      catalogueSelections: ["seal-gasket"],
      nodeIDs: [["draft-2"]],
      location: [0.8, 0.5, 0],
      severity: "medium",
      content: {
        createdAt: input.secondDraftAt,
        createdBy: input.subject,
        photos: [],
        note: "Second current private draft",
      },
    })
    const closed = readScope(wfReopened, true)
    if (closed.removalToken === null) throw new Failure("Expected closed-history removal token")
    // A fresh confirmation targets only the closed view, despite the new private draft.
    api.fn("close")(wfReopened, true, closed.removalToken)
    const draftScopeAfter = readScope(wfReopened, false)
    const closedScopeAfter = readScope(wfReopened, true)
    const removingClosedHistoryPreservesDrafts =
      answer(z.boolean(), api.fn("exists")(wfReopened), "Reopened workflow presence") &&
      draftScopeAfter.savedNodes.includes("draft-1") &&
      draftScopeAfter.savedNodes.includes("draft-2")
    const closedHistoryClearedOnReopened = closedScopeAfter.removalToken === null

    // 2. Terminal closed local copy whose targeted holdings change before confirmation.
    const closedHierarchy = [input.project, input.unit, input.closedAsset]
    const wfClosed = answer(
      z.string(),
      api.fn("identify")({ hierarchy: closedHierarchy, selectedViews: [input.view] }),
      "Closed workflow address",
    )
    const baseClosedNodes = [
      ...closedHierarchy.map(id => makeNode(id, input.view, "n/a", id)),
      makeNode("term-item-1", input.view, [0.25, 0.5, 0], "seal-gasket"),
    ]
    const baseClosedRelations = [
      { parent: input.project, child: input.unit },
      { parent: input.unit, child: input.closedAsset },
      { parent: input.closedAsset, child: "term-item-1" },
    ]
    const baseClosedDatums = [
      {
        id: "term-root",
        createdAt: input.firstOpening,
        createdBy: input.subject,
        photos: [],
        note: null,
        witness: "opening@example.test",
      },
      {
        id: "term-d1",
        createdAt: input.firstOpening,
        createdBy: input.subject,
        photos: [],
        note: "Closed copy finding 1",
        witness: "inspection@example.test",
      },
    ]
    const baseClosedHoldings = [
      { node: input.project, datum: "term-root" },
      { node: "term-item-1", datum: "term-d1" },
    ]
    api.fn("open")({
      workflowId: wfClosed,
      acquisition: {
        configuration: pinned,
        workflow: {
          workflow_id: wfClosed,
          configuration_id: configurationId,
          nodes: baseClosedNodes,
          entity_tree: baseClosedRelations,
          datums: baseClosedDatums,
          holdings: baseClosedHoldings,
          members: [],
        },
      },
    })
    const termTokenBefore = readScope(wfClosed, true).removalToken
    if (termTokenBefore === null) throw new Failure("Expected terminal removal token")

    // Targeted closed-history holdings change before confirmation completes.
    api.fn("open")({
      workflowId: wfClosed,
      acquisition: {
        configuration: pinned,
        workflow: {
          workflow_id: wfClosed,
          configuration_id: configurationId,
          nodes: [
            ...baseClosedNodes,
            makeNode("term-item-2", input.view, [0.75, 0.5, 0], "seal-gasket"),
          ],
          entity_tree: [
            ...baseClosedRelations,
            { parent: input.closedAsset, child: "term-item-2" },
          ],
          datums: [
            ...baseClosedDatums,
            {
              id: "term-d2",
              createdAt: input.firstOpening,
              createdBy: input.subject,
              photos: [],
              note: "Closed copy finding 2",
              witness: "inspection@example.test",
            },
          ],
          holdings: [
            ...baseClosedHoldings,
            { node: "term-item-2", datum: "term-d2" },
          ],
          members: [],
        },
      },
    })
    const termTokenAfter = readScope(wfClosed, true).removalToken
    if (termTokenAfter === null) throw new Failure("Expected updated terminal removal token")

    api.fn("close")(wfClosed, true, termTokenBefore)
    const staleTerminalTokenRejected =
      answer(z.boolean(), api.fn("exists")(wfClosed), "Terminal workflow after stale token")

    api.fn("close")(wfClosed, true, termTokenAfter)
    const freshTerminalTokenRemovedCopy = !answer(
      z.boolean(),
      api.fn("exists")(wfClosed),
      "Terminal workflow after fresh token",
    )

    return {
      historySeparatesViews,
      removingClosedHistoryPreservesDrafts,
      closedHistoryClearedOnReopened,
      staleTerminalTokenRejected,
      freshTerminalTokenRemovedCopy,
    }
  }),
)

const handlers = new Map<string, Handler>([
  [utcInstantOrdering.name, handleUtcOrdering],
  [scopedClearSaved.name, handleScopedClearSaved],
  [scopedRemoveLocalCopy.name, handleScopedRemoveLocalCopy],
])

export default async function observe(name: string, inputs: unknown[], operations: Operations) {
  const handler = handlers.get(name)
  if (!handler) throw new BuildError("Incompatible adapter for " + name)
  return handler(name, inputs, operations)
}
