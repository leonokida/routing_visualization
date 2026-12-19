/**
 * Dicionário de tradução da interface (inglês) — §8 da especificação.
 *
 * Centraliza todas as strings visíveis do produto sob chaves
 * `section.component.element` em snake_case. O produto começa
 * inglês-only; para adicionar idiomas, basta um novo arquivo de
 * dicionário consumido da mesma forma.
 *
 * Versão v2: os antigos "modos por gesto" (Draw/Select/Set Source-Dest/Fail)
 * foram removidos (§5.5) — a entrada é feita por inputs no painel.
 */

export const en = {
  app: {
    title: 'Routing Visualization',
  },
  toolbar: {
    algorithmLabel: 'Algorithm',
    algorithms: {
      dijkstra: 'Dijkstra',
      arborescence: 'Arborescence',
      maxflowRouting: 'MaxFlowRouting',
    },
  },
  graph: {
    title: 'Graph',
    nodesHeading: 'Nodes',
    edgesHeading: 'Edges',
    addNode: {
      idPlaceholder: 'Id',
      labelPlaceholder: 'Label (optional)',
      button: 'Add node',
      errorEmptyId: 'Enter a node id.',
      errorDuplicateId: 'That node id already exists.',
    },
    addEdge: {
      fromLabel: 'From',
      toLabel: 'To',
      button: 'Add edge',
      hintNeedTwoNodes: 'Add at least two nodes to create an edge.',
      errorSelfLoop: 'An edge cannot connect a node to itself.',
      errorDuplicate: 'That edge already exists.',
    },
    remove: 'Remove',
    emptyNodes: 'No nodes yet — add one above.',
    emptyEdges: 'No edges yet.',
  },
  routing: {
    sourceLabel: 'Source',
    destinationLabel: 'Destination',
    placeholder: '— select —',
  },
  failures: {
    title: 'Failures',
    edgeCheckbox: 'Failed',
    none: 'No edges failed',
    n: (n: number): string => `${n} edge(s) failed`,
    empty: 'No edges to fail.',
  },
  controlPanel: {
    parameters: 'Parameters',
    lambdaLabel: 'Resilience weight (λ)',
    lambdaHint:
      'Higher λ favors capacity/resilience; lower λ favors the shortest path.',
    run: 'Run',
    step: 'Step',
    reset: 'Reset',
    pause: 'Pause',
    play: 'Play',
    executionNote: 'Run animates the packet hop by hop; Step advances one hop.',
  },
  result: {
    routeSize: (hops: number): string => `Route size: ${hops} hops`,
    noRoute: 'No route to destination',
    idle: 'Select a source and a destination to start',
  },
  canvas: {
    hint: 'Graph is drawn and animated on the canvas — build it from the panel',
    empty: 'The graph is empty. Add nodes and edges from the panel.',
  },
} as const

export type I18n = typeof en