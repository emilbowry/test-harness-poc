import { z } from "zod"
import { defineAdapter } from "../../adapter.mts"
import {
  capabilityReview,
  visitBoundarySubmission,
} from "../../contracts/localdataRegressions.mts"
import { answer, BuildError, Failure } from "../../interfaces.mts"
import type { Operations } from "../../production.mts"
import { database } from "./database.mts"
import { facetFor, selectedFilters } from "./postFilter.mts"

type Handler = (name: string, inputs: unknown[], operations: Operations) => Promise<unknown[]>

const performResponse = z.object({ applied: z.boolean() })
const signOffResponse = z.object({ status: z.enum(["recorded", "alreadyRecorded", "unavailable"]) })
const storedState = z.object({
  localData: z.object({
    datums: z.array(z.object({
      id: z.string(),
      createdBy: z.string(),
      note: z.string().nullish(),
      createdAt: z.string(),
      delta: z.number().optional(),
      witness: z.string().optional(),
    })),
    holdings: z.array(z.object({
      node: z.string(),
      datum: z.string(),
    })),
  }),
})
const surfaceResponse = z.object({
  projection: z.object({
    workItems: z.array(z.object({ id: z.string() })),
    filters: z.array(z.object({
      id: z.string(), options: z.array(z.object({ id: z.string(), label: z.string() })),
    })),
  }),
  signOff: z.object({
    visible: z.boolean(),
    readOnly: z.boolean(),
    requiresIndividualReview: z.boolean(),
    hasEarlierDrafts: z.boolean(),
    reviewToken: z.string().optional(),
  }),
})

interface TermEntity {
  id: string
  category: "type" | "term"
  kind: string
  nominal_id?: string
  typeId?: string
  children: Array<{ childKind: string; ordered: boolean; members: Array<{ id: string }> }>
}

function buildConfiguration(args: {
  project: string
  unit: string
  asset: string
  view: string
  roles: readonly string[]
  capabilities: Readonly<Record<string, { commit: boolean; propagate: boolean }>>
  seals: readonly { key: string; label: string }[]
}) {
  const entities = new Map<string, TermEntity>()
  const names: Record<string, string> = {}
  const kinds = new Set<string>()
  function addTerm(id: string, kind: string, depth: number, label: string) {
    const existing = entities.get(id)
    if (existing) return existing
    const typeId = "type-" + depth + "-" + kind
    kinds.add(kind)
    if (!entities.has(typeId)) {
      entities.set(typeId, { id: typeId, category: "type", kind, children: [] })
    }
    const entity: TermEntity = { id, typeId, category: "term", kind, nominal_id: id, children: [] }
    names[id] = label
    entities.set(id, entity)
    return entity
  }
  function link(parent: TermEntity, child: TermEntity, ordered = false) {
    let group = parent.children.find(entry => entry.childKind === child.kind)
    if (!group) {
      group = { childKind: child.kind, ordered, members: [] }
      parent.children.push(group)
    }
    if (!group.members.some(member => member.id === child.id)) {
      group.members.push({ id: child.id })
    }
  }
  const site = addTerm(args.project, "Project", 0, args.project)
  const bay = addTerm(args.unit, "Unit", 1, args.unit)
  const vehicle = addTerm(args.asset, "Vehicle", 2, args.asset)
  link(site, bay)
  link(bay, vehicle, true)
  for (const seal of args.seals) {
    link(vehicle, addTerm(seal.key, "Seal", 3, seal.label))
  }
  const workerAccountCaps = Object.fromEntries(args.roles.map(role => [role, 2]))
  return {
    kinds: [...kinds],
    dispatchKind: "Vehicle",
    entities: [...entities.values()],
    constituentIndices: [],
    entryViewDomains: [{}],
    views: [{ id: "Side", values: [{ id: args.view }] }],
    semanticNames: names,
    roles: [...args.roles],
    capabilities: args.capabilities,
    workerAccountCaps,
    photosPerWorkerPerEntity: 4,
  }
}

// Compare whole UTC seconds first, then exact fractional seconds of any precision.
function after(value: string, boundary: string): boolean {
  const instant = (raw: string) => {
    const match = /^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)(?:\.(\d+))?Z$/.exec(raw)
    if (!match || !Number.isFinite(Date.parse(raw))) throw new Failure("Invalid contribution instant")
    return { second: Date.parse(match[1] + "Z"), fraction: match[2] ?? "" }
  }
  const a = instant(value), b = instant(boundary)
  const digits = Math.max(a.fraction.length, b.fraction.length)
  return a.second === b.second ? a.fraction.padEnd(digits, "0") > b.fraction.padEnd(digits, "0")
    : a.second > b.second
}

