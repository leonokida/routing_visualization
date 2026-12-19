# src/simulation

Motor da simulação hop-by-hop, FRR, backtrack e manejo de "sem caminho".
Conforme §4 e §6.2 da `../../especificacao_produto.md`.

Arquivos:

- `engine.ts` — loop de execução (§4.2), failover (FRR), backtrack,
  evitação de arestas falhadas e retorno "sem caminho".
- `state.ts` (auxiliar) — estado da simulação (rota, visited, cursor de failover).

Estado: **implementado na Fase 4** (43/43 testes; verificado no navegador).
