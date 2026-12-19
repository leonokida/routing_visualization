/**
 * Dijkstra (→ BFS) — Fase 3.
 * Conforme §3.1 e §7.1 da `../../docs/especificacao_produto.md`.
 *
 * Com `weight = 1` (§2.2), "caminho mais curto" = **menor nº de saltos**, então
 * usamos **BFS** (não um Dijkstra com heap — §7.1, nota de implementação).
 *
 * Passos (§7.1):
 * 1. Remove `source` do grafo de pontuação (evita loop pela própria fonte).
 * 2. Mapa de distância `n → dest` (BFS no grafo modificado) — para **todos os
 *    nós** (decisão de projeto 4.1).
 * 3. Para cada nó, vizinhos ordenados **crescente** por distância; empate →
 *    menor id (decisão de projeto 3.2).
 * 4. `calculate_next_hop` devolve o primeiro vizinho não visitado da lista;
 *    `handle_failure` avança na lista (failover).
 */

import type Graphology from 'graphology'
import {
  type AlgorithmResult,
  buildAdjacency,
  compareNodeIds,
  distancesToDest,
  emptyResult,
} from './common'

/**
 * Pré-calcula a classificação de next-hops para `dest` fixado (§4.1).
 *
 * Retorna `AlgorithmResult` com:
 * - `nextHops[v]` para todo nó `v`: vizinhos ordenados por (distância até
 *   dest, id) — vizinhos inalcançáveis ficam de fora. Distâncias na topologia
 *   original (falhas ignoradas).
 * - `path`: caminho mais curto source→dest (greedy via mapa de distâncias);
 *   ausente quando dest é inalcançável a partir de source.
 */
export function dijkstraSetup(
  graph: Graphology,
  source: string,
  dest: string,
): AlgorithmResult {
  const result = emptyResult(graph)
  if (source === dest) {
    result.path = [source]
    return result
  }

  const adjacency = buildAdjacency(graph)
  // Pontuação no grafo sem a source (§7.1 passo 1).
  const dist = distancesToDest(adjacency, dest, source)

  // nextHops para todos os nós: ordena vizinhos por (dist, id) (§4.1).
  for (const [node, entries] of adjacency.out) {
    const candidates = entries
      .filter((entry) => entry.node !== source)
      .filter((entry) => dist.has(entry.node))
      .sort(
        (a, b) =>
          (dist.get(a.node) as number) - (dist.get(b.node) as number) ||
          compareNodeIds(a.node, b.node),
      )
      .map((entry) => entry.node)
    result.nextHops.set(node, candidates)
  }

  // Caminho mais curto source→dest: greedy seguindo distâncias decrescentes
  // (garantia de optimalidade com pesos unitários).
  const path: string[] = [source]
  const visited = new Set<string>([source])
  let current = source
  let reached = false
  while (current !== dest) {
    const entries = (adjacency.out.get(current) ?? [])
      .filter((entry) => !visited.has(entry.node) && dist.has(entry.node))
      .sort(
        (a, b) =>
          (dist.get(a.node) as number) - (dist.get(b.node) as number) ||
          compareNodeIds(a.node, b.node),
      )
    const next = entries[0]?.node
    if (next === undefined) break
    path.push(next)
    visited.add(next)
    current = next
    if (current === dest) reached = true
  }
  if (reached) result.path = path

  return result
}

/**
 * Próximo salto a partir de `current` (§4.2): primeiro da lista de next-hops
 * não visitado. `visited` inclui os nós já na rota.
 */
export function calculateNextHop(
  result: AlgorithmResult,
  current: string,
  visited: Set<string>,
): string | null {
  const hops = result.nextHops.get(current) ?? []
  const cursor = result.index.get(current) ?? 0
  for (let i = cursor; i < hops.length; i += 1) {
    const next = hops[i]
    if (!visited.has(next)) return next
  }
  return null
}

/** Failover (§4.2/§7.1 passo 4): avança o cursor de failover do nó. */
export function handleFailure(result: AlgorithmResult, current: string): void {
  const cursor = result.index.get(current) ?? 0
  result.index.set(current, cursor + 1)
}