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
      {/* Escolha do algoritmo em destaque: pills segmentadas (radio nativo
          invisível — a pill é o alvo; um clique, sem dropdown). */}
      <div className="toolbar-field">
        <span id="toolbar-algorithm-label">{en.toolbar.algorithmLabel}</span>
        <div
          className="toolbar-algorithms"
          role="radiogroup"
          aria-labelledby="toolbar-algorithm-label"
        >
          {ALGORITHMS.map(({ id, label }) => (
            <label
              key={id}
              className={`toolbar-algorithm${algorithm === id ? ' active' : ''}`}
            >
              <input
                type="radio"
                name="algorithm"
                checked={algorithm === id}
                onChange={() => onAlgorithmChange(id)}
              />
              {label}
            </label>
          ))}
        </div>
      </div>
    </header>
  )
}