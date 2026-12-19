import type { ElementDefinition } from 'cytoscape'
import Graphology from 'graphology'
import { EDGE_ATTR, type NodeData, type EdgeData, type GraphData } from './types'
import { graphToData } from './build'

/**
 * Sincronização Graphology ↔ Cytoscape (§2.4, §6.2, §10 técnico).
 *
 * O Cytoscape **desenha** o mesmo grafo que o Graphology guarda, com IDs e
 * posições sincronizados. Cada enlace (não-direcional) vira **um** elemento de
 * aresta no Cytoscape, mesmo o Graphology tendo 2 arestas direcionais internas.
 *
 * Nota: Graphology 0.26 usa `forEachEdge((id, attrs, source, target))` (source/
 * target são params do callback, não dos atributos) e `mergeNodeAttributes`.
 */

/**
 * Converte o Graphology em elementos Cytoscape para renderizar.
 * - Nós: `id`, `label` no data; posição no campo `position` do elemento.
 * - Arestas: `id` (id do enlace), `source`, `target`, `failed` (p/ estilização).
 *
 * Notas: o Cytoscape exige `source`/`target` no data de arestas (não `from`/`to`)
 * e lê a posição do nó do campo de nível superior `position` (não `data.x`/`data.y`).
 */
export function graphToCytoscapeElements(graph: Graphology): ElementDefinition[] {
  const elements: ElementDefinition[] = []

  graph.forEachNode((id, attrs) => {
    elements.push({
      group: 'nodes',
      data: {
        id,
        label: (attrs.label as string) ?? id,
      },
      position: {
        x: (attrs.x as number) ?? 0,
        y: (attrs.y as number) ?? 0,
      },
    })
  })

  // Uma aresta por enlace (dedup pelo id canônico do enlace).
  // forEachEdge passa (id, attrs, source, target): source/target vêm dos params.
  const emitted = new Set<string>()
  graph.forEachEdge((_edge, attrs, source, target) => {
    const enlace = attrs[EDGE_ATTR.enlace] as string
    if (emitted.has(enlace)) return
    emitted.add(enlace)

    elements.push({
      group: 'edges',
      data: {
        id: enlace,
        source: source as string,
        target: target as string,
        failed: attrs[EDGE_ATTR.failed] as boolean,
      },
    })
  })

  return elements
}

/**
 * Aplica no Graphology as posições/etiquetas vindas do Cytoscape (usuário
 * arrastou nós). Mantém o Graphology como fonte de verdade dos dados.
 */
export function applyNodeChanges(
  graph: Graphology,
  nodes: Array<{ id: string; x: number; y: number; label?: string }>,
): void {
  const byId = new Map(nodes.map((n) => [n.id, n] as const))
  graph.forEachNode((id) => {
    const next = byId.get(id)
    if (!next) return
    graph.mergeNodeAttributes(id, {
      x: next.x,
      y: next.y,
      ...(next.label != null ? { label: next.label } : {}),
    })
  })
}

/** Converte elementos Cytoscape de volta para `GraphData` (construção inversa). */
export function cytoscapeToGraph(elements: ElementDefinition[]): GraphData {
  const nodes: NodeData[] = []
  const edges: EdgeData[] = []

  for (const el of elements) {
    if (el.group === 'nodes') {
      const { id, label } = el.data
      const pos = el.position
      nodes.push({
        id: id as string,
        ...(label != null ? { label: label as string } : {}),
        ...(pos != null && typeof pos.x === 'number' && typeof pos.y === 'number'
          ? { position: { x: pos.x, y: pos.y } }
          : {}),
      })
    } else if (el.group === 'edges') {
      edges.push({
        from: el.data.source as string,
        to: el.data.target as string,
        failed: (el.data as { failed?: boolean }).failed ?? false,
      })
    }
  }

  return { nodes, edges }
}

/** Lê o estado de falha de um enlace pelo seu id canônico (p/ sincronização). */
export function isEnlaceFailed(graph: Graphology, enlaceId: string): boolean {
  let failed = false
  graph.forEachEdge((_edge, attrs) => {
    if ((attrs[EDGE_ATTR.enlace] as string) === enlaceId) {
      failed = attrs[EDGE_ATTR.failed] as boolean
    }
  })
  return failed
}

/** Utilitário: reconstrói um `GraphData` a partir do Graphology atual. */
export function snapshotGraphData(graph: Graphology): GraphData {
  return graphToData(graph)
}
