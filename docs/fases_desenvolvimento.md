# Fases de Desenvolvimento — Routing Visualization

> Plano de desenvolvimento do simulador web estático. Derivado da
> `especificacao_produto.md` e dos critérios de aceitação da §10. Cada fase
> entrega algo funcional e verificável pelos seus critérios.

Stack: **TypeScript + Vite + React + Graphology + Cytoscape.js**. Sem backend.

---

## Fase 0 — Base e infraestrutura

Scaffold do projeto, dependências e estrutura de módulos (§6.2 da especificação).

- [x] Projeto Vite + React + TS sobe (`npm run dev`).
- [x] Dependências instaladas: `graphology`, `cytoscape`.
- [x] Dicionário i18n inicial (`src/ui/i18n/en.ts`) no ar.
- [x] Estrutura `src/graph/`, `src/algorithms/`, `src/simulation/`, `src/ui/` criada.
- [x] Build estático gera `dist/` (`npm run build`).

---

## Fase 1 — Modelo de dados (Graphology)

`types.ts`, `build.ts`, `sync.ts`.

- [x] Nós/arestas tipados; `weight`/`capacity` = 1 (não expostos).
- [x] 1 enlace → 2 arestas direcionais internas.
- [x] Sem arestas paralelas nem self-loops (UI impede/ignora).
- [x] Graphology ↔ Cytoscape sincronizam ID, posição e `failed`.
- [x] Enlace canônico (id simétrico) como identificador único de enlace.
- [x] Suite de testes `graph.test.ts` (13 testes) — passa.
- [x] Build (`tsc -b && vite build`) limpo.

> **Nota para as fases seguintes:** a API do Graphology foi fixada na **v0.26**
> (ver §6.3 da especificação e o contrato completo em `src/graph/README.md`). As
> fases 3–6 reutilizam `build.ts`/`sync.ts`/`types.ts` e **não** devem reimplementar
> a construção do grafo nem a sincronização — devem seguir o mesmo contrato de API
> (extremidades via callback de iteração, `mergeNodeAttributes`, `edges().length`,
> etc.).

---

## Fase 2 — Canvas (visualização) + controls de entrada (painel)

`Canvas.tsx`, `Toolbar.tsx`, `ControlPanel.tsx`. ~~`modes/~~ removido (ver §5.2/§5.5 da especificação).

> **Pivô (registro v2):** geração de topologia, fonte/destino e falhas saem dos
> **gestos no canvas** e vão para **inputs no painel**. O canvas passa a ser
> **só visualização** (desenho do grafo + animações do roteamento). O
> comportamento dos algoritmos/simulação/animação é **inalterado**.

- [x] **Canvas (`Canvas.tsx`):** desenha o grafo (via Graphology↔Cytoscape, §8) e **só** exibe animações (pacote + rota final). Sem gestos de criação/seleção/falha.
- [x] **Painel de entrada (`ControlPanel.tsx`, seção "Graph"/"Topology"):** `Add node` (id + label opcional), `Add edge` (select `From`/`To`), `Remove`; ao gerar/mudar, o canvas redesenha (layout automático).
- [x] **Fonte/destino (painel):** selects `Source`/`Destination` preenchidos com a lista de nós.
- [x] **Falhas (painel):** lista de arestas com checkboxes `failed` (aplicadas antes da execução); o canvas exibe o enlace falhado com estilo diferenciado (saída de visualização).
- [x] **Barra superior (`Toolbar.tsx`):** seletor de algoritmo **sem** botões de modo.
- [x] Sem hit-testing manual de nós/arestas no canvas (o impedimento do §5.5 deixa de existir para a criação/seleção).

---

## Fase 3 — Algoritmos

`common.ts` + `dijkstra.ts`, `arborescence.ts`, `maxflow_routing.ts`.

- [x] Dijkstra → BFS: menor nº de saltos; empate → menor id.
- [x] Arborescence: `c` arborescências disjuntas por aresta (Edmonds–Karp + Tarjan).
- [x] MaxFlowRouting: ordena por `Γ = λ·MF − (1−λ)·SP`; slider λ 0..1 altera a escolha em tempo real.
- [x] Todos determinísticos (mesma topologia/falhas → mesma saída).

---

## Fase 4 — Simulação (engine + animação)

`simulation/engine.ts` + controls Run/Step/Reset.

- [x] Loop hop-by-hop com `visited`.
- [x] FRR: Dijkstra/MaxFlow avançam na lista de next-hops; Arborescence troca de arborescência.
- [x] Evita arestas falhadas desde o início.
- [x] Backtrack em beco-sem-saída.
- [x] Animação do "pacote" avança nó a nó (Run/Step); Reset limpa o destaque.

---

## Fase 5 — Resultado e UX

Highlight + mensagens no painel lateral.

- [ ] Arestas da rota destacadas no canvas.
- [ ] Texto `Route size: N hops`.
- [ ] `No route to destination` quando inacessível.
- [ ] Resultado minimalista (sem painel de métricas elaborados).

---

## Fase 6 — Deploy e polimento final

- [ ] Site roda só com `dist/` (sem backend).
- [ ] Deploy em host estático funciona.
- [ ] Material didático (§9 da especificação) disponível como ajuda/tooltip.
- [ ] Todos os itens do checklist de aceitação (§10) passam.

---

*Documento complementar a `especificacao_produto.md`.*
