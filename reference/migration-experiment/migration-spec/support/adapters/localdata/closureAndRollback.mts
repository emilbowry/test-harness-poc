import { observeNative } from "../ios.mts"
import { compile } from "../ios/build.mts"
import { z } from "zod"
import { defineAdapter } from "../../adapter.mts"
import {
  rollbackCacheInvalidation,
  visitScopedClosure,
} from "../../contracts/localdataRegressions.mts"
import { answer, BuildError } from "../../interfaces.mts"
import type { Operations } from "../../production.mts"
import { database } from "./database.mts"

type Handler = (name: string, inputs: unknown[], operations: Operations) => Promise<unknown[]>

const placeholderSchema = z.object({
  id: z.string(),
  note: z.null(),
  photos: z.array(z.unknown()),
  createdAt: z.string(),
  createdBy: z.string(),
  delta: z.number(),
})

const readStateSchema = z.object({
  localData: z.object({
    members: z.array(z.string()),
    datums: z.array(z.object({
      id: z.string(),
      delta: z.number().optional(),
      witness: z.string().optional(),
    })),
    holdings: z.array(z.object({
      node: z.string(),
      datum: z.string(),
    })),
  }),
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

const handleVisitScopedClosure = defineAdapter(visitScopedClosure, (input, load) =>
  database(input.subject, load, api => {
    const graph = buildFleetConfiguration(input.project, input.unit, [input.asset], input.view)
    const configurationId = answer(z.string(), api.fn("pin")(graph), "Configuration identity")
    const pinned = { ...graph, configuration_id: configurationId }
    const hierarchy = [input.project, input.unit, input.asset]
    const workflowId = answer(
      z.string(),
      api.fn("identify")({ hierarchy, selectedViews: [input.view] }),
      "Workflow address",
    )
    const placeholder = answer(
      placeholderSchema,
      api.fn("placeholder")(workflowId),
      "Initialisation placeholder",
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
            makeNode("item-old", input.view, [0.2, 0.3, 0], "seal-gasket"),
            makeNode("item-new", input.view, [0.4, 0.5, 0], "seal-gasket"),
            makeNode("item-draft", input.view, [0.6, 0.5, 0], "seal-gasket"),
            makeNode("item-proto", input.view, [0.8, 0.5, 0], "seal-gasket"),
          ],
          entity_tree: [
            { parent: input.project, child: input.unit },
            { parent: input.unit, child: input.asset },
            { parent: input.asset, child: "item-old" },
            { parent: input.asset, child: "item-new" },
            { parent: input.asset, child: "item-draft" },
            { parent: input.asset, child: "item-proto" },
          ],
          datums: [
            {
              id: "boundary-old",
              createdAt: input.olderOpening,
              createdBy: input.subject,
              photos: [],
              note: null,
              witness: "opening@example.test",
              delta: 0,
            },
            {
              id: "boundary-new",
              createdAt: input.newerOpening,
              createdBy: input.subject,
              photos: [],
              note: null,
              witness: "opening@example.test",
              delta: 0,
            },
            placeholder,
            {
              id: "finding-old",
              createdAt: input.olderFindingAt,
              createdBy: input.subject,
              photos: [],
              note: "Older visit finding",
              witness: "inspection@example.test",
              delta: 1,
            },
            {
              id: "finding-new",
              createdAt: input.newerFindingAt,
              createdBy: input.subject,
              photos: [],
              note: "Newer visit finding",
              witness: "inspection@example.test",
              delta: 1,
            },
            {
              id: "draft-new",
              createdAt: input.draftAt,
              createdBy: input.subject,
              photos: [],
              note: "Unwitnessed private draft",
            },
            {
              id: "proto-new",
              createdAt: input.protoAt,
              createdBy: input.subject,
              photos: [],
              note: "Unwitnessed pending submission",
              delta: 1,
            },
          ],
          holdings: [
            { node: input.project, datum: "boundary-old" },
            { node: input.project, datum: "boundary-new" },
            { node: input.project, datum: placeholder.id },
            { node: "item-old", datum: "finding-old" },
            { node: "item-new", datum: "finding-new" },
            { node: "item-draft", datum: "draft-new" },
            { node: "item-proto", datum: "proto-new" },
          ],
          members: [input.subject],
        },
      },
    })

    api.fn("observe")({
      response: {
        configurations: [],
        workflows: [],
        partial: [],
        closedWorkflows: [{
          workflowId,
          configurationId,
          completedAt: input.closureCompletedAt,
        }],
      },
    })

    const state = answer(readStateSchema, api.fn("read")(workflowId), "Stored workflow after closure")
    const { members, datums, holdings } = state.localData
    const isClosed = (id: string) =>
      datums.some(datum => datum.id === id && datum.witness !== undefined && datum.delta === undefined)
    return {
      membersAfter: members,
      placeholderPresent:
        holdings.some(holding => holding.datum === placeholder.id) &&
        datums.some(datum => datum.id === placeholder.id),
      olderBoundaryClosed: isClosed("boundary-old"),
      olderFindingClosed: isClosed("finding-old"),
      newerBoundaryClosed: isClosed("boundary-new"),
      newerFindingClosed: isClosed("finding-new"),
      draftPresent: holdings.some(holding => holding.datum === "draft-new"),
      protoPresent: holdings.some(holding => holding.datum === "proto-new"),
    }
  }),
)

