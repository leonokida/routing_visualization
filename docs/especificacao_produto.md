# Especificação do Produto — Routing Visualization

> Documento de especificação técnica do produto a ser implementado. Derivado de
> `docs/algoritmos_roteamento.md` (documento de arquitetura). Marca **decisões de
> projeto** onde a doc de origem era ambígua ou dependia da implementação de
> referência em Python (`routing_sim/`), que **não** está neste workspace — este
> documento trabalha a partir apenas da doc disponível.

---

> ## Registro de alteração (v2) — interação por inputs
>
> A forma como o usuário **alimenta** o produto mudou: a **geração da topologia,
> a seleção de fonte/destino e a marcação de falhas deixaram de ser feitas por
> gestos no canvas** (clique/arraste) e passam a ser feitas **por inputs no
> painel** (forms, selects e checkboxes). O **canvas passa a ser apenas
> visualização**: desenha o grafo e exibe as animações do roteamento (pacote) e
> da rota final.
>
> O comportamento dos algoritmos, da simulação (FRR/backtrack) e da animação é
> **inalterado** — só muda *como o usuário alimenta* grafo, fonte/destino e
> falhas.
>
> - **Impedimentos e motivação:** ver §5.5.
> - **Efeito nas fases:** a **Fase 2** (`fases_desenvolvimento.md`) foi
>   reescrita — os quatro modos por gesto (Draw/Select/Set Source-Dest/Fail) são
>   removidos; a Fase 2 passa a entregar o canvas de visualização + os controls
>   de entrada no painel.

---

## 1. Escopo e objetivo

### 1.1 Objetivo
Desenvolver um **simulador web estático** (página roda no navegador, **sem
backend**, deploy como site estático — ex. GitHub Pages / qualquer host estático)
que permite ao usuário **definir um grafo e suas falhas por inputs no painel, e
visualizar** como três algoritmos de roteamento decidem o caminho da fonte ao
destino:

- **Dijkstra** — caminho mais curto
- **Arborescence** — arborescências disjuntas (resiliência por disjunção de arestas)
- **MaxFlowRouting** — balance entre capacidade e custo

O foco é **didático**: tornar visível o *comportamento* de cada algoritmo (o que
o caminho escolhe, por quê, o que acontece quando um enlace falha), não entregar
uma ferramenta de otimização de rede de verdade.

Todo o texto da interface (UI) do produto será em **inglês**. Este documento de
especificação permanece em português.

### 1.2 Público-alvo
- Estudantes e professores de redes / algoritmos de grafos.
- Qualquer pessoa querendo **intuição visual** sobre roteamento resiliente.

Assume-se conhecimento básico de grafos (nó, aresta, peso). A UI explica os
termos, não pressupõe.

### 1.3 Escopo — dentro
- Definição de topologia por **inputs no painel**: criar nós, criar arestas e
  marcar falhas de enlace (`failed`).
- Seleção de fonte/destino por **selects** no painel.
- Seleção do algoritmo e execução da simulação (hop-by-hop com FRR).
- Visualização do resultado: caminho / árvore / fluxo destacado no canvas
  (animação).
- Exibição do tamanho da rota no painel.

### 1.4 Escopo — fora (explícito, nesta versão)
- Backend, banco de dados ou persistência no servidor.
- Salvar/carregar topologias (deixado de fora nesta versão).
- Comparação lado a lado de múltiplos algoritmos na mesma tela.
- Roteamento em rede real / tráfego dinâmico / protocolos de verdade (OSPF etc.).
- Otimização de performance em topologias grandes (foco em clareza; grafos de
  poucas dezenas de nós).

### 1.5 Restrições de deployment (decisão de projeto)
- O produto é um **site estático**: não há servidor nem runtime do lado do
  cliente que exija backend.
- Qualquer dependência (Graphology, Cytoscape.js) deve ser carregável como
  módulo estático (via CDN ou bundle gerado) — sem chamadas a API externa para o
  funcionamento essencial.

---

## 2. Modelo de dados

### 2.1 Tipo de grafo
- **Grafo simples, não direcional no desenho:** sem arestas paralelas, sem self-loops.
- **Direcionalidade interna:** cada enlace é **transformado em duas arestas direcionais** (bidirecional) para os algoritmos.

> **Decisão de projeto 2.1 (direcionalidade):** desenhar como não-direcional; a computação trata cada enlace como **bidirecional** (2 arestas direcionais). *Motivo:* necessário para Arborescence/MaxFlow (que operam sobre grafos direcionais/residuais) e fiel a enlaces reais.

