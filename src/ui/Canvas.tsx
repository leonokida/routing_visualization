import { useEffect, useRef } from 'react'
import cytoscape, { type Core } from 'cytoscape'
import type { StylesheetJson } from 'cytoscape'
import { buildGraph } from '../graph/build'
import { graphToCytoscapeElements } from '../graph/sync'
import { type GraphData, type NodePosition } from '../graph/types'
import { en } from './i18n/en'

interface CanvasProps {
  data: GraphData
  source: string | null
  destination: string | null
  /** Nó onde o pacote está durante a animação (null = sem pacote). */
  packet: string | null
  /** Ids canônicos dos enlaces percorridos pela rota (destaque §5.4). */
  traversedEnlaces: string[]
}

/** Estilo do grafo (§5.1/§5.2): falhado = tracejado/vermelho; fonte/destino coloridos. */
const STYLE: StylesheetJson = [
  {
    selector: 'node',
    style: {
      width: 34,
      height: 34,
      'background-color': '#3b82f6',
      label: 'data(label)',
      'font-size': 12,
      color: '#1c1c1e',
      'text-valign': 'bottom',
      'text-margin-y': 6,
    },
  },
  {
    selector: 'node.source',
    style: { 'background-color': '#22c55e' },
  },
  {
    selector: 'node.destination',
    style: { 'background-color': '#f97316' },
  },
  {
    selector: 'edge',
    style: {
      width: 2,
      'line-color': '#94a3b8',
      'curve-style': 'bezier',
    },
  },
  {
    selector: 'edge[?failed]',
    style: {
      'line-color': '#ef4444',
      'line-style': 'dashed',
      width: 3,
    },
  },
  {
    // Arestas percorridas pela rota (§5.4): cor/espessura distintas.
    selector: 'edge.traversed',
    style: {
      'line-color': '#8b5cf6',
      width: 5,
    },
  },
  {
    // Pacote (indicador visual da animação, §5.3).
    selector: 'node.packet',
    style: {
      'background-color': '#eab308',
      'border-width': 3,
      'border-color': '#1c1c1e',
    },
  },
]

/**
 * Layout automático determinístico (§5.2): nós sem posição são posicionados
 * em espiral (ângulo áureo) ao redor do centróide dos já posicionados.
 * Nós com posição mantêm a dela — adicionar um enlace não reorganiza o grafo.
 */
function withAutoPositions(data: GraphData): GraphData {
  const placed = data.nodes.filter((n) => n.position != null)
  if (placed.length === data.nodes.length) return data

  const golden = Math.PI * (3 - Math.sqrt(5))
  const centerX =
    placed.length === 0
      ? 0
      : placed.reduce((sum, n) => sum + (n.position?.x ?? 0), 0) / placed.length
  const centerY =
    placed.length === 0
      ? 0
      : placed.reduce((sum, n) => sum + (n.position?.y ?? 0), 0) / placed.length

  const positions = new Map<string, NodePosition>()
  let index = 0
  for (const node of data.nodes) {
    if (node.position != null) continue
    const radius = 90 + 55 * index
    const angle = index * golden
    positions.set(node.id, {
      x: centerX + radius * Math.cos(angle),
      y: centerY + radius * Math.sin(angle),
    })
    index += 1
  }

  return {
    ...data,
    nodes: data.nodes.map((n) =>
      positions.has(n.id) ? { ...n, position: positions.get(n.id) } : n,
    ),
  }
}

/**
 * Canvas de visualização (§5.1, pivô v2): **só** desenha o grafo e exibe
 * animações. Sem gestos de criação/seleção/falha (§5.5) — nada de hit-testing
 * ou drag; apenas pan/zoom para inspeção.
 */
export function Canvas({ data, source, destination, packet, traversedEnlaces }: CanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const cyRef = useRef<Core | null>(null)

  // Cria a instância uma única vez.
  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const cy = cytoscape({
      container,
      style: STYLE,
      // Visualização apenas: sem seleção/drag de nós; pan/zoom liberados.
      boxSelectionEnabled: false,
      autoungrabify: true,
      autounselectify: true,
    })
    cyRef.current = cy

    const observer = new ResizeObserver(() => cy.resize())
    observer.observe(container)

    return () => {
      observer.disconnect()
      cy.destroy()
      cyRef.current = null
    }
  }, [])

  // Redesenha quando os dados mudam (§5.2: canvas redesenhado ao gerar/mudar).
  useEffect(() => {
    const cy = cyRef.current
    if (!cy) return

    const positioned = withAutoPositions(data)
    cy.elements().remove()
    cy.add(graphToCytoscapeElements(buildGraph(positioned)))

    // Destaque de fonte/destino (visualização, não gesto).
    if (source != null && cy.getElementById(source).nonempty()) {
      cy.getElementById(source).addClass('source')
    }
    if (destination != null && cy.getElementById(destination).nonempty()) {
      cy.getElementById(destination).addClass('destination')
    }

    cy.resize()
    cy.fit(undefined, 40)
  }, [data, source, destination])

  // Pacote + arestas percorridas (§5.3/§5.4). Efeito separado do redesenho:
  // a animação só troca classes, sem re-add nem fit (a vista não "pula").
  useEffect(() => {
    const cy = cyRef.current
    if (!cy) return

    cy.nodes().removeClass('packet')
    cy.edges().removeClass('traversed')

    if (packet != null && cy.getElementById(packet).nonempty()) {
      cy.getElementById(packet).addClass('packet')
    }
    for (const enlace of traversedEnlaces) {
      const edge = cy.getElementById(enlace)
      if (edge.nonempty()) edge.addClass('traversed')
    }
  }, [packet, traversedEnlaces])

  const empty = data.nodes.length === 0

  return (
    <div className="canvas-wrap">
      <div ref={containerRef} className="canvas" />
      {empty && (
        <div className="canvas-overlay">
          <p>{en.canvas.empty}</p>
          <p className="canvas-hint">{en.canvas.hint}</p>
        </div>
      )}
    </div>
  )
}

