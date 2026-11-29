import { en } from './ui/i18n/en'

/**
 * Placeholder da Fase 0.
 *
 * Renderiza um ponto de verificação simples para confirmar que o stack
 * (Vite + React + TS + i18n centralizado) está funcionando. As Fases 1+
 * preencherão a interface real aqui.
 */
export function App() {
  return (
    <main style={{ padding: '2rem', maxWidth: '48rem', margin: '0 auto' }}>
      <h1>{en.app.title}</h1>
      <p>{en.app.scaffold}</p>
      <ul>
        <li>Algorithm selector: {en.toolbar.algorithmLabel}</li>
        <li>Modes: {Object.values(en.toolbar.modes).join(', ')}</li>
        <li>Result (idle): {en.result.idle}</li>
      </ul>
    </main>
  )
}