### 2.2 Nó
- `id` — string única, **sincronizada** com o ID no Cytoscape (ver §8).
- `label` — texto exibido; opcional (default = `id`).
- posição `(x, y)` — opcional; se ausente, um layout é executado automaticamente.

### 2.3 Aresta
- extremidades `from`, `to` — ids de nó.
- `weight` — **constante interna = 1**.
- `capacity` — **constante interna = 1**.
- `failed` — bool; **único atributo acessível ao usuário** (além do desenho/topologia).

> **Decisão de projeto 2.2 (pesos unitários):** `weight` e `capacity` são **constantes internas = 1** e **não** são exibidos nem editáveis pela UI. Consequência: a alavanca do usuário é **topologia + falhas**, não pesos. Simplifica os algoritmos sem remover a diferencia comportamental entre eles:
> - Dijkstra → **BFS** (menor nº de saltos);
> - MaxFlowRouting → `mf_score` = nº de caminhos disjuntos por aresta (capacidade unitária), `sp_score` = nº de saltos;
> - Arborescence → conectividade de arestas = nº de arborescências disjuntas.
>
> Enquadramento do produto: *"dada uma topologia e alguns enlaces falhados, como cada algoritmo encontra caminhos resilientes — a resiliência vem da **estrutura do grafo**, não de pesos."*

### 2.4 Representação interna vs. visual
- **Graphology** guarda o grafo (dados + lógica de grafos).
- **Cytoscape** desenha o mesmo grafo (IDs sincronizados — ver §8).
- Cada enlace desenhado (não-direcional) corresponde internamente a **2 arestas direcionais**; a visualização mostra **1 enlace**.

> **Decisão de projeto 2.3 (enlace canônico):** como cada enlace vira 2 arestas
> direcionais internas, toda a camada de dados opera sobre um **id de enlace
> canônico** (não sobre a chave interna da aresta do Graphology). Esse id é
> **simétrico** — `canonicalEnlaceId(a,b) == canonicalEnlaceId(b,a)` — garantindo
> que um enlace tenha um único identificador independente da ordem dos nós. A
> UI, as falhas (`failed`) e a sincronização com o Cytoscape usam esse id.

> **Decisão de projeto 2.4 (extremidades não são atributos da aresta):** no
> Graphology instalado (v0.26), as extremidades `source`/`target` de uma aresta
> **não** ficam armazenadas nos atributos da aresta — são parâmetros separados do
> callback de iteração (`forEachEdge`) e das primitivas (`source(key)`,
> `target(key)`). Por isso a reconstrução de um `GraphData` a partir do Graphology
> lê `source`/`target` desses params (não `attrs.source`/`attrs.target`, que
> seriam `undefined`). Detalhes e armadilhas da API estão documentados em
> `src/graph/README.md` — **ler antes de implementar as fases seguintes**.

---

## 3. Especificações dos algoritmos

Todos seguem a interface comum da doc de origem (§7 do documento de arquitetura):

```
AlgorithmResult {
  nextHops: Map<source, string[]>   // lista ordenada de next-hops (failover)
  index:    Map<source, number>     // cursor atual de failover
  // saídas auxiliares p/ visualização:
  path?: string[]                   // Dijkstra: caminho source→dest
  treeEdges?: [from, to][]          // Arborescence: arestas da árvore
  flowPerEdge?: {from, to, flow}[]  // MaxFlow: fluxo por aresta
}
```

Fonte e destino são **escolhidos pelo usuário** na UI (2 nós). *(decisão de projeto 3.1)*

**Regra de quebra de empate (decisão de projeto 3.2):** com pesos unitários,
empates são a regra. Todas as ordenações são **determinísticas**, quebrando
empates pelo **menor id de nó** (ordem lexicográfica/numérica). Isso mantém a
visualização estável e explicável entre execuções.

### 3.1 Dijkstra (→ BFS)
- Com `weight = 1`, "caminho mais curto" = **menor nº de saltos**.
- Remove `source` do grafo (evita loop pela fonte); para cada vizinho `n`,
  calcula o nº mínimo de saltos `n → dest`; ordena **crescente**; next-hop =
  primeiro vizinho não visitado; `handle_failure` avanca na lista (failover).
- Saída visual: `path` (caminho source→dest destacado).
- Falha: failover para o próximo vizinho classificado.

