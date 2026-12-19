/**
 * Interface comum dos algoritmos — Fase 3.
 * Conforme §3, §4.1 e §6.2 da `../../docs/especificacao_produto.md`.
 *
 * Os três algoritmos expõem a mesma forma de resultado (`AlgorithmResult`),
 * consumida pela simulação (Fase 4) e pela visualização (Fase 5):
 *
 * - `nextHops`: lista ordenada de next-hops **para todos os nós** (decisão de
 *   projeto 4.1 — a simulação passa por vários nós, não só a fonte).
 * - `index`: cursor de failover por nó (mutável durante a simulação).
 * - Saídas auxiliares de visualização: `path` (Dijkstra), `treeEdges`
 *   (Arborescence), `flowPerEdge` (MaxFlowRouting).
 *
 * Determinismo (decisão de projeto 3.2): com pesos unitários empates são a
 * regra; toda ordenação quebra empate pelo **menor id de nó** (ordem
 * lexicográfica) — ver `compareNodeIds`.
 */

import type Graphology from 'graphology'
import { EDGE_ATTR } from '../graph/types'

/** Resultado comum dos três algoritmos (§3, interface da doc de origem). */
export interface AlgorithmResult {
  /** Lista ordenada de next-hops por nó (failover = avançar na lista). */
  nextHops: Map<string, string[]>
  /** Cursor atual de failover por nó (inicia em 0; avança em `handle_failure`). */
  index: Map<string, number>
  /** Dijkstra: caminho source→dest (ausente se não há caminho). */
  path?: string[]
  /** Arborescence: arestas (direcionais, rumo ao dest) de todas as arborescências. */
  treeEdges?: Array<[string, string]>
  /** MaxFlowRouting: fluxo por aresta (arestas com flow > 0 do fluxo máx. source→dest). */
  flowPerEdge?: Array<{ from: string; to: string; flow: number }>
}

/**
 * Regra de quebra de empate (decisão de projeto 3.2): menor id primeiro,
 * ordem lexicográfica. Usada em todas as ordenações dos algoritmos.
 */
export function compareNodeIds(a: string, b: string): number {
  if (a < b) return -1
  if (a > b) return 1
  return 0
}

/** Ordena uma lista de nós deterministicamente (menor id primeiro). */
export function sortNodeIds(nodes: readonly string[]): string[] {
  return [...nodes].sort(compareNodeIds)
}

/** Uma extremidade adjacente, com o estado do enlace. */
export interface AdjEntry {
  /** Id do vizinho. */
  node: string
  /** O enlace está marcado como falhado (`failed = true`). */
  failed: boolean
}

/** Adjacências determinísticas (vizinhos ordenados por id) do grafo. */
export interface Adjacency {
  /** saida: nó → vizinhos alcançados por arestas direcionais saindo dele. */
  out: Map<string, AdjEntry[]>
  /** entrada: nó → vizinhos alcançados por arestas direcionais chegando nele. */
  in: Map<string, AdjEntry[]>
}

/**
 * Constrói adjacências ordenadas a partir do Graphology.
 *
 * Lê `source`/`target` dos **parâmetros do callback** de `forEachEdge` (não dos
 * atributos da aresta — armadilha registrada no README do Graphology) e
 * preserva o atributo `failed`. Vizinhos ordenados por id (determinismo).
 */
export function buildAdjacency(graph: Graphology): Adjacency {
  const out = new Map<string, AdjEntry[]>()
  const incoming = new Map<string, AdjEntry[]>()

  const push = (map: Map<string, AdjEntry[]>, from: string, entry: AdjEntry) => {
    const list = map.get(from)
    if (list) list.push(entry)
    else map.set(from, [entry])
  }

  graph.forEachEdge((_edge, attrs, source, target) => {
    const from = source as string
    const to = target as string
    const failed = attrs[EDGE_ATTR.failed] as boolean
    push(out, from, { node: to, failed })
    push(incoming, to, { node: from, failed })
  })

  // Ordena cada lista de vizinhos por id (determinismo).
  for (const list of out.values()) list.sort((a, b) => compareNodeIds(a.node, b.node))
  for (const list of incoming.values()) list.sort((a, b) => compareNodeIds(a.node, b.node))

  return { out, in: incoming }
}

/**
 * BFS no grafo **reverso** a partir de `dest`: distância (nº de saltos) de cada
 * nó até `dest`, na topologia original (falhas ignoradas — failover em runtime).
 *
 * - `exclude` (opcional): nó removido do grafo para pontuação (§7.1/§7.3 —
 *   evita rotas que voltam pela própria fonte).
 * - Nós inalcançáveis não entram no mapa (= infinito).
 */
export function distancesToDest(
  adjacency: Adjacency,
  dest: string,
  exclude?: string,
): Map<string, number> {
  const dist = new Map<string, number>()
  dist.set(dest, 0)
  const queue: string[] = [dest]
  while (queue.length > 0) {
    const current = queue.shift() as string
    const d = dist.get(current) as number
    for (const entry of adjacency.in.get(current) ?? []) {
      // Grafo reverso: aresta original `entry.node → current`.
      if (exclude !== undefined && entry.node === exclude) continue
      if (!dist.has(entry.node)) {
        dist.set(entry.node, d + 1)
        queue.push(entry.node)
      }
    }
  }
  return dist
}

/**
 * Cria um `AlgorithmResult` vazio (next-hops para todos os nós, cursor 0).
 * Helper comum aos três algoritmos.
 */
export function emptyResult(graph: Graphology): AlgorithmResult {
  const nextHops = new Map<string, string[]>()
  const index = new Map<string, number>()
  for (const node of graph.nodes()) {
    nextHops.set(node, [])
    index.set(node, 0)
  }
  return { nextHops, index }
}