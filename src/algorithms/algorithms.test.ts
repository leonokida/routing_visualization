import { describe, it, expect } from 'vitest'
import { buildGraph } from '../graph/build'
import type { GraphData } from '../graph/types'
import { maxFlowUnit } from './flow'
import {
  dijkstraSetup,
  calculateNextHop as dijkstraNextHop,
  handleFailure as dijkstraFail,
} from './dijkstra'
import {
  arborescenceSetup,
  calculateNextHop as arborescenceNextHop,
  handleFailure as arborescenceFail,
} from './arborescence'
import {
  maxflowRoutingSetup,
  DEFAULT_LAMBDA,
} from './maxflow_routing'

/** Helper: monta o GrafoDirecional a partir de nós e enlaces simples. */
function graph(nodes: string[], edges: Array<[string, string, boolean?]>): GraphData {
  return {
    nodes: nodes.map((id) => ({ id })),
    edges: edges.map(([from, to, failed]) => ({ from, to, failed: failed ?? false })),
  }
}

describe('flow (Edmonds–Karp, caps unitárias)', () => {
  // Dois caminhos disjuntos S–A–T e S–B–T.
  const twoPaths = graph(['S', 'A', 'B', 'T'], [
    ['S', 'A'],
    ['A', 'T'],
    ['S', 'B'],
    ['B', 'T'],
  ])

  it('fluxo máx. = nº de caminhos disjuntos por aresta', () => {
    const g = buildGraph(twoPaths)
    const result = maxFlowUnit(g, 'S', 'T')
    expect(result.flow).toBe(2)
    expect(result.paths).toHaveLength(2)
    // Disjuntos por aresta: nenhuma aresta em ambos os caminhos.
    const arcsOf = (path: string[]) =>
      path.slice(1).map((node, i) => `${path[i]}\u0000${node}`)
    const p1 = new Set(arcsOf(result.paths[0]))
    for (const arc of arcsOf(result.paths[1])) {
      expect(p1.has(arc)).toBe(false)
    }
  })

  it('falhas não afetam o fluxo (pré-cálculo na topologia original)', () => {
    const g = buildGraph(
      graph(['S', 'A', 'B', 'T'], [
        ['S', 'A', true], // S–A marcado como falhado — ignorado no pré-cálculo
        ['A', 'T'],
        ['S', 'B'],
        ['B', 'T'],
      ]),
    )
    expect(maxFlowUnit(g, 'S', 'T').flow).toBe(2)
  })

  it('grafo desconexo -> fluxo 0 e sem caminhos', () => {
    const g = buildGraph(graph(['S', 'A', 'T'], [['S', 'A']]))
    const result = maxFlowUnit(g, 'S', 'T')
    expect(result.flow).toBe(0)
    expect(result.paths).toHaveLength(0)
    expect(result.flowPerEdge).toHaveLength(0)
  })

  it('exclude remove o nó do grafo de pontuação', () => {
    // Sem exclude: S->A->T e S->B->T = 2. Excluindo A (intermediário), só 1.
    const g = buildGraph(twoPaths)
    expect(maxFlowUnit(g, 'S', 'T', 'A').flow).toBe(1)
  })

  it('é determinístico (mesma entrada -> mesma saída)', () => {
    const g = buildGraph(twoPaths)
    expect(maxFlowUnit(g, 'S', 'T')).toEqual(maxFlowUnit(g, 'S', 'T'))
  })
})

describe('dijkstra (BFS, menor nº de saltos)', () => {
  // Diamante: S–A–C–T e S–B–C–T (empate -> menor id).
  const diamond = graph(['S', 'A', 'B', 'C', 'T'], [
    ['S', 'A'],
    ['S', 'B'],
    ['A', 'C'],
    ['B', 'C'],
    ['C', 'T'],
  ])

  it('caminho mais curto source->dest (menor nº de saltos)', () => {
    const result = dijkstraSetup(buildGraph(diamond), 'S', 'T')
    expect(result.path).toEqual(['S', 'A', 'C', 'T'])
  })

  it('empate -> menor id de nó (decisão 3.2)', () => {
    const result = dijkstraSetup(buildGraph(diamond), 'S', 'T')
    // A e B empatam em distância até T; A vem primeiro.
    expect(result.nextHops.get('S')).toEqual(['A', 'B'])
  })

  it('classifica next-hops para todos os nós (§4.1)', () => {
    const g = buildGraph(diamond)
    const result = dijkstraSetup(g, 'S', 'T')
    for (const node of g.nodes()) {
      expect(result.nextHops.has(node)).toBe(true)
      expect(result.index.get(node)).toBe(0)
    }
    // Enlaces são bidirecionais (2 arcos cada, §2.1): os vizinhos de C são
    // A, B e T. Ordenados por distância até T (T=0, A=B=2), empate por id.
    expect(result.nextHops.get('A')).toEqual(['C'])
    expect(result.nextHops.get('C')).toEqual(['T', 'A', 'B'])
  })

  it('falhas não afetam o pré-cálculo (distâncias na topologia original)', () => {
    const g = buildGraph(
      graph(['S', 'A', 'B', 'C', 'T'], [
        ['S', 'A'],
        ['S', 'B'],
        ['A', 'C'],
        ['B', 'C'],
        ['C', 'T', true], // C–T falhada — ignorada; o path existe
      ]),
    )
    const result = dijkstraSetup(g, 'S', 'T')
    expect(result.path).toEqual(['S', 'A', 'C', 'T'])
  })

  it('calculateNextHop/handleFailure: failover avança na lista', () => {
    const result = dijkstraSetup(buildGraph(diamond), 'S', 'T')
    expect(dijkstraNextHop(result, 'S', new Set())).toBe('A')
    expect(dijkstraNextHop(result, 'S', new Set(['A']))).toBe('B')
    dijkstraFail(result, 'S') // cursor 0 -> 1: 'A' nunca mais é considerado
    expect(dijkstraNextHop(result, 'S', new Set())).toBe('B')
  })
})