### 3.2 Arborescence (arborescências disjuntas)
- `c` = **conectividade de arestas global** da topologia (nº mínimo de arestas a
  remover para desconectar o grafo — fiel a `nx.edge_connectivity`). Pré-cálculo
  na **topologia original** (falhas ignoradas; a falha é tratada em runtime pelo
  failover).
- Gera `c` arborescências **disjuntas por aresta**, raizadas em `dest` (algoritmo
  de Tarjan — implementação segue §4.2 da doc de arquitetura).
- Next-hop = sucessor da `source` na arborescência atual; `handle_failure`
  **troca de arborescência** (caminho reserva independente de falhas).
- Resiliência: tolera até `c − 1` falhas trocando de arborescência.
- Saída visual: `treeEdges` (árvore destacada).

### 3.3 MaxFlowRouting (capacidade + custo)
- `sp_score` = nº de saltos (`n → dest`); `mf_score` = fluxo máx. `n → dest`
  (= nº de caminhos disjuntos por aresta, caps unitárias).
- `Γ = λ·MF − (1−λ)·SP`, ordena **decrescente** por Γ. Tabela de ordenação
  **pura** por Γ; o **envio imediato** quando `dest` é vizinho direto é
  verificação de **runtime** do FRR (enlace funcional `r → dest` ⇒ forward
  direto, antes de consultar a tabela).
- **λ (lambda):** slider na UI variando de **0 a 1** (padrão **0.8**). Quanto
  maior λ, mais peso para capacidade/resiliência; λ pequeno privilegia o caminho
  mais curto. Expor o slider tem função didática: mostra o trade-off em tempo real.
  *(decisão de projeto 3.3)*
- Saída visual: `flowPerEdge` (fluxo por aresta; espessura/cor).
- Falha: failover ordenado na lista de next-hops.

---

## 4. Modelo de simulação (FRR + evitação de loops + backtrack)

### 4.1 Interface comum dos algoritmos
- `initial_setup(source, dest, topology)` — pré-calcula a classificação de next-hops (uma vez, para o `dest` fixado).
- `calculate_next_hop(current, dest, topology, visited, failed)` — decide o próximo salto.
- `handle_failure(current, dest)` — avança o estado de failover.

> **Decisão de projeto 4.1:** a classificação de next-hops é feita **para todos os nós** (não só a fonte), pois a simulação passa por vários nós. Pré-computa-se um mapa de distância até `dest` e, para cada nó, sua lista de vizinhos ordenada por essa distância (empate = menor id). *Corrige a ambiguidade do esqueleto da doc de origem, que pré-calculava só para a fonte.*

### 4.2 Loop de execução (hop-by-hop)
```
route = [source]; visited = {source}; current = source
while current != dest:
    candidates = nextHops[current]   // ordenada, com cursor de failover
    avancou = false
    para cada next in candidates (a partir do cursor):
        se next não visitado e enlace current->não falhado:
            route.push(next); visited.add(next); current = next; avancou = true; break
    se não avancou:
        se route tem mais de 1 nó: backtrack (pop; current = último)
        else:  return FALHA  (sem caminho)
return route
```

### 4.3 Falhas (FRR)
- Falhas são **pré-configuradas** pelo usuário (marcar arestas como `failed`) **antes** de rodar. *(decisão de projeto 4.2)*
- A simulação **evita** arestas falhas desde o início, usando a ordem classificada de next-hops:
  - Dijkstra / MaxFlow → failover para o próximo vizinho da lista.
  - Arborescence → troca de arborescência disjunta.
- O resultado mostra a rota que evita as falhas; a resiliência é comparada entre algoritmos (ex.: Dijkstra pode ficar sem caminho onde Arborescence ainda tem).

### 4.4 Backtrack / sem caminho
- Se um ramo leva a um beco-sem-saída (todos os next-hops visitados/falhados), a simulação faz **backtrack** e tenta o próximo ramo (busca uma rota válida).
- Se esgotadas todas as opções: retorna **sem caminho** (destino inacessível dadas as falhas).

### 4.5 Saída da simulação
- `route`: lista de nós source→dest (ou marca de "sem caminho").
- Metadados úteis p/ UI: nº de saltos, conjunto de arestas usadas, falhas contornadas.

---

## 5. Interface (UI/UX)

