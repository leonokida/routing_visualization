import { useState, type FormEvent, type ReactNode } from 'react'
import { canonicalEnlaceId, type GraphData } from '../graph/types'
import { TOPOLOGY_PRESETS } from '../graph/presets'
import { en } from './i18n/en'
import type { AlgorithmId } from './Toolbar'

/** Estado da simulação exposto ao painel (§5.3/§5.4). */
export interface SimControls {
  /** Fonte e destino selecionados (Run/Step habilitados). */
  canRun: boolean
  /** Há uma simulação iniciada (Reset habilitado). */
  started: boolean
  /** Traço totalmente reproduzido. */
  finished: boolean
  /** Animação em andamento (botão Run vira Pause). */
  playing: boolean
  /** Resultado: entregou em `dest`? */
  success: boolean
  /** Saltos da rota final (arestas percorridas). */
  hops: number
  /** Rota final (nós, na ordem); vazia enquanto a simulação não termina. */
  route: string[]
}

interface ControlPanelProps {
  data: GraphData
  source: string | null
  destination: string | null
  algorithm: AlgorithmId
  lambda: number
  nodeError: string | null
  edgeError: string | null
  onAddNode: (id: string, label: string) => void
  onRemoveNode: (id: string) => void
  onAddEdge: (from: string, to: string) => void
  onRemoveEdge: (from: string, to: string) => void
  onToggleFailed: (from: string, to: string) => void
  onSourceChange: (id: string | null) => void
  onDestinationChange: (id: string | null) => void
  onLambdaChange: (lambda: number) => void
  onLoadTopology: (presetId: string) => void
  sim: SimControls
  onRun: () => void
  onStep: () => void
  onReset: () => void
}

/**
 * Seção colapsável do painel lateral: `<details>` nativo (acessível, sem
 * estado extra) com o `<summary>` no papel do antigo `<h2>`. As seções do
 * fluxo principal abrem por padrão; as listas longas (nós, enlaces, falhas)
 * ficam recolhíveis para não poluir a aba.
 */
function CollapsibleSection({
  title,
  defaultOpen = false,
  children,
}: {
  title: string
  defaultOpen?: boolean
  children: ReactNode
}) {
  return (
    <details className="panel-section panel-collapsible" open={defaultOpen}>
      <summary>{title}</summary>
      <div className="panel-section-body">{children}</div>
    </details>
  )
}

/**
 * Painel lateral (§5.1/§5.2, pivô v2): **entrada** de dados (topologia,
 * fonte/destino, falhas) + parâmetros do algoritmo + controles de execução
 * (habilitados na Fase 4). Nada de gesto aqui — é a superfície de criação.
 */
