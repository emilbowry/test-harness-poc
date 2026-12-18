import { z } from "zod"
import { defineAdapter } from "../../adapter.mts"
import {
  cabDispatchRestriction,
  catalogueNominalMatch,
  publicationTargetInvalidation,
} from "../../contracts/localdataRegressions.mts"
import { answer, BuildError, Failure } from "../../interfaces.mts"
import type { Operations } from "../../production.mts"
import { database } from "./database.mts"
import { facetFor, selectedFilters } from "./postFilter.mts"

type Handler = (name: string, inputs: unknown[], operations: Operations) => Promise<unknown[]>

const wizardResponse = z.object({
  presentation: z.object({
    options: z.array(z.object({ id: z.string(), label: z.string() })),
  }),
  selections: z.array(z.object({
    stage: z.string(),
    optionId: z.string(),
    automatic: z.boolean(),
  })),
  target: z.object({
    workflowId: z.string(),
    forkRequest: z.string(),
    selectedNavigatorId: z.string(),
    localAcquisition: z.string().optional(),
    shell: z.object({
      capturedViewLabels: z.array(z.string()),
      selectedHierarchyPath: z.array(z.object({ id: z.string(), label: z.string() })),
    }),
  }).optional(),
})

const vehicleTargetResponse = z.object({
  selection: z.object({
    workflowId: z.string(),
    selectedNavigatorId: z.string(),
    readOnly: z.boolean(),
    joinTarget: z.object({
      workflowId: z.string(),
      forkRequest: z.string(),
      selectedNavigatorId: z.string(),
      localAcquisition: z.string().optional(),
      shell: z.object({
        capturedViewLabels: z.array(z.string()),
        selectedHierarchyPath: z.array(z.object({ id: z.string(), label: z.string() })),
      }),
    }).optional(),
  }).optional(),
})

const editorResponse = z.object({
  presentation: z.object({
    fieldPlan: z.object({
      catalogue: z.array(z.object({
        current: z.object({ node: z.string() }).optional(),
      })),
    }),
  }),
})

const surfaceResponse = z.object({
  projection: z.object({
    filters: z.array(z.object({
      id: z.string(),
      options: z.array(z.object({ id: z.string(), label: z.string() })),
    })),
  }),
})

const matchedEntity = z.object({ id: z.string() }).optional()

interface ConfigEntity {
  id: string
  category: "type" | "term"
  kind: string
  typeId?: string
  nominal_id?: string
  children: Array<{ childKind: string; ordered: boolean; members: Array<{ id: string }> }>
}

function buildDeliveryGraph(args: {
  project: string
  unit: string
  dispatchKind: string
  siblings: readonly string[]
  viewDimension: string
  viewValues: readonly string[]
  publicationId: string
}) {
  const policy = {
    roles: ["Inspection", "Repair"],
    capabilities: {
      Inspection: { commit: true, propagate: true },
      Repair: { commit: true, propagate: false },
    },
    dispatchKind: args.dispatchKind,
    workerAccountCaps: { Inspection: 2, Repair: 2 },
    photosPerWorkerPerEntity: 4,
  }
  const entities: ConfigEntity[] = [
    { id: "type-0-Project", category: "type", kind: "Project", children: [] },
    {
      id: args.project,
      category: "term",
      kind: "Project",
      typeId: "type-0-Project",
      nominal_id: args.project,
      children: [{ childKind: "Unit", ordered: false, members: [{ id: args.unit }] }],
    },
    { id: "type-1-Unit", category: "type", kind: "Unit", children: [] },
    {
      id: args.unit,
      category: "term",
      kind: "Unit",
      typeId: "type-1-Unit",
      nominal_id: args.unit,
      children: [{
        childKind: args.dispatchKind,
        ordered: true,
        members: args.siblings.map(id => ({ id })),
      }],
    },
    { id: "type-2-dispatch", category: "type", kind: args.dispatchKind, children: [] },
    ...args.siblings.map((id): ConfigEntity => ({
      id,
      category: "term",
      kind: args.dispatchKind,
      typeId: "type-2-dispatch",
      nominal_id: id,
      children: [],
    })),
  ]
  const semanticNames: Record<string, string> = Object.fromEntries(
    [args.project, args.unit, ...args.siblings].map(id => [id, id]),
  )
  const runtimeGraph = {
    ...policy,
    views: [{ id: args.viewDimension, values: args.viewValues.map(id => ({ id })) }],
    kinds: ["Project", "Unit", args.dispatchKind],
    entities,
    semanticNames,
    constituentIndices: [],
    entryViewDomains: [{}],
  }
  const delivery = {
    publicationId: args.publicationId,
    projectPolicy: policy,
    configuration: {
      entryId: args.project,
      views: runtimeGraph.views,
      kinds: runtimeGraph.kinds,
      entities,
      semanticNames,
      workConfigurations: { default: policy },
      constituentIndices: [],
      entryViewDomains: [{}],
    },
  }
  return { runtimeGraph, delivery }
}