> Nota: todos os textos/labels da interface serão em **inglês**. Esta seção
> descreve a **funcionalidade e o comportamento**; a tradução final dos textos
> fica para a implementação.

### 5.1 Layout
- **Barra superior:** nome do produto (`Routing Visualization`) e seletor de
  algoritmo (Dijkstra / Arborescence / MaxFlowRouting). **Sem** botões de modo
  (os modos por gesto foram removidos — ver §5.5).
- **Canvas (área central):** grafo desenhado em Cytoscape. Aqui vai **só a
  visualização**: o desenho do grafo (já gerado por input no painel) e as
  animações do roteamento (pacote + rota final). O usuário **não** desenha,
  move, marca fonte/destino ou falhas no canvas.
- **Painel lateral (direita):** controls de **entrada** (geração da topologia,
  fonte/destino, falhas) + parâmetros do algoritmo (ex.: slider de λ no
  MaxFlow) + botões de execução (Run / Step / Reset) + mensagem de resultado
  (ver §5.4).

### 5.2 Entrada de dados pelo painel (topologia, fonte/destino, falhas)
Como o usuário **alimenta** o produto (substitui os antigos modos por gesto, Draw/Select/Set Source-Dest/Fail):

- **Geração da topologia** (no painel, em seção "Graph"/"Topology"):
  - Criar nó: form com `id` (e `label` opcional) + botão *Add node*.
  - Criar enlace: select de duas extremidades (`from`/`to`) + botão *Add edge*.
  - (Opcional) remover nó/estanca: botão de remoção na lista do grafo.
  - Ao gerar/mudar a topologia, o canvas é redesenhado automaticamente (layout
    automático se os nós não tiverem posição).
- **Fonte/destino:** dois **selects** no painel (`Source`, `Destination`)
  preenchidos com a lista de nós. Mudar um altera a simulação na próxima execução.
  *(Substitui o antigo modo "Set Source/Dest".)*
- **Falhas:** lista de arestas do grafo com **checkboxes** `failed` (ou select
  múltiplo de arestas + toggle *Mark failed*). Marcações aplicadas **antes** da
  execução. *(Substitui o antigo modo "Fail".)*
  - Indicação visual da falha: o canvas exibe o enlace falhado com estilo
    diferenciado (ex.: tracejado/vermelho) — isto é **saída de visualização**, não
    gesto.

> **Consequência de layout:** o painel vira a superfície principal de
> *criação* (entrada); o canvas vira a superfície de *exibição* (visualização +
> animação). Ver também §6.2 (módulos) e §5.5 (impedimentos).

> > **Nota de versionamento:** os antigos "modos de interação" (§5.2 da v1:
> > Draw / Select / Set Source/Dest / Fail) foram **removidos** — substituídos
> > pela entrada por input do §5.2 desta versão.

### 5.3 Execução e animação
Botões no painel lateral:

- **Run:** executa o paseo hop-by-hop animado até o destino (ou "sem caminho").
- **Step (Avançar 1 passo):** avança um salto por vez (para inspeção detalhada).
- **Reset:** para a animação e limpa o destaque do resultado.
- (Opcional) **Play/Pause:** pausa/continua a animação em andamento.

Animação: um "pacote" (indicador visual) avança nó a nó, destacando o enlace atual
percorrido. A animação é controlada pelo usuário (Run ou Step), não automática —
reforça o caráter didático de "ver o algoritmo decidir".

### 5.4 Resultado
*(decisão de projeto 5.1 — resultado minimalista: apenas highlight das arestas
percorridas + tamanho da rota; sem painel de métricas elaborado nesta versão.)*

Ao terminar o roteamento:

- **Highlight:** as arestas percorridas na rota final são destacadas no canvas
  (cor/espessura distintas das não-usadas).
- **Tamanho da rota:** texto no painel lateral indicando o nº de saltos, ex.:
  `"Route size: N hops"`.
- Se não há caminho: exibe `"No route to destination"`.

### 5.5 Impedimentos e motivação da mudança (registro v2)
Por que a geração/topologia, fonte/destino e falhas saíram do canvas e foram para
inputs (e por que o canvas continua existindo):

- **O valor do produto é a *animação* do roteamento** (pacote andando nó a nó +
  traçado da rota/árvore/fluxo final). Isso é o "visualizador de roteamento". O
  resto (alimentar grafo/falhas) é *input*, não o foco didático.
