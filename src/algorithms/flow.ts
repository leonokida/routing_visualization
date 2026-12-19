/**
 * Bloco de construção de fluxo máximo — Fase 3.
 * Conforme decisão de projeto 7.1 (§7.2 da especificação): o Graphology não
 * implementa fluxo máximo; Edmonds–Karp (BFS para caminhos augmentantes) é o
 * bloco de construção usado pela Arborescence e pelo MaxFlowRouting.
 *
 * Capacidades **unitárias** (§2.2: `capacity = 1` interna). As falhas
 * (`failed`) **não** afetam o cálculo de fluxo: conectividade e fluxo máximo
 * consideram sempre a topologia original — a falha é tratada em runtime pelo
 * failover dos algoritmos.
 */

import type Graphology from 'graphology'
import { compareNodeIds } from './common'

/** Chave interna de aresta residual (ordena as duas direções). */
function arcKey(from: string, to: string): string {
  return `${from}\u0000${to}`
}

/** Resultado do fluxo máximo entre `source` e `sink`. */
export interface MaxFlowResult {
  /** Valor do fluxo máx. (= nº de caminhos disjuntos por aresta, caps unitárias). */
  flow: number
  /** Fluxo por aresta direcional (somente arestas com flow > 0). */
  flowPerEdge: Array<{ from: string; to: string; flow: number }>
  /**
   * Decomposição do fluxo em `flow` caminhos simples source→sink, **disjuntos
   * por aresta** (cada um carrega 1 unidade). Ordem determinística (menor id
   * primeiro na decomposição).
   */
  paths: string[][]
}

/**
 * Fluxo máximo source→sink por Edmonds–Karp, capacidades unitárias.
 *
 * - Falhas ignoradas: o fluxo usa a topologia original (failover em runtime).
 * - `exclude` (opcional): remove um nó do grafo (pontuação do MaxFlowRouting
 *   remove a source para evitar loops — §7.3 passo 1).
 * - Determinismo: BFS examina vizinhos em ordem de menor id.
 *
 * A decomposição final (`paths`) é feita no fluxo já calculado: enquanto há
 * aresta com fluxo saindo de `source`, caminha-se rumo a `sink` escolhendo o
 * vizinho de menor id entre os que carregam fluxo; o caminho encontrado é
 * disjunto por aresta dos anteriores (o fluxo é decrementado a cada um).
 */
