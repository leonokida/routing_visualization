/**
 * Topologias prontas ("Quick start").
 *
 * Os arquivos-fonte vivem em `docs/topologies/` e são importados como texto
 * bruto (`?raw`) — editar um `.txt` atualiza o preset automaticamente. O
 * formato de cada linha é `origem destino` (enlace não-direcional); linhas
 * em branco e comentários (`#...`) são ignorados.
 */
import chinanetRaw from '../../docs/topologies/chinanet.txt?raw'
import geantRaw from '../../docs/topologies/geant.txt?raw'
import internet2Raw from '../../docs/topologies/internet2.txt?raw'
import rnpRaw from '../../docs/topologies/rnp.txt?raw'
import { withGeographicPositions } from './coordinates'
import { canonicalEnlaceId, type EdgeData, type GraphData, type NodeData } from './types'

/**
 * Converte o texto de uma topologia em `GraphData`:
 * - nós na ordem de primeira aparição no arquivo;
 * - enlaces sem self-loops nem duplicados (`A–B` == `B–A`);
 * - linhas malformadas são ignoradas (arquivo tolerante a erros de digitação).
 */
export function parseTopology(text: string): GraphData {
  const nodes: NodeData[] = []
  const seenNodes = new Set<string>()
  const edges: EdgeData[] = []
  const seenEnlaces = new Set<string>()

  for (const rawLine of text.split('\n')) {
    const line = rawLine.trim()
    if (line === '' || line.startsWith('#')) continue
    const parts = line.split(/\s+/)
    if (parts.length !== 2) continue
    const [from, to] = parts
    if (from === to) continue // self-loop
    for (const id of [from, to]) {
      if (!seenNodes.has(id)) {
        seenNodes.add(id)
        nodes.push({ id })
      }
    }
    const enlace = canonicalEnlaceId(from, to)
    if (seenEnlaces.has(enlace)) continue
    seenEnlaces.add(enlace)
    edges.push({ from, to, failed: false })
  }

  return { nodes, edges }
}

/** Topologia pronta disponível no Quick start. */
export interface TopologyPreset {
  id: string
  /** Nome exibido no botão. */
  name: string
  data: GraphData
}

/**
 * Monta um preset: parseia o texto e projeta as cidades em posições
 * geográficas ("mapinha" — norte para cima). Nós sem coordenada cai no
 * layout automático (espiral).
 */
function makePreset(id: string, name: string, raw: string): TopologyPreset {
  return { id, name, data: withGeographicPositions(parseTopology(raw)) }
}

/** RNP primeiro: rede nacional, mais relevante para o público-alvo. */
export const TOPOLOGY_PRESETS: TopologyPreset[] = [
  makePreset('rnp', 'RNP', rnpRaw),
  makePreset('geant', 'GEANT', geantRaw),
  makePreset('internet2', 'Internet2', internet2Raw),
  makePreset('chinanet', 'ChinaNet', chinanetRaw),
]