- **Gestos no canvas eram frágeis**, não o contrário:
  - O Cytoscape instalado (**v3.35.0**) **removou** os métodos de *picking*
    (`nodeAt`/`edgeAt`/`elementsAt`). Interações dependem de eventos normalizados
    (`tap`, `grab`/`drag`/`free`, `position`, `pan`) **mais** hit-testing manual
    do lado do app contra posições de nós/arestas.
  - Isso torna frágeis gestos como *arrastar para conectar*, *arrastar para
    repositar nós* e *clique em enlace para falhar* (hit-testing de arestas,
    drag-to-connect, seleção manual). Pequenas imprecisões de *hit* quebram a
    experiência.
- **Decisão:** o *movimento do pacote e o traçado da rota* seguem no canvas
  (animados por `cy.animate` + estilização de arestas — straightforward). A
  *criação* do grafo e a *marcação* de falhas/fonte-destino vão para inputs, onde
  são determinísticas e sem fragilidade de hit-testing.
- **Escopo preservado:** o produto continua um *simulador/visualizador de
  roteamento* (tela com grafo + animação), não um *form*. Só muda *como o usuário
  alimenta* o produto. Ver também §1.1/§1.3.

---

## 6. Estrutura e stack técnica

### 6.1 Stack
- **TypeScript** — tipagem estática em todo o código (modelo, algoritmos, simulação, UI).
- **Vite** — build/dev server; empacota dependências (Graphology, Cytoscape.js, React) em um bundle estático.
- **React** — UI/estado (barra superior, painel lateral de entrada, controls de entrada, botões de execução, resultado).
- **Graphology** — modelo de dados do grafo (lógica de grafos).
- **Cytoscape.js** — renderização no canvas (IDs sincronizados com Graphology — ver §2.4/§8).

### 6.2 Organização dos módulos
Espelha a doc de origem (modelo → algoritmos → simulação → interface), traduzido para TS:

- `src/graph/` — modelo de dados:
  - `types.ts` — interfaces de Nó/Aresta (`id`, `label`, posição; `weight`/`capacity` = 1; `failed`).
  - `build.ts` — constrói o Graphology a partir dos dados do usuário; aplica a conversão não-direcional→bidirecional (2 arestas direcionais por enlace).
  - `sync.ts` — sincronização Graphology ↔ Cytoscape (IDs, posições, destaque).
- `src/algorithms/` — os três algoritmos + interface comum (`AlgorithmResult`, `initial_setup`, `calculate_next_hop`, `handle_failure`):
  - `dijkstra.ts` (→ BFS)
  - `arborescence.ts`
  - `maxflow_routing.ts`
  - `common.ts` — interface comum + regra de quebra de empate (menor id).
