# src/algorithms

Os três algoritmos de roteamento + interface comum.
Conforme §3, §4.1 e §6.2 da `../../especificacao_produto.md`.

Arquivos:

- `common.ts` — interface comum (`AlgorithmResult`, `initial_setup`,
  `calculate_next_hop`, `handle_failure`) + regra de quebra de empate (menor id).
- `dijkstra.ts` — Dijkstra → BFS (menor nº de saltos).
- `arborescence.ts` — arborescências disjuntas por aresta (fluxo máx. + Tarjan).
- `maxflow_routing.ts` — `Γ = λ·MF − (1−λ)·SP`; slider λ.
- `flow.ts` (auxiliar) — Edmonds–Karp (bloco de construção de fluxo máx.).

Estado: **a preencher na Fase 3**.
