import { useEffect, useMemo, useState } from 'react'
import { buildGraph } from './graph/build'
import { TOPOLOGY_PRESETS } from './graph/presets'
import { buildAdjacency } from './algorithms/common'
import { dijkstraSetup } from './algorithms/dijkstra'
import { arborescenceSetup } from './algorithms/arborescence'
import { maxflowRoutingSetup } from './algorithms/maxflow_routing'
import { runSimulation, type SimOutcome } from './simulation/engine'
import { currentNode, isFinished, replayRoute, traversedEnlaces } from './simulation/state'
import { canonicalEnlaceId, type GraphData, type NodePosition } from './graph/types'
import { Canvas } from './ui/Canvas'
import { ControlPanel } from './ui/ControlPanel'
import { Toolbar, type AlgorithmId } from './ui/Toolbar'
import { en } from './ui/i18n/en'

/** Intervalo entre passos da animação (ms). */
const ANIMATION_MS = 350

/**
 * Estado da aplicação (Fases 2 + 4): o grafo do usuário + seleção de
 * algoritmo + simulação (Run/Step/Reset, §5.3). Fonte de verdade é o
 * `GraphData` (modelo da Fase 1); o Graphology é derivado na renderização.
 *
 * A simulação é um traço determinístico produzido pelo engine; a UI controla
 * a reprodução (`pos` = passos reproduzidos). Qualquer mudança de entrada
 * (grafo, algoritmo, fonte/destino, λ) invalida a simulação.
 */
