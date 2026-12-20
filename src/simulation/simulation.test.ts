import { describe, it, expect } from 'vitest'
import { buildGraph } from '../graph/build'
import { buildAdjacency } from '../algorithms/common'
import { dijkstraSetup } from '../algorithms/dijkstra'
import { arborescenceSetup } from '../algorithms/arborescence'
import { maxflowRoutingSetup } from '../algorithms/maxflow_routing'
import type { GraphData } from '../graph/types'
import { runSimulation } from './engine'
import { replayRoute, currentNode, traversedEnlaces, isFinished } from './state'

/** Helper: grafo simples (nós + enlaces; `failed` opcional). */
function graph(nodes: string[], edges: Array<[string, string, boolean?]>): GraphData {
  return {
    nodes: nodes.map((id) => ({ id })),
    edges: edges.map(([from, to, failed]) => ({ from, to, failed: failed ?? false })),
  }
}

/** Roda a simulação completa com o algoritmo dado. */
function simulate(data: GraphData, algorithmId: string, source: string, dest: string) {
  const g = buildGraph(data)
  const result =
    algorithmId === 'arborescence'
      ? arborescenceSetup(g, source, dest)
      : algorithmId === 'maxflow_routing'
        ? maxflowRoutingSetup(g, source, dest)
        : dijkstraSetup(g, source, dest)
  return runSimulation(result, buildAdjacency(g), source, dest, algorithmId)
}

describe('engine (port do loop Python)', () => {
  it('linha S–A–T entrega o pacote (sem falhas/backtrack)', () => {
    const data = graph(['S', 'A', 'T'], [['S', 'A'], ['A', 'T']])
    const out = simulate(data, 'dijkstra', 'S', 'T')
    expect(out.success).toBe(true)
    expect(out.route).toEqual(['S', 'A', 'T'])
    expect(out.failures).toEqual([])
    expect(out.steps.map((s) => s.kind)).toEqual(['visit', 'visit', 'visit', 'delivered'])
  })

  it('source == dest: entrega imediata', () => {
    const data = graph(['S', 'A'], [['S', 'A']])
    const out = simulate(data, 'dijkstra', 'S', 'S')
    expect(out.success).toBe(true)
    expect(out.route).toEqual(['S'])
  })

  it('enlace falhado gera failover e rota alternativa (Dijkstra)', () => {
    // S–A (falhado) é o vizinho mais curto de S; failover cai em S–B–T.
    const data = graph(['S', 'A', 'B', 'T'], [
      ['S', 'A', true],
      ['A', 'T'],
      ['S', 'B'],
      ['B', 'T'],
    ])
    const out = simulate(data, 'dijkstra', 'S', 'T')
    expect(out.success).toBe(true)
    expect(out.route).toEqual(['S', 'B', 'T'])
    expect(out.failures).toEqual([['S', 'A']])
    expect(out.steps.some((s) => s.kind === 'failover')).toBe(true)
  })

  it('beco sem saída faz backtrack (visited NÃO é limado)', () => {
    // S–A, S–B, A–B, B–T com B–T falhado: A e B viram becos → backtrack → exausto.
    const data = graph(['S', 'A', 'B', 'T'], [
      ['S', 'A'],
      ['S', 'B'],
      ['A', 'B'],
      ['B', 'T', true],
    ])
    const out = simulate(data, 'dijkstra', 'S', 'T')
    expect(out.success).toBe(false)
    expect(out.steps.some((s) => s.kind === 'failover')).toBe(true)
    expect(out.steps.some((s) => s.kind === 'backtrack')).toBe(true)
    expect(out.steps.at(-1)?.kind).toBe('exhausted')
    expect(out.route).toEqual(['S'])
  })

  it('arborescence: aresta falhada troca de arborescência via failover + backtrack', () => {
    // twoPaths (c=2, raiz T): S–A–T e S–B–T; A–T falhado ⇒ rota via B.
    const data = graph(['S', 'A', 'B', 'T'], [
      ['S', 'A'],
      ['A', 'T', true],
      ['S', 'B'],
      ['B', 'T'],
    ])
    const out = simulate(data, 'arborescence', 'S', 'T')
    expect(out.success).toBe(true)
    expect(out.route).toEqual(['S', 'B', 'T'])
    expect(out.failures).toContainEqual(['A', 'T'])
  })

  it('sem caminho: termina em exhausted (rota só com a fonte)', () => {
    // T isolado: S–A não alcança o destino.
    const out = simulate(graph(['S', 'A', 'T'], [['S', 'A']]), 'dijkstra', 'S', 'T')
    expect(out.success).toBe(false)
    expect(out.route).toEqual(['S'])
    expect(out.steps.at(-1)?.kind).toBe('exhausted')
  })
})

