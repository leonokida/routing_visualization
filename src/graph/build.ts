import Graphology from 'graphology'
import {
  INTERNAL_CAPACITY,
  INTERNAL_WEIGHT,
  EDGE_ATTR,
  canonicalEnlaceId,
  type GraphData,
  type NodeData,
  type EdgeData,
} from './types'

/**
 * Constrói o Graphology a partir dos dados do usuário (§2.4, §6.2).
 *
 * Regras aplicadas (conforme §2.1 e o checklist da Fase 1):
 * - **1 enlace → 2 arestas direcionais** (grafo direcional interno).
 * - **Sem self-loops** (ignora arestas `from === to`).
 * - **Sem arestas paralelas** (dedup de enlaces já vistos).
 * - `weight`/`capacity` = 1 como constantes internas; `failed` preservado.
 *
 * Nota: Graphology 0.26 usa `addEdge(source, target, attributes)` (atributos
 * como 3º argumento) e `forEachEdge((id, attrs, source, target))`.
 */
export function buildGraph(data: GraphData): Graphology {
  const graph = new Graphology({ type: 'directed' })

  // Nós (dedup por id, mantendo a primeira ocorrência).
  const seenNodes = new Set<string>()
  for (const node of data.nodes) {
    if (seenNodes.has(node.id)) continue
    seenNodes.add(node.id)
    graph.addNode(node.id, {
      label: node.label ?? node.id,
      ...(node.position ?? {}),
    })
  }

  // Enlaces: 1 enlace → 2 arestas direcionais. Dedup + remoção de self-loop.
  const seenEnlaces = new Set<string>()
  for (const edge of data.edges) {
    if (edge.from === edge.to) continue // self-loop: ignorado (§2.1)
    const enlace = canonicalEnlaceId(edge.from, edge.to)
    if (seenEnlaces.has(enlace)) continue // paralela: ignorado (§2.1)
    seenEnlaces.add(enlace)

    addArc(graph, edge.from, edge.to, edge.failed, enlace)
    addArc(graph, edge.to, edge.from, edge.failed, enlace)
  }

  return graph
}

/** Adiciona uma aresta direcional com os atributos internos do modelo. */
function addArc(
  graph: Graphology,
  from: string,
  to: string,
  failed: boolean,
  enlace: string,
): void {
  graph.addEdge(from, to, {
    [EDGE_ATTR.failed]: failed,
    [EDGE_ATTR.weight]: INTERNAL_WEIGHT,
    [EDGE_ATTR.capacity]: INTERNAL_CAPACITY,
    [EDGE_ATTR.enlace]: enlace,
  })
}

/** Lê o estado de falha de um enlace (ambos os sentidos compartilham o valor). */
export function isEdgeFailed(graph: Graphology, from: string, to: string): boolean {
  return graph.hasEdge(from, to)
    ? graph.getEdgeAttribute(from, to, EDGE_ATTR.failed)
    : false
}

/** Converte um `GraphData` de volta para o modelo do usuário (enlaces não-direcionais). */
export function graphToData(graph: Graphology): GraphData {
  const nodes: NodeData[] = []
  graph.forEachNode((id, attrs) => {
    nodes.push({
      id,
      label: attrs.label as string | undefined,
      position:
        typeof attrs.x === 'number' && typeof attrs.y === 'number'
          ? { x: attrs.x, y: attrs.y }
          : undefined,
    })
  })

  const edges: EdgeData[] = []
  const seenEnlaces = new Set<string>()
  // forEachEdge passa (id, attrs, source, target): source/target vêm dos params.
  graph.forEachEdge((_edge, attrs, source, target) => {
    const enlace = attrs[EDGE_ATTR.enlace] as string
    if (seenEnlaces.has(enlace)) return
    seenEnlaces.add(enlace)
    edges.push({
      from: source as string,
      to: target as string,
      failed: attrs[EDGE_ATTR.failed] as boolean,
    })
  })

  return { nodes, edges }
}