export function ControlPanel({
  data,
  source,
  destination,
  algorithm,
  lambda,
  nodeError,
  edgeError,
  onAddNode,
  onRemoveNode,
  onAddEdge,
  onRemoveEdge,
  onToggleFailed,
  onSourceChange,
  onDestinationChange,
  onLambdaChange,
  onLoadTopology,
  sim,
  onRun,
  onStep,
  onReset,
}: ControlPanelProps) {
  const [nodeId, setNodeId] = useState('')
  const [nodeLabel, setNodeLabel] = useState('')
  const [edgeFrom, setEdgeFrom] = useState('')
  const [edgeTo, setEdgeTo] = useState('')

  const nodeIds = data.nodes.map((n) => n.id)
  const failedCount = data.edges.filter((edge) => edge.failed).length
  const canAddEdge = nodeIds.length >= 2

  function submitNode(event: FormEvent) {
    event.preventDefault()
    onAddNode(nodeId.trim(), nodeLabel.trim())
    setNodeId('')
    setNodeLabel('')
  }

  function submitEdge(event: FormEvent) {
    event.preventDefault()
    onAddEdge(edgeFrom, edgeTo)
  }

  return (
    <aside className="panel">
      {/* Material de ajuda do exemplo didático §9 (decisão 9.1): guia
          rápido recolhível — sem walkthrough guiado. */}
      <CollapsibleSection title={en.help.title}>
        <ol className="panel-help-steps">
          {en.help.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <p className="panel-empty">{en.help.example}</p>
      </CollapsibleSection>

      {/* Quick start: topologias prontas carregadas com um clique. */}
      <CollapsibleSection title={en.quickStart.title} defaultOpen>
        <p className="panel-empty">{en.quickStart.hint}</p>
        <div className="panel-presets">
          {TOPOLOGY_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className="panel-preset"
              onClick={() => onLoadTopology(preset.id)}
            >
              <span>{preset.name}</span>
              <small>
                {en.quickStart.counts(preset.data.nodes.length, preset.data.edges.length)}
              </small>
            </button>
          ))}
        </div>
      </CollapsibleSection>

      <CollapsibleSection title={en.graph.title}>
        <h3>{en.graph.nodesHeading}</h3>
        <form className="panel-form" onSubmit={submitNode}>
          <input
            value={nodeId}
            placeholder={en.graph.addNode.idPlaceholder}
            onChange={(event) => setNodeId(event.target.value)}
            aria-label={en.graph.addNode.idPlaceholder}
          />
          <input
            value={nodeLabel}
            placeholder={en.graph.addNode.labelPlaceholder}
            onChange={(event) => setNodeLabel(event.target.value)}
            aria-label={en.graph.addNode.labelPlaceholder}
          />
          <button type="submit">{en.graph.addNode.button}</button>
        </form>
        {nodeError && <p className="panel-error">{nodeError}</p>}
        {data.nodes.length === 0 ? (
          <p className="panel-empty">{en.graph.emptyNodes}</p>
        ) : (
          <ul className="panel-list">
            {data.nodes.map((node) => (
              <li key={node.id}>
                <span>
                  {node.id}
                  {node.label != null && node.label !== node.id
                    ? ` (${node.label})`
                    : ''}
                </span>
                <button
                  type="button"
                  className="panel-remove"
                  onClick={() => onRemoveNode(node.id)}
                >
                  {en.graph.remove}
                </button>
              </li>
            ))}
          </ul>
        )}

        <h3>{en.graph.edgesHeading}</h3>
        {canAddEdge ? (
          <form className="panel-form" onSubmit={submitEdge}>
            <select
              value={edgeFrom}
              onChange={(event) => setEdgeFrom(event.target.value)}
              aria-label={en.graph.addEdge.fromLabel}
            >
              <option value="">{en.graph.addEdge.fromLabel}</option>
              {nodeIds.map((id) => (
                <option key={id} value={id}>
                  {id}
                </option>
              ))}
            </select>
            <select
              value={edgeTo}
              onChange={(event) => setEdgeTo(event.target.value)}
              aria-label={en.graph.addEdge.toLabel}
            >
              <option value="">{en.graph.addEdge.toLabel}</option>
              {nodeIds.map((id) => (
                <option key={id} value={id}>
                  {id}
                </option>
              ))}
            </select>
            <button type="submit">{en.graph.addEdge.button}</button>
          </form>
        ) : (
          <p className="panel-empty">{en.graph.addEdge.hintNeedTwoNodes}</p>
        )}
        {edgeError && <p className="panel-error">{edgeError}</p>}
        {data.edges.length === 0 ? (
          data.nodes.length > 0 && (
            <p className="panel-empty">{en.graph.emptyEdges}</p>
          )
        ) : (
          <ul className="panel-list">
            {data.edges.map((edge) => (
              <li key={canonicalEnlaceId(edge.from, edge.to)}>
                <span>
                  {edge.from} – {edge.to}
                </span>
                <button
                  type="button"
                  className="panel-remove"
                  onClick={() => onRemoveEdge(edge.from, edge.to)}
                >
                  {en.graph.remove}
                </button>
              </li>
            ))}
          </ul>
        )}
      </CollapsibleSection>

      <CollapsibleSection
        title={`${en.routing.sourceLabel} / ${en.routing.destinationLabel}`}
        defaultOpen
      >
        <label className="panel-field">
          <span>{en.routing.sourceLabel}</span>
          <select
            value={source ?? ''}
            onChange={(event) =>
              onSourceChange(event.target.value === '' ? null : event.target.value)
            }
          >
            <option value="">{en.routing.placeholder}</option>
            {nodeIds.map((id) => (
              <option key={id} value={id}>
                {id}
              </option>
            ))}
          </select>
        </label>
        <label className="panel-field">
          <span>{en.routing.destinationLabel}</span>
          <select
            value={destination ?? ''}
            onChange={(event) =>
              onDestinationChange(
                event.target.value === '' ? null : event.target.value,
              )
            }
          >
            <option value="">{en.routing.placeholder}</option>
            {nodeIds.map((id) => (
              <option key={id} value={id}>
                {id}
              </option>
            ))}
          </select>
        </label>
      </CollapsibleSection>

      <CollapsibleSection title={en.failures.title}>
        <p className="panel-summary">
          {failedCount === 0 ? en.failures.none : en.failures.n(failedCount)}
        </p>
        {data.edges.length === 0 ? (
          <p className="panel-empty">{en.failures.empty}</p>
        ) : (
          <ul className="panel-list">
            {data.edges.map((edge) => (
              <li key={canonicalEnlaceId(edge.from, edge.to)}>
                <label className="panel-checkbox">
                  <input
                    type="checkbox"
                    checked={edge.failed}
                    onChange={() => onToggleFailed(edge.from, edge.to)}
                  />
                  <span>
                    {edge.from} – {edge.to}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        )}
      </CollapsibleSection>

      <CollapsibleSection title={en.controlPanel.actions} defaultOpen>
        {algorithm === 'maxflow_routing' && (
          <label className="panel-field">
            <span>{en.controlPanel.lambdaLabel}</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={lambda}
              onChange={(event) => onLambdaChange(Number(event.target.value))}
            />
            <small>{en.controlPanel.lambdaHint}</small>
          </label>
        )}
        <div className="panel-actions">
          {/* Controles de execução (§5.3): Run/Step/Reset + Play/Pause. */}
          <button type="button" disabled={!sim.canRun} onClick={onRun}>
            {sim.playing
              ? en.controlPanel.pause
              : sim.started && !sim.finished
                ? en.controlPanel.play
                : en.controlPanel.run}
          </button>
          <button
            type="button"
            disabled={!sim.canRun || sim.finished}
            onClick={onStep}
          >
            {en.controlPanel.step}
          </button>
          <button type="button" disabled={!sim.started} onClick={onReset}>
            {en.controlPanel.reset}
          </button>
        </div>
        <p className="panel-empty">{en.controlPanel.executionNote}</p>
      </CollapsibleSection>

      <CollapsibleSection title={en.result.title}>
        {source == null || destination == null ? (
          <p className="panel-summary">{en.result.idle}</p>
        ) : (
          <>
            <p className="panel-summary">
              {source} → {destination}
            </p>
            {sim.finished && (
              <p className="panel-summary">
                {sim.success
                  ? en.result.routeSize(sim.hops)
                  : en.result.noRoute}
              </p>
            )}
            {sim.finished && sim.success && sim.route.length > 0 && (
              <p className="panel-summary panel-route">
                {en.result.route(sim.route.join(' → '))}
              </p>
            )}
          </>
        )}
      </CollapsibleSection>
    </aside>
  )
}