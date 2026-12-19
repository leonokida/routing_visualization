import { useState } from 'react'
import { canonicalEnlaceId, type GraphData } from './graph/types'
import { Canvas } from './ui/Canvas'
import { ControlPanel } from './ui/ControlPanel'
import { Toolbar, type AlgorithmId } from './ui/Toolbar'
import { en } from './ui/i18n/en'

/**
 * Estado da aplicação (Fase 2): o grafo do usuário + seleção de algoritmo.
 * Fonte de verdade é o `GraphData` (modelo da Fase 1); o Graphology é
 * derivado na renderização do canvas (§6.2).
 */
export function App() {
  const [data, setData] = useState<GraphData>({ nodes: [], edges: [] })
  const [algorithm, setAlgorithm] = useState<AlgorithmId>('dijkstra')
  const [source, setSource] = useState<string | null>(null)
  const [destination, setDestination] = useState<string | null>(null)
  const [lambda, setLambda] = useState(0.8)
  const [nodeError, setNodeError] = useState<string | null>(null)
  const [edgeError, setEdgeError] = useState<string | null>(null)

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

  return (
    <div className="app">
      <Toolbar algorithm={algorithm} onAlgorithmChange={setAlgorithm} />
      <main className="app-main">
        <Canvas data={data} source={source} destination={destination} />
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
        />
      </main>
    </div>
  )
}