function deliverConfiguration(api: ReturnType<Operations>, delivery: unknown) {
  const encoded = api.fn("encodeDelivery")(delivery)
  api.fn("deliver")(JSON.stringify({ body: JSON.stringify(encoded) }))
}

function runWizard(api: ReturnType<Operations>, request: Record<string, unknown>) {
  const raw = answer(z.string(), api.fn("wizard")(JSON.stringify(request)), "Wizard projection")
  return answer(wizardResponse, JSON.parse(raw), "Wizard state")
}

function join(api: ReturnType<Operations>, target: unknown): boolean {
  try {
    api.fn("join")(JSON.stringify({ target, roleIndex: 0 }))
    return true
  } catch (error) {
    // This version of joinVehicle has a single untyped domain refusal.
    if (error instanceof Error && error.message === "This vehicle is no longer available for your phase.") return false
    throw error
  }
}

const handleCabDispatch = defineAdapter(cabDispatchRestriction, (input, load) => {
  const viewValues = [input.cabArea, input.nonCabArea]

  function stepCabAndSelectLast(api: ReturnType<Operations>, siblings: readonly string[]) {
    const { delivery } = buildDeliveryGraph({
      project: input.project,
      unit: input.unit,
      dispatchKind: input.dispatchKind,
      siblings,
      viewDimension: "Area",
      viewValues,
      publicationId: input.publicationId,
    })
    deliverConfiguration(api, delivery)
    const start = runWizard(api, {
      roleIndex: 0,
      isOnline: true,
      presentsCompletedWorkflows: false,
      usesDispatchCompletionScope: false,
      selections: [],
      beginsWizard: true,
    })
    const cabStep = runWizard(api, {
      roleIndex: 0,
      isOnline: true,
      presentsCompletedWorkflows: false,
      usesDispatchCompletionScope: false,
      selections: start.selections,
      selectedOptionId: JSON.stringify(["Area", input.cabArea]),
    })
    const lastSibling = siblings.at(-1)
    if (lastSibling === undefined) throw new Failure("Expected at least one dispatch sibling")
    const lastOption = cabStep.presentation.options.find(option => option.label === lastSibling)
    if (!lastOption) throw new Failure("Expected last dispatch sibling to be offered in cab wizard")
    const terminal = runWizard(api, {
      roleIndex: 0,
      isOnline: true,
      presentsCompletedWorkflows: false,
      usesDispatchCompletionScope: false,
      selections: cabStep.selections,
      selectedOptionId: lastOption.id,
    })
    if (!terminal.target) throw new Failure("Expected wizard target for selected cab sibling")
    const nonCabStart = runWizard(api, {
      roleIndex: 0,
      isOnline: true,
      presentsCompletedWorkflows: false,
      usesDispatchCompletionScope: false,
      selections: [],
      beginsWizard: true,
    })
    const nonCabStep = runWizard(api, {
      roleIndex: 0,
      isOnline: true,
      presentsCompletedWorkflows: false,
      usesDispatchCompletionScope: false,
      selections: nonCabStart.selections,
      selectedOptionId: JSON.stringify(["Area", input.nonCabArea]),
    })
    return {
      cabOptions: cabStep.presentation.options.map(option => option.label),
      nonCabOptions: nonCabStep.presentation.options.map(option => option.label),
      target: terminal.target,
    }
  }

  const unchanged = database(input.subject, load, api => {
    const { cabOptions, nonCabOptions, target } = stepCabAndSelectLast(api, input.siblings)
    const accepted = join(api, target)
    const exists = answer(z.boolean(), api.fn("exists")(target.workflowId), "Workflow presence")
    return {
      cabOptions,
      nonCabOptions,
      unchangedJoinAccepted: accepted,
      unchangedWorkflowExists: exists,
    }
  })

  const reordered = database(input.subject, load, api => {
    const { target } = stepCabAndSelectLast(api, input.siblings)
    const updated = buildDeliveryGraph({
      project: input.project,
      unit: input.unit,
      dispatchKind: input.dispatchKind,
      siblings: [...input.siblings, input.appendedSibling],
      viewDimension: "Area",
      viewValues,
      publicationId: input.publicationId,
    })
    deliverConfiguration(api, updated.delivery)
    const accepted = join(api, target)
    const exists = answer(z.boolean(), api.fn("exists")(target.workflowId), "Workflow presence")
    return {
      reorderedJoinAccepted: accepted,
      reorderedWorkflowExists: exists,
    }
  })

  return { ...unchanged, ...reordered }
})

