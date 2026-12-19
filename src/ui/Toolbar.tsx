import { en } from './i18n/en'

/** Identificadores dos algoritmos (§3). A implementação chega na Fase 3. */
export type AlgorithmId = 'dijkstra' | 'arborescence' | 'maxflow_routing'

const ALGORITHMS: Array<{ id: AlgorithmId; label: string }> = [
  { id: 'dijkstra', label: en.toolbar.algorithms.dijkstra },
  { id: 'arborescence', label: en.toolbar.algorithms.arborescence },
  { id: 'maxflow_routing', label: en.toolbar.algorithms.maxflowRouting },
]

interface ToolbarProps {
  algorithm: AlgorithmId
  onAlgorithmChange: (algorithm: AlgorithmId) => void
}

/**
 * Barra superior (§5.1): nome do produto + seletor de algoritmo.
 * **Sem** botões de modo (removidos no pivô v2 — §5.5).
 */
export function Toolbar({ algorithm, onAlgorithmChange }: ToolbarProps) {
  return (
    <header className="toolbar">
      <h1 className="toolbar-title">{en.app.title}</h1>
      <label className="toolbar-field">
        <span>{en.toolbar.algorithmLabel}</span>
        <select
          value={algorithm}
          onChange={(event) =>
            onAlgorithmChange(event.target.value as AlgorithmId)
          }
        >
          {ALGORITHMS.map(({ id, label }) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </label>
    </header>
  )
}