describe('envio imediato — dest é vizinho direto (alg:frr, runtime)', () => {
  // S–T direto + S–A–T como reserva.
  const directPlusReserve = (): GraphData =>
    graph(['S', 'A', 'T'], [
      ['S', 'A'],
      ['A', 'T'],
      ['S', 'T'],
    ])

  it('MaxFlowRouting: envia direto mesmo com Γ(A) > Γ(T) na tabela (λ=0.8)', () => {
    // Na tabela (λ=0.8): Γ(A) = 0.6 > Γ(T) = 0 — a ordenação pura por Γ
    // (alg:mfr) deslocaria o envio direto; o runtime (alg:frr) não.
    const out = simulate(directPlusReserve(), 'maxflow_routing', 'S', 'T')
    expect(out.success).toBe(true)
    expect(out.route).toEqual(['S', 'T'])
    expect(out.failures).toEqual([])
    expect(out.steps.map((s) => s.kind)).toEqual(['visit', 'visit', 'delivered'])
  })

  it('MaxFlowRouting: enlace direto falhado → cai na tabela (reserva S–A–T)', () => {
    const data = graph(['S', 'A', 'T'], [
      ['S', 'A'],
      ['A', 'T'],
      ['S', 'T', true],
    ])
    const out = simulate(data, 'maxflow_routing', 'S', 'T')
    expect(out.success).toBe(true)
    expect(out.route).toEqual(['S', 'A', 'T'])
  })

  it('Dijkstra: comportamento igual (dest já lidera a tabela por distância)', () => {
    const out = simulate(directPlusReserve(), 'dijkstra', 'S', 'T')
    expect(out.success).toBe(true)
    expect(out.route).toEqual(['S', 'T'])
  })
})

describe('exemplo didático §9 (resiliência por disjunção)', () => {
  // A–B–F e A–D–F disjuntos + enlace cruzado B–D; falha em A–B.
  function twoPathsData(): GraphData {
    return graph(['A', 'B', 'D', 'F'], [
      ['A', 'B', true],
      ['B', 'F'],
      ['A', 'D'],
      ['D', 'F'],
      ['B', 'D'],
    ])
  }

  it('Arborescence troca de arborescência e usa a reserva A–D–F', () => {
    const out = simulate(twoPathsData(), 'arborescence', 'A', 'F')
    expect(out.success).toBe(true)
    expect(out.route).toEqual(['A', 'D', 'F'])
    expect(out.failures).toContainEqual(['A', 'B'])
  })

  it('Dijkstra também chega via failover, mas sem garantia de disjunção', () => {
    const out = simulate(twoPathsData(), 'dijkstra', 'A', 'F')
    expect(out.success).toBe(true)
    expect(out.route).toEqual(['A', 'D', 'F'])
    expect(out.steps.some((s) => s.kind === 'failover')).toBe(true)
  })
})

describe('state (reprodução do traço)', () => {
  // S–A–T com S–A falhado e S–B–T válido.
  const data = graph(['S', 'A', 'B', 'T'], [
    ['S', 'A', true],
    ['S', 'B'],
    ['B', 'T'],
  ])
  const out = simulate(data, 'dijkstra', 'S', 'T')

  it('replayRoute reproduz prefixos; backtrack remove 2 entradas', () => {
    expect(replayRoute(out, 0)).toEqual([])
    expect(replayRoute(out, 1)).toEqual(['S'])
    expect(replayRoute(out, out.steps.length)).toEqual(['S', 'B', 'T'])
  })

  it('currentNode segue o pacote passo a passo', () => {
    expect(currentNode(out, 0)).toBeNull()
    expect(currentNode(out, 1)).toBe('S')
    expect(currentNode(out, out.steps.length)).toBe('T')
  })

  it('traversedEnlaces emite ids canônicos das arestas da rota', () => {
    const enlaces = traversedEnlaces(out, out.steps.length)
    expect(enlaces).toHaveLength(2)
    expect(new Set(enlaces).size).toBe(2)
  })

  it('isFinished marca o fim do traço', () => {
    expect(isFinished(out, out.steps.length - 1)).toBe(false)
    expect(isFinished(out, out.steps.length)).toBe(true)
  })
})