export function maxFlowUnit(
  graph: Graphology,
  source: string,
  sink: string,
  exclude?: string,
): MaxFlowResult {
  if (source === sink) return { flow: 0, flowPerEdge: [], paths: [] }

  // Lista de arestas direcionais (topologia original — falhas ignoradas).
  interface Arc {
    from: string
    to: string
  }
  const arcs: Arc[] = []
  graph.forEachEdge((_edge, _attrs, from, to) => {
    // `exclude` remove o nó do grafo de pontuação (§7.1/§7.3 passo 1).
    if (exclude !== undefined && (from === exclude || to === exclude)) return
    arcs.push({ from: from as string, to: to as string })
  })
  arcs.sort(
    (a, b) =>
      compareNodeIds(a.from, b.from) ||
      compareNodeIds(a.to, b.to) ||
      compareNodeIds(a.from + a.to, b.from + b.to),
  )

  // Capacidade residual por par ordenado (ida e volta), caps unitárias.
  const residual = new Map<string, number>()
  const usable = (node: string): boolean =>
    exclude === undefined || node !== exclude
  if (!usable(source) || !usable(sink)) {
    return { flow: 0, flowPerEdge: [], paths: [] }
  }
  // Capacidade original por arco direcional (caps unitárias). Necesária para
  // extrair o fluxo: f(u→v) = residual[v→u] − cap(v→u), pois o arco reverso
  // carrega a própria capacidade do enlace (1 enlace → 2 arestas, §2.1).
  const capacity = new Map<string, number>()
  for (const arc of arcs) {
    const key = arcKey(arc.from, arc.to)
    capacity.set(key, 1)
    residual.set(key, (residual.get(key) ?? 0) + 1)
  }
  // Aresta reversa (residual 0 initially) para permitir cancelamento.
  for (const arc of arcs) {
    const rev = arcKey(arc.to, arc.from)
    if (!residual.has(rev)) residual.set(rev, 0)
  }

  // Adjacência residual determinística (vizinhos por id). Inclui as arestas
  // reversas (residual 0 no início): o BFS precisa vê-las para cancelar fluxo
  // (corretude do Edmonds–Karp); o teste `residual > 0` acontece na BFS.
  const resOut = new Map<string, Array<{ to: string; key: string }>>()
  for (const [key] of residual) {
    const sep = key.indexOf('\u0000')
    const from = key.slice(0, sep)
    const to = key.slice(sep + 1)
    const list = resOut.get(from)
    if (list) list.push({ to, key })
    else resOut.set(from, [{ to, key }])
  }
  for (const list of resOut.values()) {
    list.sort((a, b) => compareNodeIds(a.to, b.to))
  }

  const adj = (node: string): Array<{ to: string; key: string }> =>
    resOut.get(node) ?? []

  // Edmonds–Karp: BFS por caminhos augmentantes.
  let flow = 0
  for (;;) {
    // BFS determinístico de source até sink no grafo residual.
    const prev = new Map<string, { key: string; from: string }>()
    const visited = new Set<string>([source])
    const queue: string[] = [source]
    let found = false
    while (queue.length > 0 && !found) {
      const current = queue.shift() as string
      for (const { to, key } of adj(current)) {
        if (visited.has(to)) continue
        if ((residual.get(key) ?? 0) <= 0) continue
        visited.add(to)
        prev.set(to, { key, from: current })
        if (to === sink) {
          found = true
          break
        }
        queue.push(to)
      }
    }
    if (!found) break

    // Augmenta 1 unidade ao longo do caminho (caps unitárias).
    let node = sink
    while (node !== source) {
      const step = prev.get(node) as { key: string; from: string }
      residual.set(step.key, (residual.get(step.key) ?? 0) - 1)
      // Aresta reversa: incrementa residual para cancelamento futuro.
      const sep = step.key.indexOf('\u0000')
      const rev = arcKey(step.key.slice(sep + 1), step.key.slice(0, sep))
      residual.set(rev, (residual.get(rev) ?? 0) + 1)
      node = step.from
    }
    flow += 1
  }

  // Fluxo por aresta: f(u→v) = residual[v→u] − cap(v→u). O residual da reversa
  // acumula a capacidade própria do enlace reverso + o fluxo por u→v, então
  // subtrai a capacidade original para isolar o fluxo. Somente > 0.
  const flowPerEdge: Array<{ from: string; to: string; flow: number }> = []
  for (const arc of arcs) {
    const rev = arcKey(arc.to, arc.from)
    const flowValue = (residual.get(rev) ?? 0) - (capacity.get(rev) ?? 0)
    if (flowValue > 0) flowPerEdge.push({ from: arc.from, to: arc.to, flow: flowValue })
  }

  // Decomposição em caminhos simples disjuntos por aresta (determinística):
  // DFS menor-id-first no grafo do fluxo; cada caminho encontrado consome 1
  // unidade de cada aresta (disjunção garantida). Termina quando não resta
  // caminho source→sink — o nº de caminhos é exatamente o valor do fluxo.
  const remaining = new Map<string, number>()
  for (const edge of flowPerEdge) {
    remaining.set(arcKey(edge.from, edge.to), edge.flow)
  }
  const paths: string[][] = []
  for (;;) {
    const path: string[] = [source]
    const onPath = new Set<string>([source])
    let found: string[] | null = null

    const walk = (node: string): boolean => {
      for (const { to, key } of adj(node)) {
        if (onPath.has(to)) continue // caminho simples
        if ((remaining.get(key) ?? 0) <= 0) continue
        path.push(to)
        onPath.add(to)
        remaining.set(key, (remaining.get(key) ?? 0) - 1)
        if (to === sink) {
          found = [...path]
          return true
        }
        if (walk(to)) return true
        // Backtrack: restaura o estado.
        path.pop()
        onPath.delete(to)
        remaining.set(key, (remaining.get(key) ?? 0) + 1)
      }
      return false
    }
    walk(source)
    if (found === null) break
    paths.push(found)
  }

  return { flow, flowPerEdge, paths }
}