describe('arborescence (c arborescências disjuntas por aresta)', () => {
  // Dois caminhos disjuntos S–A–T e S–B–T -> c = 2.
  const twoPaths = graph(['S', 'A', 'B', 'T'], [
    ['S', 'A'],
    ['A', 'T'],
    ['S', 'B'],
    ['B', 'T'],
  ])

  it('gera c arborescências raizadas em dest, arestas rumo ao dest', () => {
    const result = arborescenceSetup(buildGraph(twoPaths), 'S', 'T')
    // Tarjan (raiz T, c = 2): árvores "para fora" T→A→S→B e T→B→S→A,
    // revertidas — todas as arestas apontam para T (raiz da arborescência).
    expect(result.treeEdges).toEqual([
      ['A', 'S'],
      ['A', 'T'],
      ['B', 'S'],
      ['B', 'T'],
      ['S', 'A'],
      ['S', 'B'],
    ])
    // Sucessor de cada nó rumo ao dest, um por arborescência (árvore 0 primeiro).
    expect(result.nextHops.get('S')).toEqual(['A', 'B'])
    expect(result.nextHops.get('A')).toEqual(['T', 'S'])
    expect(result.nextHops.get('B')).toEqual(['S', 'T'])
    expect(result.nextHops.get('T')).toEqual([]) // raiz: sem sucessor
  })

  it('handle_failure troca de arborescência (§7.2)', () => {
    const result = arborescenceSetup(buildGraph(twoPaths), 'S', 'T')
    expect(arborescenceNextHop(result, 'S', new Set())).toBe('A') // árvore 0
    arborescenceFail(result, 'S') // arborescence_index++
    expect(arborescenceNextHop(result, 'S', new Set(['A']))).toBe('B') // árvore 1
  })

  it('c = 0 (grafo desconexo) -> sem arborescência', () => {
    const g = buildGraph(graph(['S', 'A', 'T'], [['S', 'A']]))
    const result = arborescenceSetup(g, 'S', 'T')
    expect(result.treeEdges).toBeUndefined()
    expect(result.nextHops.get('S')).toEqual([])
  })

  it('falhas não afetam o pré-cálculo (topologia original)', () => {
    const semFalha = arborescenceSetup(buildGraph(twoPaths), 'S', 'T')
    const comFalha = arborescenceSetup(
      buildGraph(
        graph(['S', 'A', 'B', 'T'], [
          ['S', 'A', true], // S–A marcada como falhada — ignorada
          ['A', 'T'],
          ['S', 'B'],
          ['B', 'T'],
        ]),
      ),
      'S',
      'T',
    )
    expect(comFalha).toEqual(semFalha)
  })

  it('é determinístico (mesma entrada -> mesma saída)', () => {
    const g = buildGraph(twoPaths)
    expect(arborescenceSetup(g, 'S', 'T')).toEqual(arborescenceSetup(g, 'S', 'T'))
  })
})

describe('maxflow_routing (Γ = λ·MF − (1−λ)·SP)', () => {
  // S–A–T (curto) vs S–B–C–T / S–B–D–T (dois reservas: MF(B)=2).
  const mixed = graph(['S', 'A', 'B', 'C', 'D', 'T'], [
    ['S', 'A'],
    ['A', 'T'],
    ['S', 'B'],
    ['B', 'C'],
    ['C', 'T'],
    ['B', 'D'],
    ['D', 'T'],
  ])

  it('λ padrão = 0.8 (decisão de projeto 3.3)', () => {
    expect(DEFAULT_LAMBDA).toBe(0.8)
  })

  it('λ alto privilegia capacidade: Γ(B) = 1.2 > Γ(A) = 0.6', () => {
    const result = maxflowRoutingSetup(buildGraph(mixed), 'S', 'T', 0.8)
    // mf(A)=1, sp(A)=1 -> Γ=0.6; mf(B)=2, sp(B)=2 -> Γ=1.2.
    expect(result.nextHops.get('S')).toEqual(['B', 'A'])
  })

  it('λ baixo privilegia caminho mais curto: inverte a ordem', () => {
    const result = maxflowRoutingSetup(buildGraph(mixed), 'S', 'T', 0.2)
    // Γ(A) = −0.6 > Γ(B) = −1.2.
    expect(result.nextHops.get('S')).toEqual(['A', 'B'])
  })

  it('saída visual: flowPerEdge do fluxo máx. source->dest', () => {
    const result = maxflowRoutingSetup(buildGraph(mixed), 'S', 'T', 0.8)
    // Fluxo máx. = 2: S–A–T e S–B–C–T (DFS menor id primeiro).
    expect(result.flowPerEdge).toHaveLength(5)
    const has = (from: string, to: string) =>
      result.flowPerEdge?.some((e) => e.from === from && e.to === to && e.flow > 0)
    expect(has('S', 'A')).toBe(true)
    expect(has('A', 'T')).toBe(true)
    expect(has('S', 'B')).toBe(true)
    expect(has('B', 'C')).toBe(true)
    expect(has('C', 'T')).toBe(true)
    expect(has('B', 'D')).toBe(false) // sem fluxo
  })

  it('é determinístico (mesma entrada -> mesma saída)', () => {
    const g = buildGraph(mixed)
    expect(maxflowRoutingSetup(g, 'S', 'T', 0.8)).toEqual(
      maxflowRoutingSetup(g, 'S', 'T', 0.8),
    )
  })
})