let rollbackBinary: ReturnType<typeof compile> | undefined
const handleRollbackInvalidation = defineAdapter(rollbackCacheInvalidation, (input, load) => {
  const api = load()
  const graph = buildFleetConfiguration(
    input.project,
    input.unit,
    [input.committedAsset, input.uncommittedAsset],
    input.view,
  )
  const configurationId = answer(z.string(), api.fn("pin")(graph), "Configuration identity")
  const pinned = { ...graph, configuration_id: configurationId }

  const committedHierarchy = [input.project, input.unit, input.committedAsset]
  const uncommittedHierarchy = [input.project, input.unit, input.uncommittedAsset]
  const wfCommitted = answer(
    z.string(),
    api.fn("identify")({ hierarchy: committedHierarchy, selectedViews: [input.view] }),
    "Committed workflow address",
  )
  const wfUncommitted = answer(
    z.string(),
    api.fn("identify")({ hierarchy: uncommittedHierarchy, selectedViews: [input.view] }),
    "Uncommitted workflow address",
  )

  const boundaryDatum = {
    id: "boundary-committed",
    createdAt: input.opening,
    createdBy: input.subject,
    photos: [] as string[],
    note: null,
    witness: "opening@example.test",
    delta: 0,
  }
  const committedDatum = {
    id: "datum-committed",
    createdAt: input.committedAt,
    createdBy: input.subject,
    photos: [] as string[],
    note: "Committed observation",
    witness: "inspection@example.test",
    delta: 0,
  }

  const committed = {
    workflowId: wfCommitted,
    acquisition: {
      configuration: pinned,
      workflow: {
        workflow_id: wfCommitted,
        configuration_id: configurationId,
        nodes: [
          ...committedHierarchy.map(id => makeNode(id, input.view, "n/a", id)),
          makeNode(input.committedItem, input.view, [0.25, 0.5, 0], "seal-gasket"),
        ],
        entity_tree: [
          { parent: input.project, child: input.unit },
          { parent: input.unit, child: input.committedAsset },
          { parent: input.committedAsset, child: input.committedItem },
        ],
        datums: [boundaryDatum, committedDatum],
        holdings: [
          { node: input.project, datum: boundaryDatum.id },
          { node: input.committedItem, datum: committedDatum.id },
        ],
        members: [input.subject],
      },
    },
  }

  const observationResponse = {
    configurations: [],
    workflows: [{
      nodes: [
        ...committedHierarchy.map(id => makeNode(id, input.view, "n/a", id)),
        makeNode(input.committedItem, input.view, [0.25, 0.5, 0], "seal-gasket"),
        makeNode(input.uncommittedObservedItem, input.view, [0.7, 0.4, 0], "seal-gasket"),
      ],
      relations: [
        { parent: input.project, child: input.unit },
        { parent: input.unit, child: input.committedAsset },
        { parent: input.committedAsset, child: input.committedItem },
        { parent: input.committedAsset, child: input.uncommittedObservedItem },
      ],
      datums: [
        boundaryDatum,
        committedDatum,
        {
          id: "datum-observed",
          createdAt: input.uncommittedObservedAt,
          createdBy: "peer-inspector",
          photos: [] as string[],
          note: "Observed peer finding",
          witness: "peer@example.test",
          delta: 0,
        },
      ],
      holdings: [
        { node: input.project, datum: boundaryDatum.id },
        { node: input.committedItem, datum: committedDatum.id },
        { node: input.uncommittedObservedItem, datum: "datum-observed" },
      ],
      members: [input.subject],
      cut: input.committedAsset,
      configuration_id: configurationId,
    }],
    partial: [],
  }

  const provisional = {
    workflowId: wfUncommitted,
    acquisition: {
      configuration: pinned,
      workflow: {
        workflow_id: wfUncommitted,
        configuration_id: configurationId,
        nodes: uncommittedHierarchy.map(id => makeNode(id, input.view, "n/a", id)),
        entity_tree: [
          { parent: input.project, child: input.unit },
          { parent: input.unit, child: input.uncommittedAsset },
        ],
        datums: [{
          id: "boundary-uncommitted",
          createdAt: input.opening,
          createdBy: input.subject,
          photos: [],
          note: null,
          witness: "opening@example.test",
          delta: 0,
        }],
        holdings: [{ node: input.project, datum: "boundary-uncommitted" }],
        members: [input.subject],
      },
    },
  }

  const wire = (operation: string, value: unknown) =>
    JSON.stringify(answer(z.object({}).passthrough(), api.fn(operation)(value), "Workflow wire payload"))
  rollbackBinary ??= compile(load.nativeBindings(), "Rollback")
  const result = observeNative(rollbackBinary, rollbackCacheInvalidation.name, {
    ...input,
    committed: { workflowId: wfCommitted, body: wire("acquire", committed.acquisition) },
    provisional: { workflowId: wfUncommitted, body: wire("acquire", provisional.acquisition) },
    observation: { body: wire("delivery", observationResponse) },
  })
  return answer(rollbackCacheInvalidation.output, result, rollbackCacheInvalidation.name)
})

const handlers = new Map<string, Handler>([
  [visitScopedClosure.name, handleVisitScopedClosure],
  [rollbackCacheInvalidation.name, handleRollbackInvalidation],
])

export default async function observe(name: string, inputs: unknown[], operations: Operations) {
  const handler = handlers.get(name)
  if (!handler) throw new BuildError("Incompatible adapter for " + name)
  return handler(name, inputs, operations)
}
