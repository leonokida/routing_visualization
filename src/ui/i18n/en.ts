/**
 * Dicionário de tradução da interface (inglês) — §8 da especificação.
 *
 * Centraliza todas as strings visíveis do produto sob chaves
 * `section.component.element` em snake_case. O produto começa
 * inglês-only; para adicionar idiomas, basta um novo arquivo de
 * dicionário consumido da mesma forma.
 */

export const en = {
  app: {
    title: 'Routing Visualization',
    scaffold: 'Scaffold initialized. See docs/fases_desenvolvimento.md.',
  },
  toolbar: {
    algorithmLabel: 'Algorithm',
    modes: {
      draw: 'Draw',
      select: 'Select',
      setSourceDest: 'Set Source/Dest',
      fail: 'Fail',
    },
  },
  controlPanel: {
    parameters: 'Parameters',
    run: 'Run',
    step: 'Step',
    reset: 'Reset',
    pause: 'Pause',
    play: 'Play',
    lambdaLabel: 'Resilience weight (λ)',
    lambdaHint:
      'Higher λ favors capacity/resilience; lower λ favors the shortest path.',
  },
  result: {
    routeSize: (hops: number): string => `Route size: ${hops} hops`,
    noRoute: 'No route to destination',
    idle: 'Select a source and a destination to start',
  },
  edges: {
    failedNone: 'No edges failed',
    failedN: (n: number): string => `${n} edge(s) failed`,
    failHint: 'Click an edge to mark it as failed (click again to restore).',
  },
} as const

export type I18n = typeof en