const handleVisitBoundary = defineAdapter(visitBoundarySubmission, (input, load) => {
  const isDraftCase =
    input.caseKind === "currentDraft" ||
    input.caseKind === "earlierDraft" ||
    input.caseKind === "foreignDraft"

  const saveNow = input.caseKind === "currentDraft"
  function setup(api: ReturnType<Operations>) {
    const graph = buildConfiguration({
      project: input.project,
      unit: input.unit,
      asset: input.asset,
      view: input.view,
      roles: ["Inspection", "Repair"],
      capabilities: {
        Inspection: { commit: true, propagate: true },
        Repair: { commit: true, propagate: false },
      },
      seals: [{ key: "catalogued-seal", label: "Gasket" }],
    })
    const configurationId = answer(z.string(), api.fn("pin")(graph), "Configuration identity")
    const pinned = { ...graph, configuration_id: configurationId }
    const hierarchy = [input.project, input.unit, input.asset]
    const workflowId = answer(
      z.string(),
      api.fn("identify")({ hierarchy, selectedViews: [input.view] }),
      "Workflow address",
    )
    const boundaries = [
      {
        id: "boundary-prev",
        createdAt: input.previousOpening,
        createdBy: input.subject,
        photos: [],
        note: null,
        witness: "opening@example.test",
        delta: 0,
      },
      {
        id: "boundary-curr",
        createdAt: input.opening,
        createdBy: input.subject,
        photos: [],
        note: null,
        witness: "opening@example.test",
        delta: 0,
      },
    ]
    const itemDatum = isDraftCase
      ? {
          id: "draft-1",
          createdAt: input.draftCreatedAt!,
          createdBy: input.draftAuthor!,
          photos: [],
          note: input.note,
        }
      : {
          id: "witnessed-1",
          createdAt: "2026-08-15T14:30:00.000Z",
          createdBy: input.subject,
          photos: [],
          note: "Existing observation",
          witness: "inspection@example.test",
          delta: 0,
        }
    const node = (key: string, location: [number, number, number] | "n/a", nominal: string) => ({
      node: key,
      nominal_id: nominal,
      meta_data: { severity: "medium", views: [input.view], location },
    })
    api.fn("open")({
      workflowId,
      acquisition: {
        configuration: pinned,
        workflow: {
          workflow_id: workflowId,
          configuration_id: configurationId,
          nodes: [
            node(input.project, "n/a", input.project),
            node(input.unit, "n/a", input.unit),
            node(input.asset, "n/a", input.asset),
            node(input.item, [0.3, 0.5, 0], "catalogued-seal"),
          ],
          entity_tree: [
            { parent: input.project, child: input.unit },
            { parent: input.unit, child: input.asset },
            { parent: input.asset, child: input.item },
          ],
          datums: saveNow ? boundaries : [...boundaries, itemDatum],
          holdings: [
            { node: input.project, datum: "boundary-prev" },
            { node: input.project, datum: "boundary-curr" },
            ...(saveNow ? [] : [{ node: input.item, datum: itemDatum.id }]),
          ],
          members: [input.subject],
        },
      },
    })
    if (saveNow) {
      api.fn("save")({
        workflowId, roleIndex: 0, node: input.item,
        content: {
          createdAt: input.draftCreatedAt, createdBy: input.subject, photos: [], note: input.note,
        },
      })
    }
    return workflowId
  }

  function contributions(api: ReturnType<Operations>, workflowId: string) {
    const state = answer(storedState, api.fn("read")(workflowId), "Stored workflow")
    const itemDatumIds = new Set(
      state.localData.holdings
        .filter(holding => holding.node === input.item)
        .map(holding => holding.datum),
    )
    return state.localData.datums.filter(datum => itemDatumIds.has(datum.id))
  }

  function hasPostOpeningCommitted(api: ReturnType<Operations>, workflowId: string) {
    return contributions(api, workflowId).some(datum => datum.delta !== undefined &&
      after(datum.createdAt, input.opening) && (!saveNow || datum.note === input.note))
  }

  const firstRun = database(input.subject, load, api => {
    const workflowId = setup(api)
    const savedDraft = saveNow ? contributions(api, workflowId).find(
      datum => datum.delta === undefined && datum.witness === undefined,
    ) : undefined
    const rawPerform = answer(
      z.string(),
      api.fn("perform")(JSON.stringify({
        workflowId,
        roleIndex: 0,
        node: input.item,
        control: input.control,
        createdAt: input.actionCreatedAt,
      })),
      "Perform action response",
    )
    const { applied } = answer(performResponse, JSON.parse(rawPerform), "Perform action")
    const promotedAfterAction = hasPostOpeningCommitted(api, workflowId)
    if (!isDraftCase) {
      const rawSignOff = answer(
        z.string(),
        api.fn("signOff")(JSON.stringify({ workflowId, roleIndex: 0 })),
        "Sign-off response",
      )
      const { status } = answer(signOffResponse, JSON.parse(rawSignOff), "Sign-off status")
      return {
        savedDraft,
        actionApplied: applied,
        promotedAfterAction,
        signOffStatus: status,
        promotedAfterSignOff: hasPostOpeningCommitted(api, workflowId),
      }
    }
    return {
      savedDraft,
      actionApplied: applied,
      promotedAfterAction,
      signOffStatus: null,
      promotedAfterSignOff: null,
    }
  })

  if (firstRun.signOffStatus !== null && firstRun.promotedAfterSignOff !== null) {
    return {
      savedDraft: firstRun.savedDraft,
      actionApplied: firstRun.actionApplied,
      promotedAfterAction: firstRun.promotedAfterAction,
      signOffStatus: firstRun.signOffStatus,
      promotedAfterSignOff: firstRun.promotedAfterSignOff,
    }
  }

  // Test sign-off auto-promotion independently on a clean copy with the un-actioned draft.
  return database(input.subject, load, api => {
    const workflowId = setup(api)
    const rawSignOff = answer(
      z.string(),
      api.fn("signOff")(JSON.stringify({ workflowId, roleIndex: 0 })),
      "Sign-off response",
    )
    const { status } = answer(signOffResponse, JSON.parse(rawSignOff), "Sign-off status")
    return {
      savedDraft: firstRun.savedDraft,
      actionApplied: firstRun.actionApplied,
      promotedAfterAction: firstRun.promotedAfterAction,
      signOffStatus: status,
      promotedAfterSignOff: hasPostOpeningCommitted(api, workflowId),
    }
  })
})