- `src/simulation/` — `engine.ts`: loop hop-by-hop, FRR, backtrack, manejo de "sem caminho".
- `src/ui/` — React:
  - `App.tsx` — layout (barra superior, canvas, painel lateral).
  - `Canvas.tsx` — Cytoscape: **só desenha o grafo e exibe as animações** (pacote
    + rota final). Sem gestos de criação/seleção/falha.
  - `Toolbar.tsx` — seletor de algoritmo (sem botões de modo).
  - `ControlPanel.tsx` — **controls de entrada**: geração da topologia (add node,
    add edge, remover), selects de Source/Destination, checkboxes de `failed`,
    parâmetros (slider λ), botões Run/Step/Reset e mensagem de resultado.
  - ~~`modes/~~** — **removido**: os modos por gesto (Draw / Set Source-Dest /
    Fail / Select) foram substituídos pelos controls do painel (§5.2).

### 6.3 Contrataques / decisões
- Sem backend; tudo roda no navegador (TypeScript compilado → JS estático).
- Dependências via npm (Vite); deploy como build estático (pasta `dist/`).
- **API do Graphology fixada na v0.26.** O pacote instalado tem API **diferente**
  das versões antigas (ex.: `new Graphology({ type: 'directed' })` — o campo é
  `type`, não `directed: boolean`; `addEdge(source, target, attrs)` com atributos
  no 3º argumento; `mergeNodeAttributes` em vez de `updateNodeAttributes` com
  objeto; `edges().length`/`nodes().length` em vez de `edgeCount()`/`nodeCount()`).
  O contrato completo (nós, arestas, armadilhas) está em `src/graph/README.md` e
  deve ser seguido nas fases de algoritmos/simulação/canvas para evitar retrabalho.

---

## 7. Especificações dos algoritmos (implementação)

> Base: §3, §4, §5 do documento de arquitetura. Os pseudocódigos abaixo são a
> **ide** a reimplementar; no site, o Graphology fornece as primitivas de grafo
> (adjacência, BFS, copia/remocão de nós) e o usuário inter sobre elas.

### 7.1 Dijkstra (→ BFS)
Fonte: doc §3. Com `weight = 1`, "caminho mais curto" = **menor nº de saltos**.

1. Remove `source` do grafo (evita loops pela própria fonte).
2. Para cada vizinho `n`, calcula o nº mínimo de saltos `n → dest` (BFS no
   grafo modificado).
3. Ordena vizinhos **crescente** por essa pontuação.
4. `calculate_next_hop` devolve o primeiro vizinho não visitado da lista;
   `handle_failure` avanca na lista (failover).

> Implementação: usar BFS (não um Dijkstra com heap) pois os pesos são unitários.
> Determinismo: empate (mesmo nº de saltos) → **menor id de nó** (decisão 3.2).

### 7.2 Arborescence (empacotamento de Tarjan)
Fonte: doc §4. Diferente dos outros dois, **não** classifica vizinhos por uma
pontuação única. Pré-calcula um **empacotamento de arborescências disjuntas**:

1. `c` = **conectividade de arestas global** da topologia (nº mínimo de arestas a
   remover para desconectar — fiel a `nx.edge_connectivity`; para o grafo dirigido
   simétrico, mínimo do fluxo máx. caps unitárias sobre todos os pares de nós).
   Pré-cálculo na **topologia original** (falhas ignoradas).
2. Gera `c` arborescências **raizadas em `dest`, disjuntas por aresta** (não
   compartilham arestas) — empacotamento de Tarjan (§4.2 da doc de origem).
3. `calculate_next_hop` devolve o **sucessor** de `source` na arborescência
   atual; `handle_failure` **troca de arborescência** (`arborescence_index++`).

- Resiliência: tolera até `c − 1` falhas trocando de arborescência (as árvores
  não compartilham arestas).
- Determinismo: ordenar candidatos (`[...candidatos].sort()`) — doc §4.3.
- Caso `c = 0` (grafo desconexo): não há arborescência → "sem caminho".

> **Decisão de projeto 7.1 (bloco de construção):** o Graphology **não**
> implementa fluxo máximo. O Edmonds–Karp (BFS para caminhos augmentantes) é o
> bloco de construção para as verificações de Tarjan. Fluxo máx. só é usado
> internamente pela Arborescence (e pelo MaxFlow, §7.3); não é exposto ao usuário.

> **Decisão de projeto 7.2 (versão simplificada opcional):** a doc (§4.5) propõe
> um MVP alternativo — árvore de caminhos mais curtos raizada em `source` derivada
> do `prev[]` do Dijkstra. É visualmente limpa, mas **não** desliza entre caminhos
> disjuntos em caso de falha. Mantê-la só como protótipo; a implementação final
> segue o empacotamento de Tarjan. Se adotada como MVP, a resiliência por disjunção
> **não** será demonstrada.

### 7.3 MaxFlowRouting (capacidade + caminho mais curto)
Fonte: doc §5. Roteamento híbrido que combina fluxo máximo e caminho mais curto.

1. Remove `source` do grafo (evita loops).
2. Para cada vizinho `n`:
   - `sp_score` = nº de saltos `n → dest` (caminho mais curto).
   - `mf_score` = fluxo máx. `n → dest` (= nº de caminhos disjuntos por aresta,
     caps unitárias).
3. Combina: `Γ = λ·MF − (1−λ)·SP`, ordena **decrescente** por Γ.
4. `calculate_next_hop` devolve o primeiro vizinho não visitado; `handle_failure`
   avanca na lista (failover).
5. **Envio imediato (runtime, FRR):** em cada roteador `r`, se existir enlace
   funcional `r → dest`, encaminha direto **antes** de consultar a tabela —
   Γ(dest) = 0 e a ordenação pura por Γ deixaria o enlace direto atrás de
   vizinhos com capacidade. Verificação comum aos três algoritmos.

- **λ:** slider 0..1 (padrão 0.8) — decisão 3.3.
- Falha: failover ordenado na lista de next-hops.
- Saída visual: `flowPerEdge` (fluxo por aresta; espessura/cor).

> Implementação: Edmonds–Karp (BFS para caminhos augmentantes) como bloco de
> construção (§7.1). O pré-cálculo (conectividade, distâncias, fluxo máximo) usa a
> **topologia original** — falhas são ignoradas; no runtime, a falha é tratada pelo
> failover (§4.3), não removendo capacidade.

### 7.4 Falhas e complexidade (resumo)

| Algoritmo | Falha (FRR) | Resiliência | Próxima sub-rotina |
|---|---|---|---|
| Dijkstra | avanca na lista | failover simples | BFS (nº de saltos) |
| Arborescence | troca de arborescência | até `c − 1` falhas (disjuntas) | fluxo máx. + Tarjan |
| MaxFlowRouting | avanca na lista | failover ordenado | fluxo máx. + BFS |

---

## 8. Internacionalização (i18n)

### 8.1 Regra
- **Todo o texto visível na interface do produto é em inglês.**
- Este documento (e a conversa com o usuário) permanecem em português.

### 8.2 Abordagem técnica
- Centralizar todas as strings da UI num dicionário de tradução (ex. `src/ui/i18n/en.ts`), indexado por chave. Nenhum texto "hardcodado" espalhado pelos componentes.
- O produto começa **inglês-only** (não há demanda de PT nesta versão). A estrutura fica preparada para adicionar idiomas depois (basta um novo arquivo de dicionário).
- Chaves seguem convenção `section.component.element` em `snake_case` (ex. `toolbar.algorithm.maxflow`).

### 8.3 Glossário de chaves de UI (inglês) — referência de implementação

**Barra superior**
- Product name: `Routing Visualization`
- `Algorithm` (label do seletor): Dijkstra / Arborescence / MaxFlowRouting

**Painel lateral — entrada (topologia)**
- Section: `Graph` / `Topology`
- Add node: `Add node` (fields `Id`, optional `Label`)
- Add edge: `Add edge` (selects `From`, `To`)
- Remove: `Remove`
- Source: `Source`; Destination: `Destination`
- Failures: `Failures` — per-edge checkbox label `Failed`; summary `No edges failed` / `N edge(s) failed`

**Painel lateral — execução**
- Parameters: `Parameters`
- Slider: `Resilience weight (λ)` — subtitle `Higher λ favors capacity/resilience; lower λ favors the shortest path`
- Buttons: `Run`, `Step`, `Reset` (optional `Pause` / `Play`)

**Resultado**
- Success: `Route size: N hops` (N = integer)
- Failure: `No route to destination`

**Dicas / estado**
- `Select a source and a destination to start`
- Canvas hint (visualização apenas): `Graph is drawn and animated on the canvas — build it from the panel`

> **Decisão de projeto 8.1 (inglês-only, estrutura pronta):** não implementar troca de idioma nesta versão, mas o dicionário central (§8.2) permite adicionar idiomas sem tocar na lógica. *Motivo:* mantém o escopo fechado e evita sobre-especificar uma feature não demandada.

---

## 9. Caso de uso didático (exemplo end-to-end)

Fluxo completo demonstrando o valor didático do produto. Exemplo com **Arborescence** (o caso onde a resiliência por disjunção é mais visível).

1. **Gerar topologia (painel):** na seção `Graph`, o usuário cria 6 nós e liga formando duas caminhos independentes entre A (source) e F (dest) por inputs `Add edge`, ex.:
   - Caminho superior: `A–B–F`
   - Caminho inferior: `A–D–F`
   - Um enlace cruzado opcional `B–D` (para tornar os caminhos *não* disjuntos).
   - O canvas redesenha o grafo automaticamente.
2. **Fonte/destino (painel):** nos selects `Source`/`Destination`, escolhe `A` e `F`.
3. **Configurar falha (painel):** na seção `Failures`, marca a aresta `A–B` (checkbox `Failed`). O canvas exibe o enlace com estilo de falha.
4. **Rodar:** no painel lateral, seleciona `Arborescence` e clica `Run`.
5. **Resultado esperado:**
   - O pacote não usa `A–B` (falhada); o algoritmo, ao trocar de arborescência, encontra a reserva disjunta `A–D–F`.
   - Canvas: arestas da rota `A→D→F` destacadas; `A–B` permanece com estilo de falha.
   - Painel: `Route size: 2 hops`.
6. **Explorando a resiliência (didática):**
   - Com `Dijkstra`, a mesma falha em `A–B` forçaria failover para `A–D` (também chega, mas sem garantia de disjunção se os caminhos compartilhassem arestas).
   - Se o usuário marcar **duas** falhas em arestas que cortam *todas* as reservas de um algoritmo mas não de outro, a diferença de resiliência fica visível: um retorna `No route to destination`, o outro ainda tem caminho.

Este fluxo ilustra o enquadramento do produto (§2.2): *a resiliência vem da estrutura do grafo*, e cada algoritmo responde diferentemente às mesmas falhas.

> **Decisão de projeto 9.1 (exemplo na UI):** o texto do §9 é material da documentação/ajuda do produto (tooltip ou painel "How to try"), não um walkthrough guiado obrigatório. *Motivo:* preserva liberdade de exploração (o produto é uma tela em branco) enquanto entrega o ponto didático.

---

## 10. Critérios de aceitação e glossário

### 10.1 Critérios de aceitação

**Estrutura / dados**
- [ ] O usuário cria nós e arestas, move a topologia (layout automático) e remove nós/arestas **por inputs no painel** (Add node / Add edge / Remove), não por desenho no canvas.
- [ ] Cada enlace desenhado corresponde internamente arestas bidirecionais (2 direcionais) para os algoritmos.
- [ ] Não são permitidas arestas paralelas nem self-loops (a UI impede ou ignora).
- [ ] `weight`/`capacity` não são exibidos nem editáveis.

**Algoritmos**
- [ ] Dijkstra escolhe o caminho com menor nº de saltos (empate → menor id de nó).
- [ ] Arborescence gera arborescências disjuntas por aresta e troca de arborescência em caso de falha.
- [ ] MaxFlowRouting ordena vizinhos por `Γ = λ·MF − (1−λ)·SP`; o slider λ altera a escolha em tempo real.
- [ ] Todos são determinísticos entre execuções (mesma topologia/falhas → mesma rota).

**Simulação / falhas**
- [ ] Falhas são configuradas antes da execução (pré-configuradas); a simulação evita arestas falhadas.
- [ ] Failover (FRR) funciona: Dijkstra/MaxFlow avançam na lista de next-hops; Arborescence troca de arborescência.
- [ ] Backtrack ocorre quando um ramo leva a beco-sem-saída.
- [ ] Quando não há caminho, o produto exibe `No route to destination`.

**Interface / UX**
- [ ] Topologia, fonte/destino e falhas são **definidas por inputs no painel** (forms/selects/checkboxes), não por gestos no canvas.
- [ ] O canvas exibe **só** o desenho do grafo e as animações do roteamento (pacote + rota final).
- [ ] Run / Step / Reset controlam a animação hop-by-hop.
- [ ] Resultado: highlight das arestas percorridas no canvas + texto `Route size: N hops` no painel.
- [ ] Todos os textos da UI estão em inglês.

**Técnico**
- [ ] O build é um site estático (pasta `dist/`) que roda sem backend.
- [ ] Graphology ↔ Cytoscape sincronizam IDs, posições e destaque.

### 10.2 Glossário

- **Enlace (link):** conexão desenhada entre dois nós (não-direcional na tela; bidirecional internamente).
- **Aresta (edge/arc):** sentido direcional do enlace. Cada enlace = 2 arestas direcionais.
- **Next-hop:** próximo nó escolhido a partir de um nó corrente.
- **FRR (Fast Reroute):** mecanismo de failover rápido — troca imediata para uma reserva pré-calculada quando um enlace falha.
- **Disjunção de arestas:** dois caminhos que não compartilham nenhuma aresta (resiliência estrutural).
- **Arborescência:** árvore direcionada raizada num destino; aqui, disjunta por aresta com outras arborescências.
- **mf_score:** pontuação de fluxo máx. de um nó até o destino (nº de caminhos disjuntos por aresta).
- **sp_score:** pontuação de caminho mais curto (nº de saltos) de um nó até o destino.
- **λ (lambda):** parâmetro de trade-off 0..1; maior → capacidade/resiliência, menor → caminho mais curto.
- **Failover:** mudança para o próximo caminho/vizinho quando o atual falha.
- **Backtrack:** recuo na busca quando um ramo não leva ao destino.
- **Sem caminho / No route:** estado em que o destino não é alcançável dadas a topologia e as falhas.
- **Decisão de projeto:** marcação no documento onde a doc de origem era ambígua; assume-se a interpretação mais razoável e sinaliza-se para revisão do usuário.

---

*Fim da especificação.*
