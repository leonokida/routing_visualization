/**
 * Estado da simulação para a UI — Fase 4 (§5.3).
 *
 * O engine produz um traço determinístico; a UI controla a reprodução
 * (Run anima, Step avança 1 passo, Reset limpa). estes helpers derivam o que
 * o canvas e o painel exibem a partir de `(outcome, pos)`, onde `pos` é o
 * número de passos reproduzidos.
 */

import { canonicalEnlaceId } from '../graph/types'
import type { SimOutcome } from './engine'

/** Rota (prefixo de nós) após reproduzir os primeiros `pos` passos. */
export function replayRoute(outcome: SimOutcome, pos: number): string[] {
  const route: string[] = []
  const limit = Math.min(pos, outcome.steps.length)
  for (let i = 0; i < limit; i += 1) {
    const step = outcome.steps[i]
    if (step.kind === 'visit') route.push(step.node)
    else if (step.kind === 'backtrack') route.length -= 2
  }
  return route
}

/** Nó onde o pacote está após `pos` passos (null antes do primeiro passo). */
export function currentNode(outcome: SimOutcome, pos: number): string | null {
  let node: string | null = null
  const limit = Math.min(pos, outcome.steps.length)
  for (let i = 0; i < limit; i += 1) {
    const step = outcome.steps[i]
    if (step.kind === 'failover') continue // pacote permanece no nó atual
    node = step.node
  }
  return node
}

/** Enlaces percorridos pela rota até `pos` (ids canônicos do canvas). */
export function traversedEnlaces(outcome: SimOutcome, pos: number): string[] {
  const route = replayRoute(outcome, pos)
  const enlaces: string[] = []
  for (let i = 0; i + 1 < route.length; i += 1) {
    enlaces.push(canonicalEnlaceId(route[i], route[i + 1]))
  }
  return enlaces
}

/** A simulação terminou (traço inteiro reproduzido)? */
export function isFinished(outcome: SimOutcome, pos: number): boolean {
  return pos >= outcome.steps.length
}