const handleCapabilityReview = defineAdapter(capabilityReview, (input, load) =>
  database(input.subject, load, api => {
    const seals = input.dueItems.length > 0
      ? input.dueItems.map(item => ({ key: item.key, label: item.label }))
      : [{ key: "seal-default", label: "Gasket" }]
    const graph = buildConfiguration({
      project: input.project,
      unit: input.unit,
      asset: input.asset,
      view: input.view,
      roles: input.roles,
      capabilities: input.capabilities,
      seals,
    })
    const configurationId = answer(z.string(), api.fn("pin")(graph), "Configuration identity")
    const pinned = { ...graph, configuration_id: configurationId }
    const hierarchy = [input.project, input.unit, input.asset]
    const workflowId = answer(
      z.string(),
      api.fn("identify")({ hierarchy, selectedViews: [input.view] }),
      "Workflow address",
    )
    const openingMs = Date.parse(input.opening)
    const boundaries = Array.from({ length: input.roleIndex + 1 }, (_, stage) => ({
      id: "boundary-" + stage,
      createdAt: stage === input.roleIndex
        ? input.opening
        : new Date(openingMs - (input.roleIndex - stage) * 3_600_000).toISOString(),
      createdBy: input.subject,
      photos: [],
      note: null,
      witness: "opening@example.test",
      delta: stage === 0 ? 0 : 1,
    }))
    const itemDatums: Array<{
      node: string
      datum: {
        id: string
        createdAt: string
        createdBy: string
        photos: never[]
        note: string
        witness: string
        delta: number
      }
    }> = []
    for (const [index, item] of input.dueItems.entries()) {
      const steps = input.roleIndex === 0 ? 1 : input.roleIndex
      for (let step = 0; step < steps; step++) {
        itemDatums.push({
          node: item.id,
          datum: {
            id: "due-" + index + "-" + step,
            createdAt: new Date(openingMs - (steps - step + 1) * 600_000 - index * 1000).toISOString(),
            createdBy: input.subject,
            photos: [],
            note: "Due finding " + item.id,
            witness: "inspection@example.test",
            delta: input.roleIndex === 0 ? 0 : 1,
          },
        })
      }
    }
    const node = (key: string, location: [number, number, number] | "n/a", nominal: string) => ({
      node: key,
      nominal_id: nominal,
      meta_data: { severity: "medium", views: [input.view], location },
    })
    api.fn("open")({
      workflowId,
      acquisition: {
        configuration: pinned,
        workflow: {
          workflow_id: workflowId,
          configuration_id: configurationId,
          nodes: [
            node(input.project, "n/a", input.project),
            node(input.unit, "n/a", input.unit),
            node(input.asset, "n/a", input.asset),
            ...input.dueItems.map((item, idx) =>
              node(item.id, [0.2 + idx * 0.25, 0.5, 0], item.key),
            ),
          ],
          entity_tree: [
            { parent: input.project, child: input.unit },
            { parent: input.unit, child: input.asset },
            ...input.dueItems.map(item => ({ parent: input.asset, child: item.id })),
          ],
          datums: [
            ...boundaries,
            ...itemDatums.map(entry => entry.datum),
          ],
          holdings: [
            ...boundaries.map(boundary => ({ node: input.project, datum: boundary.id })),
            ...itemDatums.map(entry => ({ node: entry.node, datum: entry.datum.id })),
          ],
          members: [input.subject],
        },
      },
    })

    const format = load.filterFormat()
    function readSurface(choices: Record<string, string[]>) {
      const selectedFilterIds = selectedFilters(format, choices)
      const raw = answer(
        z.string(),
        api.fn("surface")(JSON.stringify({
          workflowId,
          selectedNavigatorId: input.asset,
          roleIndex: input.roleIndex,
          closedHistory: false,
          selectedFilterIds,
          grid: { columns: 4, rows: 2 },
        })),
        "Work Surface response",
      )
      return answer(surfaceResponse, JSON.parse(raw), "Work Surface")
    }

    function attemptSignOff(reviewToken: string | undefined) {
      const raw = answer(
        z.string(),
        api.fn("signOff")(JSON.stringify({
          workflowId,
          roleIndex: input.roleIndex,
          ...(reviewToken === undefined ? {} : { reviewToken }),
        })),
        "Sign-off response",
      )
      return answer(signOffResponse, JSON.parse(raw), "Sign-off status").status
    }

    const choices: Record<string, string[]> = {}
    if (input.filterLabel !== null) {
      const offered = readSurface({}).projection.filters
      const facet = facetFor(offered, format, 1, "Seal")
      const option = facet?.options.find(item => item.label === input.filterLabel)
      if (!facet || !option) throw new Failure("Cannot select the requested finding filter")
      choices[facet.id] = [option.id]
    }
    const initial = readSurface(choices)
    const filteredItemIds = initial.projection.workItems.map(item => item.id)
    const initialRequiresIndividual = initial.signOff.requiresIndividualReview
    const initialReady = initial.signOff.visible && !initial.signOff.readOnly

    const firstDue = input.dueItems[0]
    if (firstDue !== undefined) {
      api.fn("perform")(JSON.stringify({
        workflowId,
        roleIndex: input.roleIndex,
        node: firstDue.id,
        control: input.verdictControl,
        createdAt: input.reviewAt,
      }))
    }
    const afterFirst = readSurface(choices)
    const afterFirstReady = afterFirst.signOff.visible && !afterFirst.signOff.readOnly
    const afterFirstSignOff = input.dueItems.length > 1
      ? attemptSignOff(afterFirst.signOff.reviewToken)
      : undefined

    for (const remaining of input.dueItems.slice(1)) {
      api.fn("perform")(JSON.stringify({
        workflowId,
        roleIndex: input.roleIndex,
        node: remaining.id,
        control: input.verdictControl,
        createdAt: input.reviewAt,
      }))
    }
    const afterAll = readSurface(choices)
    const afterAllReady = afterAll.signOff.visible && !afterAll.signOff.readOnly

    const draftTarget = firstDue?.id ?? input.asset
    api.fn("save")({
      workflowId,
      roleIndex: input.roleIndex,
      node: draftTarget,
      content: {
        note: "Unpublished private draft",
        photos: [],
        createdAt: input.draftAt,
        createdBy: input.subject,
      },
    })
    const withDraft = readSurface(choices)
    const withPrivateDraftReady = withDraft.signOff.visible && !withDraft.signOff.readOnly
    const withPrivateDraftSignOff = withDraft.signOff.requiresIndividualReview
      ? attemptSignOff(withDraft.signOff.reviewToken)
      : undefined

    api.fn("deleteItem")({
      workflowId,
      roleIndex: input.roleIndex,
      node: draftTarget,
    })
    const afterClear = readSurface(choices)
    const afterClearingDraftReady = afterClear.signOff.visible && !afterClear.signOff.readOnly
    const finalSignOff = attemptSignOff(afterClear.signOff.reviewToken)

    return {
      filteredItemIds,
      initialRequiresIndividual,
      initialReady,
      afterFirstReady,
      afterFirstSignOff,
      afterAllReady,
      withPrivateDraftReady,
      withPrivateDraftSignOff,
      afterClearingDraftReady,
      finalSignOff,
    }
  }),
)

const handlers = new Map<string, Handler>([
  [visitBoundarySubmission.name, handleVisitBoundary],
  [capabilityReview.name, handleCapabilityReview],
])

export default async function observe(name: string, inputs: unknown[], operations: Operations) {
  const handler = handlers.get(name)
  if (!handler) throw new BuildError("Incompatible adapter for " + name)
  return handler(name, inputs, operations)
}
