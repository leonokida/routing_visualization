# src/algorithms

Os três algoritmos de roteamento + interface comum.
Conforme §3, §4.1 e §7 da `../../docs/especificacao_produto.md`.

Arquivos:

- `common.ts` — interface comum (`AlgorithmResult`, `initial_setup`,
  `calculate_next_hop`, `handle_failure`) + regra de quebra de empate (menor id).
- `dijkstra.ts` — Dijkstra → BFS (menor nº de saltos).
- `arborescence.ts` — arborescências disjuntas por aresta raizadas em `dest`
  (empacotamento de Tarjan com fluxo máx. por par de nós), invertidas para apontar
  rumo ao `dest`. Pré-cálculo na topologia original (falhas ignoradas; failover em runtime).
- `maxflow_routing.ts` — `Γ = λ·MF − (1−λ)·SP`; slider λ.
- `flow.ts` (auxiliar) — Edmonds–Karp (bloco de construção de fluxo máx.).

Estado: **implementado e testado** (`algorithms.test.ts`, 33 testes).