const handlePublicationInvalidation = defineAdapter(publicationTargetInvalidation, (input, load) =>
  database(input.subject, load, api => {
    const initial = buildDeliveryGraph({
      project: input.project,
      unit: input.unit,
      dispatchKind: input.dispatchKind,
      siblings: input.siblings,
      viewDimension: input.viewDimension,
      viewValues: [input.viewValue],
      publicationId: input.initialPublicationId,
    })
    deliverConfiguration(api, initial.delivery)

    const configurationId = answer(z.string(), api.fn("pin")(initial.runtimeGraph), "Configuration identity")
    const pinned = { ...initial.runtimeGraph, configuration_id: configurationId }
    const currentHierarchy = [input.project, input.unit, input.current]
    const currentWorkflowId = answer(
      z.string(),
      api.fn("identify")({ hierarchy: currentHierarchy, selectedViews: [input.viewValue] }),
      "Current workflow address",
    )
    const node = (key: string) => ({
      node: key,
      nominal_id: key,
      meta_data: { severity: "medium", views: [input.viewValue], location: "n/a" as const },
    })
    api.fn("open")({
      workflowId: currentWorkflowId,
      acquisition: {
        configuration: pinned,
        workflow: {
          workflow_id: currentWorkflowId,
          configuration_id: configurationId,
          nodes: currentHierarchy.map(node),
          entity_tree: [
            { parent: input.project, child: input.unit },
            { parent: input.unit, child: input.current },
          ],
          datums: [{
            id: "boundary-" + input.current,
            createdAt: input.opening,
            createdBy: input.subject,
            photos: [],
            note: null,
            witness: "opening@example.test",
            delta: 0,
          }],
          holdings: [{ node: input.project, datum: "boundary-" + input.current }],
          members: [input.subject],
        },
      },
    })

    const rawTarget = answer(
      z.string(),
      api.fn("target")(JSON.stringify({
        workflowId: currentWorkflowId,
        vehicleId: input.targetSibling,
        roleIndex: 0,
        isOnline: false,
      })),
      "Vehicle target response",
    )
    const parsedTarget = answer(vehicleTargetResponse, JSON.parse(rawTarget), "Vehicle target")
    const joinTarget = parsedTarget.selection?.joinTarget
    if (!joinTarget) {
      return { hadJoinTarget: false, joinAccepted: false, workflowOpened: false }
    }

    if (input.change === "publicationIdChanged") {
      const next = buildDeliveryGraph({
        project: input.project,
        unit: input.unit,
        dispatchKind: input.dispatchKind,
        siblings: input.siblings,
        viewDimension: input.viewDimension,
        viewValues: [input.viewValue],
        publicationId: input.nextPublicationId,
      })
      deliverConfiguration(api, next.delivery)
    } else if (input.change === "siblingRemoved") {
      const next = buildDeliveryGraph({
        project: input.project,
        unit: input.unit,
        dispatchKind: input.dispatchKind,
        siblings: input.siblings.filter(sibling => sibling !== input.targetSibling),
        viewDimension: input.viewDimension,
        viewValues: [input.viewValue],
        publicationId: input.initialPublicationId,
      })
      deliverConfiguration(api, next.delivery)
    } else if (input.change === "workflowAdvancedPhase") {
      const targetHierarchy = [input.project, input.unit, input.targetSibling]
      const openingMs = Date.parse(input.opening)
      api.fn("observe")({
        response: {
          configurations: [],
          workflows: [],
          partial: [{
            nodes: targetHierarchy.map(node),
            relations: [
              { parent: input.project, child: input.unit },
              { parent: input.unit, child: input.targetSibling },
            ],
            datums: [
              {
                id: "target-b0",
                createdAt: new Date(openingMs - 3_600_000).toISOString(),
                createdBy: input.subject,
                photos: [],
                note: null,
                witness: "opening@example.test",
                delta: 0,
              },
              {
                id: "target-b1",
                createdAt: input.opening,
                createdBy: input.subject,
                photos: [],
                note: null,
                witness: "opening@example.test",
                delta: 1,
              },
            ],
            holdings: [
              { node: input.project, datum: "target-b0" },
              { node: input.project, datum: "target-b1" },
            ],
            members: [],
            cut: input.targetSibling,
            configuration_id: configurationId,
            partial_configuration: initial.runtimeGraph,
          }],
        },
      })
    }

    const joinAccepted = join(api, joinTarget)
    const workflowOpened = answer(z.boolean(), api.fn("exists")(joinTarget.workflowId), "Target workflow presence")
    return { hadJoinTarget: true, joinAccepted, workflowOpened }
  }),
)

