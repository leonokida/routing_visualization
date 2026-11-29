# Fases de Desenvolvimento — Routing Visualization

> Plano de desenvolvimento do simulador web estático. Derivado da
> `especificacao_produto.md` e dos critérios de aceitação da §10. Cada fase
> entrega algo funcional e verificável pelos seus critérios.

Stack: **TypeScript + Vite + React + Graphology + Cytoscape.js**. Sem backend.

---

## Fase 0 — Base e infraestrutura

Scaffold do projeto, dependências e estrutura de módulos (§6.2 da especificação).

- [ ] Projeto Vite + React + TS sobe (`npm run dev`).
- [ ] Dependências instaladas: `graphology`, `cytoscape`.
- [ ] Dicionário i18n inicial (`src/ui/i18n/en.ts`) no ar.
- [ ] Estrutura `src/graph/`, `src/algorithms/`, `src/simulation/`, `src/ui/` criada.
- [ ] Build estático gera `dist/` (`npm run build`).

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

## Fase 2 — Canvas e modos de interação (Cytoscape)

`Canvas.tsx`, `Toolbar.tsx`, `ControlPanel.tsx`, `modes/`.

- [ ] Modo **Draw**: cria nó (clique) e enlace (arrastar).
- [ ] Modo **Select**: arrastar para mover nós.
- [ ] Modo **Set Source/Dest**: 1º clique = source, 2º = dest, com cores distintas.
- [ ] Modo **Fail**: clicar em enlace alterna falha, com estilo diferenciado.
- [ ] Um modo ativo por vez.

---

## Fase 3 — Algoritmos

`common.ts` + `dijkstra.ts`, `arborescence.ts`, `maxflow_routing.ts`.

- [ ] Dijkstra → BFS: menor nº de saltos; empate → menor id.
- [ ] Arborescence: `c` arborescências disjuntas por aresta (Edmonds–Karp + Tarjan).
- [ ] MaxFlowRouting: ordena por `Γ = λ·MF − (1−λ)·SP`; slider λ 0..1 altera a escolha em tempo real.
- [ ] Todos determinísticos (mesma topologia/falhas → mesma saída).

---

## Fase 4 — Simulação (engine + animação)

`simulation/engine.ts` + controls Run/Step/Reset.

- [ ] Loop hop-by-hop com `visited`.
- [ ] FRR: Dijkstra/MaxFlow avançam na lista de next-hops; Arborescence troca de arborescência.
- [ ] Evita arestas falhadas desde o início.
- [ ] Backtrack em beco-sem-saída.
- [ ] Animação do "pacote" avança nó a nó (Run/Step); Reset limpa o destaque.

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