export function App() {
  const [data, setData] = useState<GraphData>({ nodes: [], edges: [] })
  // Posições dos nós arrastados no canvas (estado de vista — §2.2: posição é
  // opcional). Fica fora de `data` de propósito: arrastar um nó não muda a
  // topologia, logo não invalida a simulação.
  const [positions, setPositions] = useState<Record<string, NodePosition>>({})
  const [algorithm, setAlgorithm] = useState<AlgorithmId>('maxflow_routing')
  const [source, setSource] = useState<string | null>(null)
  const [destination, setDestination] = useState<string | null>(null)
  const [lambda, setLambda] = useState(0.8)
  const [nodeError, setNodeError] = useState<string | null>(null)
  const [edgeError, setEdgeError] = useState<string | null>(null)

  // Estado da simulação (Fase 4).
  const [outcome, setOutcome] = useState<SimOutcome | null>(null)
  const [pos, setPos] = useState(0)
  const [playing, setPlaying] = useState(false)

  const graph = useMemo(() => buildGraph(data), [data])

  // Invalidação: qualquer mudança de entrada limpa a simulação (§5.3).
  useEffect(() => {
    setOutcome(null)
    setPos(0)
    setPlaying(false)
  }, [data, algorithm, source, destination, lambda])

  // Animação: avança um passo por vez enquanto "playing" (§5.3).
  useEffect(() => {
    if (!playing || outcome == null) return
    if (pos >= outcome.steps.length) {
      setPlaying(false)
      return
    }
    const id = setTimeout(
      () => setPos((p) => Math.min(p + 1, outcome.steps.length)),
      ANIMATION_MS,
    )
    return () => clearTimeout(id)
  }, [playing, outcome, pos])

  function addNode(id: string, label: string) {
    if (id === '') {
      setNodeError(en.graph.addNode.errorEmptyId)
      return
    }
    if (data.nodes.some((node) => node.id === id)) {
      setNodeError(en.graph.addNode.errorDuplicateId)
      return
    }
    setNodeError(null)
    setData((prev) => ({
      ...prev,
      nodes: [...prev.nodes, { id, ...(label !== '' ? { label } : {}) }],
    }))
  }

  function removeNode(id: string) {
    setData((prev) => ({
      nodes: prev.nodes.filter((node) => node.id !== id),
      edges: prev.edges.filter(
        (edge) => edge.from !== id && edge.to !== id,
      ),
    }))
    setPositions((prev) => {
      const next = { ...prev }
      delete next[id]
      return next
    })
    if (source === id) setSource(null)
    if (destination === id) setDestination(null)
  }

  function addEdge(from: string, to: string) {
    if (from === '' || to === '') {
      setEdgeError(en.graph.addEdge.hintNeedTwoNodes)
      return
    }
    if (from === to) {
      setEdgeError(en.graph.addEdge.errorSelfLoop)
      return
    }
    const enlace = canonicalEnlaceId(from, to)
    if (data.edges.some((edge) => canonicalEnlaceId(edge.from, edge.to) === enlace)) {
      setEdgeError(en.graph.addEdge.errorDuplicate)
      return
    }
    setEdgeError(null)
    setData((prev) => ({ ...prev, edges: [...prev.edges, { from, to, failed: false }] }))
  }

  function removeEdge(from: string, to: string) {
    const enlace = canonicalEnlaceId(from, to)
    setData((prev) => ({
      ...prev,
      edges: prev.edges.filter(
        (edge) => canonicalEnlaceId(edge.from, edge.to) !== enlace,
      ),
    }))
  }

  function toggleFailed(from: string, to: string) {
    const enlace = canonicalEnlaceId(from, to)
    setData((prev) => ({
      ...prev,
      edges: prev.edges.map((edge) =>
        canonicalEnlaceId(edge.from, edge.to) === enlace
          ? { ...edge, failed: !edge.failed }
          : edge,
      ),
    }))
  }

  /**
   * Quick start: troca o grafo atual por uma topologia pronta. Posições
   * arrastadas e fonte/destino não valem para outro grafo, então são limpos.
   */
  function loadTopology(presetId: string) {
    const preset = TOPOLOGY_PRESETS.find((item) => item.id === presetId)
    if (preset == null) return
    setData(preset.data)
    setPositions({})
    setSource(null)
    setDestination(null)
    setNodeError(null)
    setEdgeError(null)
  }

  /** Pré-computa o algoritmo e roda o engine (traço completo). */
  function computeOutcome(): SimOutcome | null {
    if (source == null || destination == null) return null
    const result =
      algorithm === 'arborescence'
        ? arborescenceSetup(graph, source, destination)
        : algorithm === 'maxflow_routing'
          ? maxflowRoutingSetup(graph, source, destination, lambda)
          : dijkstraSetup(graph, source, destination)
    return runSimulation(result, buildAdjacency(graph), source, destination, algorithm)
  }

  /** Run: inicia/reinicia a animação; vira Pause quando tocando. */
  function handleRun() {
    if (source == null || destination == null) return
    if (playing) {
      setPlaying(false)
      return
    }
    if (outcome == null) {
      setOutcome(computeOutcome())
      setPos(0)
      setPlaying(true)
      return
    }
    if (isFinished(outcome, pos)) {
      setPos(0) // replay do mesmo traço
    }
    setPlaying(true)
  }

  /** Step: pausa a animação e avança exatamente um passo. */
  function handleStep() {
    if (source == null || destination == null) return
    setPlaying(false)
    if (outcome == null) {
      setOutcome(computeOutcome())
      setPos(1)
      return
    }
    if (isFinished(outcome, pos)) return
    setPos((p) => Math.min(p + 1, outcome.steps.length))
  }

  /** Reset: para a animação e limpa o destaque (§5.3). */
  function handleReset() {
    setPlaying(false)
    setOutcome(null)
    setPos(0)
  }

  /** Persiste a posição de um nó arrastado no canvas (dragfree). */
  function handleNodePosition(id: string, position: NodePosition) {
    setPositions((prev) => ({ ...prev, [id]: position }))
  }

  const canRun = source != null && destination != null
  const finished = outcome != null && isFinished(outcome, pos)
  // Derivações memoizadas: o efeito do Canvas só roda quando (outcome, pos) mudam.
  const route = useMemo(
    () => (outcome != null ? replayRoute(outcome, pos) : []),
    [outcome, pos],
  )
  const packet = outcome != null ? currentNode(outcome, pos) : null
  const traversed = useMemo(
    () => (outcome != null ? traversedEnlaces(outcome, pos) : []),
    [outcome, pos],
  )

  return (
    <div className="app">
      <Toolbar algorithm={algorithm} onAlgorithmChange={setAlgorithm} />
      <main className="app-main">
        <Canvas
          data={data}
          source={source}
          destination={destination}
          packet={packet}
          traversedEnlaces={traversed}
          positions={positions}
          onNodePosition={handleNodePosition}
        />
        <ControlPanel
          data={data}
          source={source}
          destination={destination}
          algorithm={algorithm}
          lambda={lambda}
          nodeError={nodeError}
          edgeError={edgeError}
          onAddNode={addNode}
          onRemoveNode={removeNode}
          onAddEdge={addEdge}
          onRemoveEdge={removeEdge}
          onToggleFailed={toggleFailed}
          onSourceChange={setSource}
          onDestinationChange={setDestination}
          onLambdaChange={setLambda}
          onLoadTopology={loadTopology}
          sim={{
            canRun,
            started: outcome != null,
            finished,
            playing,
            success: outcome?.success ?? false,
            hops: Math.max(route.length - 1, 0),
            route: finished ? route : [],
          }}
          onRun={handleRun}
          onStep={handleStep}
          onReset={handleReset}
        />
      </main>
    </div>
  )
}