const handleCatalogueNominal = defineAdapter(catalogueNominalMatch, (input, load) =>
  database(input.subject, load, api => {
    const semanticNames: Record<string, string> = {
      [input.project]: input.project,
      [input.unit]: input.unit,
      [input.asset]: input.asset,
    }
    const kinds = new Set<string>(["Project", "Unit", "Vehicle"])
    const siblingEntities: ConfigEntity[] = []
    const siblingTypes = new Map<string, ConfigEntity>()
    for (const sibling of input.siblings) {
      kinds.add(sibling.kind)
      const typeId = "type-3-" + sibling.kind
      if (!siblingTypes.has(typeId)) {
        siblingTypes.set(typeId, { id: typeId, category: "type", kind: sibling.kind, children: [] })
      }
      const entity: ConfigEntity = {
        id: sibling.id,
        category: "term",
        kind: sibling.kind,
        typeId,
        ...(sibling.nominalId === null ? {} : { nominal_id: sibling.nominalId }),
        children: [],
      }
      if (sibling.nominalId !== null) {
        semanticNames[sibling.nominalId] = sibling.label
      }
      siblingEntities.push(entity)
    }

    const childGroups = new Map<string, Array<{ id: string }>>()
    for (const sibling of input.siblings) {
      const members = childGroups.get(sibling.kind) ?? []
      members.push({ id: sibling.id })
      childGroups.set(sibling.kind, members)
    }
    const entities: ConfigEntity[] = [
      { id: "type-0-Project", category: "type", kind: "Project", children: [] },
      {
        id: input.project,
        category: "term",
        kind: "Project",
        typeId: "type-0-Project",
        nominal_id: input.project,
        children: [{ childKind: "Unit", ordered: false, members: [{ id: input.unit }] }],
      },
      { id: "type-1-Unit", category: "type", kind: "Unit", children: [] },
      {
        id: input.unit,
        category: "term",
        kind: "Unit",
        typeId: "type-1-Unit",
        nominal_id: input.unit,
        children: [{ childKind: "Vehicle", ordered: true, members: [{ id: input.asset }] }],
      },
      { id: "type-2-Vehicle", category: "type", kind: "Vehicle", children: [] },
      {
        id: input.asset,
        category: "term",
        kind: "Vehicle",
        typeId: "type-2-Vehicle",
        nominal_id: input.asset,
        children: [...childGroups.entries()].map(([childKind, members]) => ({
          childKind,
          ordered: false,
          members,
        })),
      },
      ...siblingTypes.values(),
      ...siblingEntities,
    ]
    const graph = {
      kinds: [...kinds],
      dispatchKind: "Vehicle",
      entities,
      constituentIndices: [],
      entryViewDomains: [{}],
      views: [{ id: "Side", values: [{ id: input.view }] }],
      semanticNames,
      roles: ["Inspection", "Repair"],
      capabilities: {
        Inspection: { commit: true, propagate: true },
        Repair: { commit: true, propagate: false },
      },
      workerAccountCaps: { Inspection: 2, Repair: 2 },
      photosPerWorkerPerEntity: 4,
    }

    const parentEntity = {
      id: input.asset,
      nominal_id: input.asset,
      relations: input.siblings.map(sibling => ({
        id: sibling.id,
        ...(sibling.nominalId === null ? {} : { nominal_id: sibling.nominalId }),
        relations: [],
      })),
    }
    const actualNode = {
      node: input.actualNodeId,
      ...(input.actualNominalId === null ? {} : { nominal_id: input.actualNominalId }),
      meta_data: { severity: "medium", views: [input.view], location: [0.3, 0.5, 0] as const },
    }
    const direct = answer(
      matchedEntity,
      api.fn("configuredChild")(parentEntity, actualNode),
      "Configured child match",
    )

    const configurationId = answer(z.string(), api.fn("pin")(graph), "Configuration identity")
    const pinned = { ...graph, configuration_id: configurationId }
    const hierarchy = [input.project, input.unit, input.asset]
    const workflowId = answer(
      z.string(),
      api.fn("identify")({ hierarchy, selectedViews: [input.view] }),
      "Workflow address",
    )
    const isConfiguredNode = input.siblings.some(sibling => sibling.id === input.actualNodeId)
    const findingDatum = isConfiguredNode
      ? {
          id: "finding-datum",
          createdAt: input.createdAt,
          createdBy: input.subject,
          photos: [],
          note: "Catalogued observation",
          witness: "inspection@example.test",
          delta: 0,
        }
      : {
          id: "finding-datum",
          createdAt: input.createdAt,
          createdBy: input.subject,
          photos: [],
          note: "Generated observation",
        }
    api.fn("open")({
      workflowId,
      acquisition: {
        configuration: pinned,
        workflow: {
          workflow_id: workflowId,
          configuration_id: configurationId,
          nodes: [
            { node: input.project, nominal_id: input.project, meta_data: { severity: "medium", views: [input.view], location: "n/a" } },
            { node: input.unit, nominal_id: input.unit, meta_data: { severity: "medium", views: [input.view], location: "n/a" } },
            { node: input.asset, nominal_id: input.asset, meta_data: { severity: "medium", views: [input.view], location: "n/a" } },
            actualNode,
          ],
          entity_tree: [
            { parent: input.project, child: input.unit },
            { parent: input.unit, child: input.asset },
            { parent: input.asset, child: input.actualNodeId },
          ],
          datums: [
            {
              id: "boundary-open",
              createdAt: input.opening,
              createdBy: input.subject,
              photos: [],
              note: null,
              witness: "opening@example.test",
              delta: 0,
            },
            findingDatum,
          ],
          holdings: [
            { node: input.project, datum: "boundary-open" },
            { node: input.actualNodeId, datum: "finding-datum" },
          ],
          members: [input.subject],
        },
      },
    })

    let editorResolved = false
    let editorSelectedCatalogueId: string | null = null
    try {
      const rawEditor = answer(
        z.string(),
        api.fn("editor")(JSON.stringify({ workflowId, roleIndex: 0, node: input.actualNodeId })),
        "Editor presentation",
      )
      const parsedEditor = answer(editorResponse, JSON.parse(rawEditor), "Editor fields")
      editorResolved = true
      editorSelectedCatalogueId = parsedEditor.presentation.fieldPlan.catalogue[0]?.current?.node ?? null
    } catch (error) {
      const refusal = "Editor node is not uniquely configured below " + input.asset + ": " + input.actualNodeId
      if (!(error instanceof Error && error.message === refusal)) throw error
    }

    const rawSurface = answer(
      z.string(),
      api.fn("surface")(JSON.stringify({
        workflowId,
        selectedNavigatorId: input.asset,
        roleIndex: 0,
        closedHistory: false,
        selectedFilterIds: selectedFilters(load.filterFormat()),
        grid: { columns: 4, rows: 2 },
      })),
      "Work Surface response",
    )
    const parsedSurface = answer(surfaceResponse, JSON.parse(rawSurface), "Work Surface")
    const sealFilter = facetFor(parsedSurface.projection.filters, load.filterFormat(), 1, input.siblings[0]!.kind)
    const surfaceLineageValues = sealFilter ? sealFilter.options.map(option => option.label) : []

    return {
      directMatchId: direct?.id ?? null,
      editorResolved,
      editorSelectedCatalogueId,
      surfaceLineageValues,
    }
  }),
)

const handlers = new Map<string, Handler>([
  [cabDispatchRestriction.name, handleCabDispatch],
  [publicationTargetInvalidation.name, handlePublicationInvalidation],
  [catalogueNominalMatch.name, handleCatalogueNominal],
])

export default async function observe(name: string, inputs: unknown[], operations: Operations) {
  const handler = handlers.get(name)
  if (!handler) throw new BuildError("Incompatible adapter for " + name)
  return handler(name, inputs, operations)
}
