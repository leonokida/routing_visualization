import { describe, it, expect } from 'vitest'
import Graphology from 'graphology'
import {
  INTERNAL_WEIGHT,
  INTERNAL_CAPACITY,
  EDGE_ATTR,
  canonicalEnlaceId,
  type NodeData,
  type EdgeData,
} from './types'
import { buildGraph, graphToData, isEdgeFailed } from './build'
import {
  graphToCytoscapeElements,
  applyNodeChanges,
  cytoscapeToGraph,
  isEnlaceFailed,
} from './sync'

const nodes: NodeData[] = [
  { id: 'A', position: { x: 1, y: 2 } },
  { id: 'B', label: 'Beta' },
  { id: 'C' },
]

const edges: EdgeData[] = [
  { from: 'A', to: 'B', failed: false },
  { from: 'B', to: 'C', failed: true },
]

describe('types', () => {
  it('weight/capacity são constantes internas = 1', () => {
    expect(INTERNAL_WEIGHT).toBe(1)
    expect(INTERNAL_CAPACITY).toBe(1)
  })

  it('canonicalEnlaceId é simétrico (A–B == B–A)', () => {
    expect(canonicalEnlaceId('A', 'B')).toBe(canonicalEnlaceId('B', 'A'))
    expect(canonicalEnlaceId('A', 'B')).not.toBe(canonicalEnlaceId('A', 'C'))
  })
})

describe('buildGraph', () => {
  it('cria 2 arestas direcionais por enlace', () => {
    const g = buildGraph({ nodes, edges })
    // 2 enlaces -> 4 arestas direcionais.
    expect(g.edges().length).toBe(4)
    expect(g.hasEdge('A', 'B')).toBe(true)
    expect(g.hasEdge('B', 'A')).toBe(true)
    expect(g.hasEdge('B', 'C')).toBe(true)
    expect(g.hasEdge('C', 'B')).toBe(true)
  })

  it('remove self-loops e arestas paralelas', () => {
    const g = buildGraph({
      nodes: [{ id: 'A' }, { id: 'B' }],
      edges: [
        { from: 'A', to: 'A', failed: false }, // self-loop -> ignorado
        { from: 'A', to: 'B', failed: false },
        { from: 'B', to: 'A', failed: false }, // paralela -> ignorado
      ],
    })
    // Apenas 1 enlace (A–B) -> 2 arestas direcionais.
    expect(g.edges().length).toBe(2)
  })

  it('armazena weight/capacity = 1 e preserva failed', () => {
    const g = buildGraph({ nodes, edges })
    g.forEachEdge((_e, attrs) => {
      expect(attrs[EDGE_ATTR.weight]).toBe(INTERNAL_WEIGHT)
      expect(attrs[EDGE_ATTR.capacity]).toBe(INTERNAL_CAPACITY)
    })
    expect(isEdgeFailed(g, 'B', 'C')).toBe(true)
    expect(isEdgeFailed(g, 'A', 'B')).toBe(false)
  })

  it('preserva label e posição dos nós', () => {
    const g = buildGraph({ nodes, edges })
    expect(g.getNodeAttribute('A', 'label')).toBe('A') // default = id
    expect(g.getNodeAttribute('B', 'label')).toBe('Beta')
    expect(g.getNodeAttribute('A', 'x')).toBe(1)
    expect(g.getNodeAttribute('A', 'y')).toBe(2)
  })

  it('é idempotente (mesma entrada -> mesmo grafo)', () => {
    const g1 = buildGraph({ nodes, edges })
    const g2 = buildGraph({ nodes, edges })
    expect(g1.edges().length).toBe(g2.edges().length)
    expect(graphToData(g1)).toEqual(graphToData(g2))
  })
})

describe('graphToData (round-trip)', () => {
  it('reconstrói o GraphData a partir do Graphology', () => {
    const g = buildGraph({ nodes, edges })
    const data = graphToData(g)
    expect(data.nodes).toHaveLength(3)
    expect(data.edges).toHaveLength(2)
    // Enlaces não-direcionais: failed preservado.
    const bc = data.edges.find((e) => ['B', 'C'].includes(e.from) && ['B', 'C'].includes(e.to))
    expect(bc?.failed).toBe(true)
  })
})

describe('sync (Graphology <-> Cytoscape)', () => {
  it('gera 1 elemento de aresta por enlace com id/posição sincronizados', () => {
    const g = buildGraph({ nodes, edges })
    const els = graphToCytoscapeElements(g)
    const nodeEls = els.filter((e) => e.group === 'nodes')
    const edgeEls = els.filter((e) => e.group === 'edges')

    // 3 nós, 2 enlaces.
    expect(nodeEls).toHaveLength(3)
    expect(edgeEls).toHaveLength(2)

    // IDs dos nós sincronizados e posições preservadas no campo `position`.
    const a = nodeEls.find((e) => e.data.id === 'A')
    expect(a?.data).toMatchObject({ id: 'A' })
    expect(a?.position).toMatchObject({ x: 1, y: 2 })

    // Arestas carregam failed p/ estilização.
    const bc = edgeEls.find((e) => e.data.failed === true)
    expect(bc).toBeDefined()
  })

  it('sincroniza posições via applyNodeChanges', () => {
    const g = buildGraph({ nodes, edges })
    applyNodeChanges(g, [
      { id: 'A', x: 10, y: 20, label: 'Alfa' },
      { id: 'B', x: 30, y: 40, label: 'Beta' },
      { id: 'C', x: 50, y: 60, label: 'C' },
    ])
    expect(g.getNodeAttribute('A', 'x')).toBe(10)
    expect(g.getNodeAttribute('A', 'label')).toBe('Alfa')
  })

  it('isEnlaceFailed lê o estado pelo id canônico do enlace', () => {
    const g = buildGraph({ nodes, edges })
    expect(isEnlaceFailed(g, canonicalEnlaceId('B', 'C'))).toBe(true)
    expect(isEnlaceFailed(g, canonicalEnlaceId('A', 'B'))).toBe(false)
  })

  it('cytoscapeToGraph reconstrói o grafo a partir de elementos', () => {
    const g = buildGraph({ nodes, edges })
    const els = graphToCytoscapeElements(g)
    const data = cytoscapeToGraph(els)
    expect(data.nodes).toHaveLength(3)
    expect(data.edges).toHaveLength(2)
  })

  it('ciclo completo: graph -> cy -> graph preserva topologia', () => {
    const g = buildGraph({ nodes, edges })
    const els = graphToCytoscapeElements(g)
    const data = cytoscapeToGraph(els)
    const g2 = buildGraph(data)
    expect(g2.edges().length).toBe(g.edges().length)
    expect(g2.edges().length).toBe(4)
  })
})
