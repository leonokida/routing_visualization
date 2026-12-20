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
      dijkstra: 'Shortest Path-Based',
      arborescence: 'Arborescence-Based',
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
    actions: 'Actions',
    lambdaLabel: 'Resilience weight (λ)',
    lambdaHint:
      'Higher λ favors capacity/resilience; lower λ favors the shortest path.',
    run: 'Run',
    step: 'Hop',
    reset: 'Reset',
    pause: 'Pause',
    play: 'Play',
    executionNote: 'Run animates the packet hop by hop; Hop advances one hop.',
  },
  result: {
    title: 'Result',
    routeSize: (hops: number): string => `Route size: ${hops} hops`,
    route: (path: string): string => `Route: ${path}`,
    noRoute: 'No route to destination',
    idle: 'Select a source and a destination to start',
  },
  canvas: {
    hint: 'Graph is drawn and animated on the canvas — build it from the panel',
    empty: 'The graph is empty. Add nodes and edges from the panel.',
    dragHint: 'Drag nodes to rearrange them',
  },
  quickStart: {
    title: 'Quick start',
    hint: 'Load a ready-made topology — nodes are laid out like a map — and start routing right away.',
    counts: (nodes: number, links: number): string => `${nodes} nodes, ${links} links`,
  },
  help: {
    // Material de ajuda do exemplo didático §9 (decisão 9.1): guia rápido,
    // sem walkthrough guiado.
    title: 'How to try',
    steps: [
      'Load a ready-made topology from Quick start — or build one by hand in Graph.',
      'Choose Source and Destination.',
      'Optionally mark edges as Failed in Failures.',
      'Pick an algorithm and press Run.',
    ],
    example:
      'Didactic example: build paths A–B–F and A–D–F with a cross link B–D, fail A–B, then run Arborescence-Based — it switches to the disjoint backup A–D–F.',
  },
} as const

export type I18n = typeof en