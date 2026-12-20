import { describe, it, expect } from 'vitest'
import { parseTopology, TOPOLOGY_PRESETS } from './presets'
import { canonicalEnlaceId } from './types'

describe('parseTopology', () => {
  it('extrai nós e enlaces, ignorando linhas em branco e comentários', () => {
    const data = parseTopology(['A B', '', '# comentário', 'B C'].join('\n'))
    expect(data.nodes.map((n) => n.id)).toEqual(['A', 'B', 'C'])
    expect(data.edges).toEqual([
      { from: 'A', to: 'B', failed: false },
      { from: 'B', to: 'C', failed: false },
    ])
  })

  it('ignora self-loops', () => {
    const data = parseTopology('A A\nA B')
    expect(data.nodes.map((n) => n.id)).toEqual(['A', 'B'])
    expect(data.edges).toHaveLength(1)
  })

  it('deduplica enlaces não-direcionais (A–B == B–A)', () => {
    const data = parseTopology('A B\nB A')
    expect(data.edges).toHaveLength(1)
  })

  it('ignora linhas malformadas', () => {
    const data = parseTopology('A B\nsozinho\nC D E')
    expect(data.edges).toHaveLength(1)
    expect(data.nodes.map((n) => n.id)).toEqual(['A', 'B'])
  })
})

describe('TOPOLOGY_PRESETS', () => {
  it('inclui as quatro topologias de docs/topologies', () => {
    expect(TOPOLOGY_PRESETS.map((p) => p.id)).toEqual([
      'rnp',
      'geant',
      'internet2',
      'chinanet',
    ])
  })

  it('cada preset casa com a contagem do arquivo-fonte', () => {
    const counts = Object.fromEntries(
      TOPOLOGY_PRESETS.map((p) => [p.id, `${p.data.nodes.length}/${p.data.edges.length}`]),
    )
    expect(counts).toEqual({
      rnp: '28/51',
      geant: '44/66',
      internet2: '54/64',
      chinanet: '20/44',
    })
  })

  it('nenhum preset tem self-loops ou enlaces duplicados', () => {
    for (const preset of TOPOLOGY_PRESETS) {
      expect(preset.data.edges.every((e) => e.from !== e.to)).toBe(true)
      const ids = preset.data.edges.map((e) => canonicalEnlaceId(e.from, e.to))
      expect(new Set(ids).size).toBe(ids.length)
      // Todo enlace tem as extremidades entre os nós do preset.
      const nodeIds = new Set(preset.data.nodes.map((n) => n.id))
      expect(preset.data.edges.every((e) => nodeIds.has(e.from) && nodeIds.has(e.to))).toBe(true)
    }
  })
})

describe('posições geográficas dos presets', () => {
  it('todos os nós dos presets ganham posição (mapa geográfico)', () => {
    for (const preset of TOPOLOGY_PRESETS) {
      expect(preset.data.nodes.every((n) => n.position != null)).toBe(true)
    }
  })

  it('preserva a direção geográfica (RNP)', () => {
    const rnp = TOPOLOGY_PRESETS.find((p) => p.id === 'rnp')
    expect(rnp).toBeDefined()
    const pos = Object.fromEntries(
      rnp!.data.nodes.map((n) => [n.id, n.position ?? { x: NaN, y: NaN }]),
    )
    // Fortaleza (lon -38.5) está a leste de Manaus (lon -60.0) → x maior.
    expect(pos.fortaleza.x).toBeGreaterThan(pos.manaus.x)
    // São Paulo (lat -23.5) está ao sul de Brasília (lat -15.8) → y maior
    // (o canvas cresce para baixo; norte para cima).
    expect(pos.sao_paulo.y).toBeGreaterThan(pos.brasilia.y)
  })
})