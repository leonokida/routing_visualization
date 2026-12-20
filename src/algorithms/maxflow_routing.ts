/**
 * MaxFlowRouting (capacidade + caminho mais curto) — Fase 3.
 * Conforme §3.3 e §7.3 da `../../docs/especificacao_produto.md`.
 *
 * Roteamento híbrido que combina fluxo máximo e caminho mais curto:
 *
 * 1. Remove `source` do grafo de pontuação (evita loops — §7.3 passo 1).
 * 2. Para cada vizinho `n`:
 *    - `sp_score` = nº de saltos `n → dest` (BFS, pesos unitários).
 *    - `mf_score` = fluxo máx. `n → dest` (= nº de caminhos disjuntos por
 *      aresta, caps unitárias; Edmonds–Karp — decisão de projeto 7.1).
 * 3. Combina: `Γ = λ·MF − (1−λ)·SP`, ordena **decrescente** por Γ; empate →
 *    menor id (decisão de projeto 3.2). A tabela é ordenação **pura** por Γ
 *    (alg:mfr do artigo) — o envio imediato quando `dest` é vizinho direto é
 *    verificação de **runtime** do FRR (alg:frr), não classificação.
 * 4. `calculate_next_hop` devolve o primeiro vizinho não visitado;
 *    `handle_failure` avança na lista (failover ordenado).
 *
 * **λ (lambda):** slider 0..1 (padrão 0.8 — decisão de projeto 3.3). λ grande
 * privilegia capacidade/resiliência; λ pequeno privilegia o caminho mais curto.
 * A classificação é refeita a cada mudança de λ (slider em tempo real).
 *
 * Fluxo máximo e distâncias consideram a **topologia original** (falhas
 * ignoradas — a falha é tratada em runtime pelo failover). Classificação feita
 * para **todos os nós** (decisão de projeto 4.1).
 */

import type Graphology from 'graphology'
import {
  type AlgorithmResult,
  buildAdjacency,
  compareNodeIds,
  distancesToDest,
  emptyResult,
} from './common'
import { maxFlowUnit } from './flow'

/** Valor padrão de λ (decisão de projeto 3.3). */
export const DEFAULT_LAMBDA = 0.8

/**
 * Pré-calcula a classificação de next-hops para `dest` fixado e o λ atual.
 *
 * Retorna `AlgorithmResult` com:
 * - `nextHops[v]` para todo nó `v`: vizinhos ordenados por
 *   Γ = λ·MF − (1−λ)·SP (decrescente), empate por menor id.
 * - `flowPerEdge`: fluxo por aresta do fluxo máx. source→dest (saída visual,
 *   §7.3).
 */
export function maxflowRoutingSetup(
  graph: Graphology,
  source: string,
  dest: string,
  lambda: number = DEFAULT_LAMBDA,
): AlgorithmResult {
  const result = emptyResult(graph)

  // Saída visual: fluxo máx. source→dest no grafo completo (§7.3).
  const maxFlow = maxFlowUnit(graph, source, dest)
  result.flowPerEdge = maxFlow.flowPerEdge

  if (source === dest) return result

  const adjacency = buildAdjacency(graph)
  // Pontuação no grafo sem a source (§7.3 passo 1).
  const dist = distancesToDest(adjacency, dest, source)

  // mf_score para cada nó potencial: fluxo máx. nó→dest no grafo de pontuação.
  // Memoizado (mesmo vizinho pode ser vizinho de vários nós).
  const mfCache = new Map<string, number>()
  const mfScore = (node: string): number => {
    if (node === dest) return 0
    const cached = mfCache.get(node)
    if (cached !== undefined) return cached
    const value = maxFlowUnit(graph, node, dest, source).flow
    mfCache.set(node, value)
    return value
  }

  // Γ = λ·MF − (1−λ)·SP; ordena decrescente, empate → menor id (§7.3 passo 3).
  for (const [node, entries] of adjacency.out) {
    const candidates = entries
      .filter((entry) => entry.node !== source && dist.has(entry.node))
      .map((entry) => ({
        node: entry.node,
        gamma: lambda * mfScore(entry.node) - (1 - lambda) * (dist.get(entry.node) as number),
      }))
      .sort((a, b) => b.gamma - a.gamma || compareNodeIds(a.node, b.node))
      .map((entry) => entry.node)
    result.nextHops.set(node, candidates)
  }

  return result
}

/**
 * Próximo salto (MaxFlowRouting): primeiro da lista ordenada por Γ não
 * visitado (§7.3 passo 4).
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

/** Failover (MaxFlowRouting): avança na lista ordenada por Γ (§7.3 passo 4). */
export function handleFailure(result: AlgorithmResult, current: string): void {
  const cursor = result.index.get(current) ?? 0
  result.index.set(current, cursor + 1)
}