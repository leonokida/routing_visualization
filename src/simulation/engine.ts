/**
 * Engine de simulação — Fase 4 (§4 da especificação).
 *
 * Port fiel do loop `_find_route_iterative` da simulação Python
 * (`simulacao_roteamento/routing_sim/simulation_engine/`), mas em vez de
 * executar direto, emite um **traço de passos** que a UI reproduz no canvas
 * (Run/Step, §5.3). O traço é determinístico: mesmo grafo + algoritmo +
 * fonte/destino ⇒ mesmo resultado.
 *
 * Semântica preservada do Python:
 * - `record_hop(current)`: adiciona `current` à rota e a `visited`.
 * - `current == dest` ⇒ sucesso.
 * - **Envio imediato (alg:frr):** há enlace funcional `current → dest` ⇒
 *   encaminha direto, antes de consultar a tabela de roteamento (falhas são
 *   registradas via failover quando o candidato é tentado na tabela).
 * - FRR: candidato com enlace falhado ⇒ `record_failure` + `handleFailure`
 *   (cursor avança) e tenta o próximo.
 * - Sem candidato ⇒ backtrack: `previous = route[-2]`; a rota perde as duas
 *   últimas entradas e `current = previous`. **`visited` NÃO é limado.**
 * - Sem backtrack possível ⇒ fracasso ("sem caminho").
 */

import type { AlgorithmResult } from '../algorithms/common'
import type { Adjacency } from '../algorithms/common'
import { calculateNextHop as dijkstraNextHop, handleFailure as dijkstraFail } from '../algorithms/dijkstra'
import { calculateNextHop as arborescenceNextHop, handleFailure as arborescenceFail } from '../algorithms/arborescence'
import { calculateNextHop as maxflowNextHop, handleFailure as maxflowFail } from '../algorithms/maxflow_routing'

/** Um passo atômico do traço (o que a UI anima). */
export type SimStep =
  | { kind: 'visit'; node: string } // pacote registra o nó (record_hop)
  | { kind: 'failover'; node: string; failedHop: string } // enlace falhado: cursor avança
  | { kind: 'backtrack'; node: string } // beco sem saída: volta para `node`
  | { kind: 'delivered'; node: string } // terminou em `dest`
  | { kind: 'exhausted'; node: string } // sem caminho (backtrack esgotado)

/** Resultado completo: rota final + traço para animação. */
export interface SimOutcome {
  success: boolean
  /** Rota final (nós, ordem de percurso; backtrack já aplicado). */
  route: string[]
  /** Enlaces falhados encontrados: [origem, destino] tentados. */
  failures: Array<[string, string]>
  /** Traço de passos atômicos, na ordem de animação. */
  steps: SimStep[]
}

/** Interface dos algoritmos na simulação (pré-computação + failover em runtime). */
export interface SimAlgorithm {
  calculateNextHop(result: AlgorithmResult, current: string, visited: Set<string>): string | null
  handleFailure(result: AlgorithmResult, current: string): void
}

/** Seleciona o par (calculateNextHop, handleFailure) do algoritmo (§3). */
export function algorithmHooks(algorithmId: string): SimAlgorithm {
  switch (algorithmId) {
    case 'arborescence':
      return { calculateNextHop: arborescenceNextHop, handleFailure: arborescenceFail }
    case 'maxflow_routing':
      return { calculateNextHop: maxflowNextHop, handleFailure: maxflowFail }
    default:
      return { calculateNextHop: dijkstraNextHop, handleFailure: dijkstraFail }
  }
}

/** O enlace direcional `from → to` está marcado como falhado? (runtime) */
function edgeFailed(adjacency: Adjacency, from: string, to: string): boolean {
  const entries = adjacency.out.get(from) ?? []
  return entries.some((entry) => entry.node === to && entry.failed)
}

/** Há enlace **funcional** (não falhado) `from → to`? (alg:frr — envio imediato) */
function functionalLink(adjacency: Adjacency, from: string, to: string): boolean {
  const entries = adjacency.out.get(from) ?? []
  return entries.some((entry) => entry.node === to && !entry.failed)
}

/**
 * Executa a simulação completa e devolve o traço (§4). Puro: não muta o
 * grafo nem `result` fora dos cursores de failover do próprio `result`.
 */
export function runSimulation(
  result: AlgorithmResult,
  adjacency: Adjacency,
  source: string,
  dest: string,
  algorithmId: string,
): SimOutcome {
  const algo = algorithmHooks(algorithmId)
  const route: string[] = []
  const visited = new Set<string>()
  const failures: Array<[string, string]> = []
  const steps: SimStep[] = []

  let current: string | null = source
  while (current !== null) {
    // record_hop
    route.push(current)
    visited.add(current)
    steps.push({ kind: 'visit', node: current })

    if (current === dest) {
      steps.push({ kind: 'delivered', node: current })
      return { success: true, route, failures, steps }
    }

    // Envio imediato (alg:frr): enlace funcional r → dest ⇒ forward direto,
    // antes da tabela. Enlace falhado ⇒ cai nos candidatos (failover registra).
    if (functionalLink(adjacency, current, dest)) {
      current = dest
      continue
    }

    // FRR: tenta candidatos até um não-falhado.
    let found = false
    for (;;) {
      const next = algo.calculateNextHop(result, current, visited)
      if (next === null) break // opções esgotadas
      if (edgeFailed(adjacency, current, next)) {
        failures.push([current, next])
        steps.push({ kind: 'failover', node: current, failedHop: next })
        algo.handleFailure(result, current)
        continue // tenta rota alternativa
      }
      current = next // encaminha para o próximo salto
      found = true
      break
    }
    if (found) continue

    // Beco sem saída: backtrack (visited NÃO é limado — Python).
    const previous = route.length > 1 ? route[route.length - 2] : null
    if (previous !== null) {
      route.length -= 2 // record_backtrack: final_route[:-2]
      steps.push({ kind: 'backtrack', node: previous })
      current = previous
    } else {
      steps.push({ kind: 'exhausted', node: current })
      return { success: false, route, failures, steps }
    }
  }

  return { success: false, route, failures, steps }
}
