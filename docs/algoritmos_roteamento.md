# Algoritmos de Roteamento — Documento de Arquitetura

Este documento descreve os três algoritmos de roteamento do simulador
(Dijkstra, Arborescence e MaxFlowRouting), o modelo de simulação em que eles
operam e uma proposta de implementação simplificada em JavaScript.

O objetivo é servir de **base para reimplementar cada algoritmo em JavaScript**
num site, em que o usuário desenha o grafo, configura falhas e visualiza o
roteamento. Por isso, os pseudocódigos abaixo são propositalmente simples
(estruturas de dados básicas: `Map`, `Array`, um heap pequeno), focados em
clareza e visualização, não em performance.

> Observação: a implementação de referência (Python, em `routing_sim/`) usa
> `networkx` e uma simulação baseada em pacotes com FRR (*Fast Reroute*). Este
> documento traduz a **ideia** de cada algoritmo para uma forma independente de
> biblioteca, pronta para rodar no navegador.
>
> A implementação web visa usar o stack **Cytoscape.js + Graphology**: o
> **Graphology** como modelo de dados e lógica de grafos (a "cabeça") e o
> **Cytoscape.js** como desenho, layout e interação no canvas (a "telona"). A
> seção [8](#8-stack-tecnologico-cytoscape-graphology) detalha a
> responsabilidade de cada um.

---

## 1. Modelo de grafo comum

Os três algoritmos compartilham a mesma representação. Definir isso uma vez
evita inconsistências.

```
Grafo G = (V, E)
V : nós (roteadores / interseções)
E : arestas direcionais (from -> to) com peso e capacidade
```

**Estrutura simples em JavaScript:**

```js
// aresta: { from, to, weight, capacity, failed }
// grafo:  Map<id, Array<edge>>   (lista de adjacência)
```

> No site, essa representação é conduzida pelo **Graphology**
> (`new Graph()`, `addNode`, `addEdge`, atributos nas arestas). `weight`,
> `capacity` e `failed` viram **atributos da aresta** e são a fonte de verdade
> tanto para os algoritmos quanto para o desenho no Cytoscape. Ver [§8](#8-stack-tecnologico-cytoscape-graphology).

**Convenções:**

- `weight` (peso): custo do enlace. Usado por Dijkstra / Arborescence.
- `capacity` (capacidade): throughput máximo do enlace. Usado por MaxFlow.
- `failed`: enlace quebrado. O **pré-cálculo** (conectividade, distâncias, fluxo
  máximo) usa a **topologia original** — falhas são ignoradas; no runtime, o
  enlace falhado é tratado pelo **failover** (troca de next-hop/arborescência).
- Enlaces reais costumam ser bidicionais: modelar como **duas arestas**
  (uma em cada sentido) para manter flexibilidade.

---

## 2. O modelo de simulação (comum aos três)

Todos os algoritmos seguem a mesma **interface** e o mesmo **padrão de
execução**. Entender isso antes de implementar cada um é importante.

### 2.1 Interface comum

Cada algoritmo expõe três métodos (espelha a interface Python em
`routing_sim/routing_algorithms/interface.py`):

| Método | Função |
|---|---|
| `initial_setup(source, dest, topology)` | pré-calcula o que for preciso (uma vez) |
| `calculate_next_hop(source, dest, topology, visited)` | decide o próximo salto |
| `handle_failure(source, dest)` | ajusta o estado quando um enlace falhou |

### 2.2 Padrão de execução (FRR + evitação de loops)

A simulação é **hop-by-hop**, movendo um "pacote" da fonte até o destino:

1. Em cada nó, o algoritmo classifica os **vizinhos** segundo uma pontuação e
   guarda uma **lista ordenada** de next-hops.
2. **Envio imediato:** existe enlace funcional para `dest`? Encaminha direto,
   sem consultar a lista (verificação de runtime, comum aos três algoritmos).
3. O pacote avança para o primeiro vizinho **não visitado** e **não falhado** da
   lista (evita loops registrando nós visitados).
4. Se o enlace escolhido falhar, `handle_failure` **avança** na lista de
   next-hops e a simulação **tenta o próximo** (isso é o FRR — *Fast Reroute*).
5. Esgotadas as opções, a simulação pode fazer *backtrack* (voltar um salto) ou
   declarar que não há caminho.

Esse comportamento compartilhado é o que torna os três **intercambiáveis**:
basta trocar a estratégia de classificação de vizinhos.

> No site, o objeto `topology` deste esqueleto é um grafo **Graphology**. A
> visualização fica por conta do **Cytoscape**, que consome o mesmo grafo (os
> IDs de nó precisam coincidir nos dois lados). Ver [§8](#8-stack-tecnologico-cytoscape-graphology).

```js
// Esqueleto da simulação (FRR, simplificado)
function simularRoteamento(topology, source, dest, algorithm, failedEdges = new Set()) {
  const route = [source];
  const visited = new Set([source]);
  let current = source;

  while (current !== dest) {
    const nextHops = algorithm.nextHops.get(current) || [];
    let idx = algorithm.index.get(current) || 0;
    let moveu = false;

    // FRR: percorre next-hops na ordem classificada, pulando visitados/falhados
    while (idx < nextHops.length) {
      const next = nextHops[idx];
      if (!visited.has(next) && !failedEdges.has(current + "->" + next)) {
        route.push(next);
        visited.add(next);
        current = next;
        moveu = true;
        break;
      }
      idx++;
    }

    if (!moveu) {
      // Sem opções à frente: backtrack ou falha
      if (route.length > 1) {
        route.pop();
        current = route[route.length - 1];
        visited.delete(next);
      } else {
        return null; // não há caminho
      }
    }
  }
  return route;
}
```

> Nota: o motor real (`simulation_engine.py`) também registra falhas, contagem
> de saltos e faz backtrack. O esqueleto acima captura só a lógica de roteamento.

---

## 3. Dijkstra — Caminho mais curto

### 3.1 O que faz (comportamento real)

Na implementação de referência, o Dijkstra **não** calcula o caminho completo
de uma vez. Ele usa o Dijkstra como **sub-rotina** para classificar os vizinhos:

1. Remove a `source` do grafo (para não permitir loops pela própria fonte).
2. Para cada vizinho `n`, calcula o **tamanho do caminho mais curto**
   `n -> dest` (com pesos) nesse grafo modificado.
3. Ordena os vizinhos **crescentemente** por essa pontuação.
4. `calculate_next_hop` devolve o primeiro vizinho não visitado da lista;
   `handle_failure` avança na lista (failover para o próximo vizinho).

Ou seja: **"vá para o vizinho que está mais perto do destino"**, com failover
ordenado.

### 3.2 Pseudocódigo — Dijkstra clássico (base simplificada)

Para o site, faz sentido usar uma biblioteca de grafos — o **Graphology** já
expõe caminhos mais curtos via `graphology-shortest-path` / `graphology-
algorithms` — em vez de reimplementar o Dijkstra. O esqueleto acima serve para
entender o que a biblioteca faz por baixo (retorna custo `dist` e predecessor
`prev`). O passo que **você** escreve é a classificação de vizinhos ([§3.3](#33-derivando-a-classificacao-de-vizinhos-frr)), que é o que dá o comportamento FRR.

```js
// Min-heap simples: armazena [custo, id] e ordena pelo custo.
class MinHeap {
  constructor() { this.items = []; }
  size() { return this.items.length; }
  push(entry) {
    this.items.push(entry);
    this.items.sort((a, b) => a[0] - b[0]);   // simples: ordena a cada inserção
  }
  pop() { return this.items.shift(); }        // menor custo primeiro
}

// Retorna { dist: Map<id,custo>, prev: Map<id,predecessor> }
function dijkstra(topology, source) {
  const dist = new Map();
  const prev = new Map();
  for (const id of topology.keys()) dist.set(id, Infinity);
  dist.set(source, 0);

  const heap = new MinHeap();
  heap.push([0, source]);

  while (heap.size() > 0) {
    const [d, u] = heap.pop();
    if (d > dist.get(u)) continue;            // já encontramos caminho melhor

    for (const edge of topology.get(u)) {
      // Pré-cálculo na topologia original: enlaces falhados NÃO são filtrados
      // aqui — a falha é tratada em runtime pelo failover.
      const v = edge.to;
      const novo = d + edge.weight;
      if (novo < dist.get(v)) {
        dist.set(v, novo);
        prev.set(v, u);
        heap.push([novo, v]);
      }
    }
  }
  return { dist, prev };
}

// Reconstrui o caminho source -> target a partir de `prev`.
// Retorna [] quando o destino não é alcançável.
function reconstruirCaminho(prev, source, target) {
  const path = [];
  let cur = target;
  while (cur !== undefined && cur !== null) {
    path.unshift(cur);
    if (cur === source) return path;
    cur = prev.get(cur);
  }
  return [];
}
```

### 3.3 Derivando a classificação de vizinhos (FRR)

Para espelhar o comportamento real, classifica os vizinhos pela distância até o
destino (fonte removida, evitando loops):

```js
function classificarVizinhos(topology, source, dest) {
  const gPrime = topology.copy();
  gPrime.removeNode(source);                  // evita loop pela fonte

  const scored = [];
  for (const n of gPrime.neighbors(source)) {
    const { dist } = dijkstra(gPrime, n);     // sub-rotina Dijkstra
    const score = dist.get(dest) ?? Infinity; // n -> dest
    if (score !== Infinity) scored.push([n, score]);
  }
  scored.sort((a, b) => a[1] - b[1]);          // crescente: mais próximo do dest primeiro

  return {
    nextHops: new Map([[source, scored.map(s => s[0])]]),
    index: new Map([[source, 0]]),
  };
}
```

### 3.4 Falhas e complexidade

- **Falha:** `handle_failure` incrementa o índice da lista de next-hops → o FRR
  tenta o próximo vizinho classificado.
- **Inacessível:** vizinhos sem caminho para o destino são descartados; se não
  houver next-hop, a simulação faz backtrack ou falha.
- **Complexidade:** `O((V + E) · log V)` com heap binário.

---

## 4. Arborescence — Empacotamento de arborescências

### 4.1 O que faz (comportamento real)

Diferente dos outros dois, a versão real **não** classifica vizinhos por uma
pontuação única. Ela pré-calcula um **empacotamento de arborescências disjuntas**
usando o algoritmo de **Tarjan** (via `maximum_flow`/Edmonds-Karp do networkx):

1. Calcula a **conectividade de arestas** `c` do grafo (`nx.edge_connectivity`).
2. Gera `c` arborescências **raizadas em `dest`**, **disjuntas arestas** (não
   compartilham arestas). Isso é feito verificando as condições de Tarjan, que
   usam fluxo máximo para confirmar que é possível construir cada arborescência.
3. Cada arborescência é uma árvore direcionada onde todo nó tem um caminho
   único até `dest`.

No roteamento:

- `calculate_next_hop` devolve o **sucessor** da `source` na arborescência atual
  (o próximo salto para `dest` naquela árvore).
- `handle_failure` **troca de arborescência** (`arborescence_index++`), ou seja,
  pula para uma árvore disjunta → **caminho reserva independente de falhas**.

**Lição principal:** a resiliência vem do fato de as arborescências não
compartilharem arestas. Até `c - 1` falhas de enlace podem ser toleradas
trocando de arborescência.

### 4.2 Estratégia de implementação — Empacotamento de Tarjan

Como o objetivo é reimplementar a versão completa, a arborescência é construída
por **empacotamento de arborescências disjuntas arestas** (arborescence packing),
baseado no algoritmo de **Tarjan**. O resultado é um conjunto de `c` arborescências
disjuntas (não compartilham arestas), onde `c` é a conectividade de arestas do
grafo. Cada uma é uma árvore de roteamento independente — trocar de arborescência
 é trocar de caminho totalmente independente, que é a fonte da resiliência do
algoritmo.

**Blocos de construção:**

- **Fluxo máximo** (Edmonds–Karp) — sub-rotina para verificar as condições de
  Tarjan. Já coberto em [§5](#5-maxflowrouting-capacidade-caminho-mais-curto).
- **Conectividade de arestas** `c` — quantidade de arborescências a gerar;
  obtida como o **mínimo** do fluxo máximo (caps unitárias) sobre **todos os pares
  de nós**, fiel a `nx.edge_connectivity(topology)` — calculado na topologia
  original (falhas ignoradas).

**Algoritmo (esqueleto em JavaScript):**

```js
// c = conectividade de arestas do grafo (fixa em source).
async function empacotarArborescências(topology, source) {
  const c = conectividadeArestas(topology, source);
  const digraph = topology.toDirected();

  // Viabilidade global: c arborescências são possíveis?
  if (!(await condição1(source, c, digraph))) {
    throw new Error(`${c} arborescências não são possíveis`);
  }

  const packing = [];
  const usedEdges = new Set();

  for (let j = 1; j <= c; j++) {
    const arbo = new Graph();
    arbo.addNode(source);
    let candidatos = new Set(outEdges(digraph, source)).difference(usedEdges);

    while (arbo.nodeCount() < digraph.nodeCount()) {
      for (const [u, v] of [...candidatos].sort()) {   // ordena p/ determinismo
        candidatos.delete([u, v]);
        if (arbo.hasNode(v)) continue;

        // e* válida? (condição local de Tarjan)
        if (await condição4(source, u, v, c, j, digraph, usedEdges)) {
          arbo.addEdge(u, v);
          usedEdges.add([u, v]);
          candidatos.union(outEdges(digraph, v)).difference(usedEdges);
          break;
        }
      }
    }
    packing.push(arbo.reverse());   // raizada para apontar a dest
  }
  return packing;
}
```

**Condição 1 (viabilidade global):** para todo nó `x`, é possível enviar fluxo
`≥ c` de `source` até `x` usando arestas ainda livres. Implementa-se construindo
um grafo auxiliar — `source` conecta-se a `r` por `c` arestas de capacidade 1
através de nós intermediários — e verificando `maxFlow(source, x) ≥ c` para todo
`x`.

**Condição 4 (viabilidade local da aresta e\*):** dada uma aresta candidata
`(u, v)`, confirma-se que ela pode entrar na arborescência #`j` sem violar a
disjunção já imposta. Constrói-se um grafo auxiliar removendo as arestas já usadas
e adicionando `c - j` arestas de capacidade 1 de `u` até `r` (via intermediárias),
verificando `maxFlow(u, v) ≥ c - j + 1`.

> As condições 1 e 4 seguem a estrutura do algoritmo de Tarjan para
> empacotamento de arborescências (optimal branching). A referência Python está
> em `routing_sim/routing_algorithms/arborescence_routing.py`.

### 4.3 Complexidade e desafios

- **Depende de fluxo máximo:** cada verificação de condição chama o Edmonds–Karp.
  A complexidade total é polinomial, mas bem acima de um Dijkstra.
- **Fluxo máximo no Graphology:** o core do Graphology **não** implementa fluxo
  máximo. Use o Edmonds–Karp da [§5](#5-maxflowrouting-capacidade-caminho-mais-curto)
  (ou uma biblioteca de fluxo) como bloco de construção.
- **Memória:** `usedEdges` e os grafos auxiliares são reconstruídos por iteração.
  Para topologias interativas (poucas dezenas de nós) isso é tranquilo no navegador.
- **Determinismo:** ordene os candidatos (`[...candidatos].sort()`) para a
  visualização ser estável entre execuções.

### 4.4 Falhas e resiliência

- **Falha:** `handle_failure` troca de arborescência → próxima árvore disjunta.
- **Resiliência:** até `c - 1` falhas de enlace podem ser toleradas cambiando de
  arborescência, pois as árvores não compartilham arestas.
- **Inacessível:** se `c = 0` (grafo desconexo) não há arborescência.

### 4.5 Versão simplificada (opcional / protótipo rápido)

Se um dia quiser um MVP só para demonstrar a ideia sem o peso do Tarjan, use uma
**árvore de caminhos mais curtos** raizada em `source`, derivada do `prev[]` do
Dijkstra ([§3](#3-dijkstra-caminho-mais-curto)). É visualmente limpa, mas **não**
desliza entre caminhos disjuntos em caso de falha — a resiliência real vem do
empacotamento. Mantenha-a só como protótipo; a implementação final segue [§4.2](#42-estrategia-de-implementacao-empacotamento-de-tarjan).

```js
// Árvore de caminhos mais curtos raizada em source (versão simplificada).
// Retorna as arestas da árvore: Array<[pai, filho]>.
function arborescênciaSimplificada(topology, source) {
  const { dist, prev } = dijkstra(topology, source);
  const treeEdges = [];
  for (const [v, u] of prev) treeEdges.push([u, v]);   // u é pai de v
  return { treeEdges, dist };
}
```

---

## 5. MaxFlowRouting — Capacidade + caminho mais curto

### 5.1 O que faz (comportamento real)

É um roteamento **híbrido** que combina **fluxo máximo** (capacidade/resiliência)
e **caminho mais curto** (custo), pontuando os vizinhos:

1. Remove a `source` do grafo (evita loops), como no Dijkstra.
2. Para cada vizinho `n`:
   - `sp_score` = tamanho do caminho mais curto `n -> dest` (pesos).
   - `mf_score` = valor do **fluxo máximo** `n -> dest` (capacidades).
3. Combina em uma pontuação:

   ```
   Γ = (λ · MF) + (−(1 − λ) · SP)
   ```

   com `λ` (lambda) padrão `0.8`. Quanto maior `λ`, mais peso para capacidade/
   resiliência; `λ` pequeno privilegia o caminho mais curto.
4. Ordena os vizinhos **decrescentemente** por `Γ`.
5. `calculate_next_hop` devolve o primeiro vizinho não visitado; `handle_failure`
   avanca na lista (failover).

> A tabela é ordenação **pura** por `Γ` — note que `Γ(dest) = 0` (mf = sp = 0),
> então um vizinho com capacidade pontua mais alto. O **envio imediato** quando
> `dest` é vizinho direto é verificação de **runtime** do FRR (comum aos três
> algoritmos): há enlace funcional `r → dest` ⇒ forward direto, antes de
> consultar a tabela.

### 5.2 Pseudocódigo — Fluxo máximo (Edmonds–Karp, simplificado)

O coração do MaxFlow é o cálculo do fluxo máximo em um grafo residual. Aqui está
uma versão didática (BFS para caminhos augmentantes).

> No site, o **Graphology** fornece a lista de adjacência e o BFS/primitivas de
> grafo; o **fluxo máximo não está no core do Graphology**, então o Edmonds–Karp
> acima (ou uma biblioteca de fluxo) é o bloco de construção. Ver [§8](#8-stack-tecnologico-cytoscape-graphology).

```js
// Constrói o grafo residual a partir do grafo de capacidades.
// Cada aresta vira forward (cap, flow=0) + backward (cap=0, flow=0).
function construirGrafoResidual(topology) {
  const res = new Map();
  for (const id of topology.keys()) res.set(id, []);

  const forward = [];   // guarda refs das arestas originais para ler o fluxo final

  for (const u of topology.keys()) {
    for (const e of topology.get(u)) {
      // Pré-cálculo na topologia original: enlaces falhados NÃO filtrados;
      // a falha é tratada em runtime pelo failover.
      const f = { from: u, to: e.to, cap: e.capacity, flow: 0, rev: null };
      const b = { to: u,  cap: 0,              flow: 0, rev: null };
      f.rev = res.get(e.to).length;
      b.rev = res.get(u).length;
      res.get(u).push(f);
      res.get(e.to).push(b);
      forward.push(f);
    }
  }
  return { res, forward };
}

// Fluxo máximo de source até sink (Edmonds–Karp).
async function maxFlow(topology, source, sink) {
  const { res, forward } = construirGrafoResidual(topology);
  let total = 0;

  while (true) {
    // BFS: procura um caminho augmentante (menor nº de saltos).
    const parent = new Map();
    parent.set(source, null);
    const queue = [source];

    while (queue.length && !parent.has(sink)) {
      const u = queue.shift();
      for (let i = 0; i < res.get(u).length; i++) {
        const e = res.get(u)[i];
        if (e.cap - e.flow > 0 && !parent.has(e.to)) {
          parent.set(e.to, { node: u, i });
          queue.push(e.to);
        }
      }
    }
    if (!parent.has(sink)) break;   // sem caminho augmentante -> fluxo máximo

    // Capacidade do caminho (mínimo das residuais).
    let push = Infinity;
    let cur = sink;
    while (cur !== source) {
      const { node, i } = parent.get(cur);
      push = Math.min(push, res.get(node)[i].cap - res.get(node)[i].flow);
      cur = node;
    }

    // Aumenta o fluxo ao longo do caminho.
    cur = sink;
    while (cur !== source) {
      const { node, i } = parent.get(cur);
      const revI = res.get(node)[i].rev;
      res.get(node)[i].flow += push;
      res.get(res.get(node)[i].to)[revI].flow -= push;
      cur = node;
    }
    total += push;
  }

  // Fluxo líquido em cada aresta original.
  const flowPerEdge = forward.map(f => ({
    from: f.from,
    to: f.to,
    flow: f.flow,
  }));
  return { total, flowPerEdge };
}
```

> Ajuste: guarde o `from` em `f` (ex.: `{ from, to, cap, flow, rev }`) para
> construir `flowPerEdge` corretamente.

### 5.3 Classificação de vizinhos (FRR)

Espelha o comportamento real combinando fluxo máximo e caminho mais curto:

```js
async function classificarVizinhosMaxFlow(topology, source, dest, lambda = 0.8) {
  const gPrime = topology.copy();
  gPrime.removeNode(source);

  const scored = [];
  for (const n of gPrime.neighbors(source)) {
    const spScore = await shortestPathLength(gPrime, n, dest);   // n -> dest
    if (spScore === Infinity) continue;

    const mfScore = await maxFlow(gPrime, n, dest).total;       // n -> dest
    // Γ = λ·MF − (1−λ)·SP   (maior pontuação = melhor next-hop)
    const score = (lambda * mfScore) - ((1 - lambda) * spScore);
    scored.push([n, score]);
  }
  scored.sort((a, b) => b[1] - a[1]);    // decrescente

  return {
    nextHops: new Map([[source, scored.map(s => s[0])]]),
    index: new Map([[source, 0]]),
  };
}
```

### 5.4 Falhas e complexidade

- **Falha:** `handle_failure` avanca na lista de next-hops (failover ordenado).
- **Inacessível:** vizinho sem caminho contribui com `sp = ∞` e é descartado.
- **Complexidade:** Edmonds–Karp `O(V · E²)` por cálculo de fluxo; a classificação
  chama isso uma vez por vizinho.

---

## 6. Tabela comparativa

| | Dijkstra | Arborescence | MaxFlowRouting |
|---|---|---|---|
| Métrica principal | peso (`weight`) | estrutura do grafo | capacidade + peso |
| Objetivo | caminho mais curto | árvore disjunta | balancear custo e capacidade |
| Sub-rotina-chave | Dijkstra | fluxo máx. + Tarjan | fluxo máx. + Dijkstra |
| Next-hop | vizinho mais perto do dest | sucessor na arborescência | melhor pontuação Γ |
| Falha (FRR) | avança na lista | troca de arborescência | avanca na lista |
| Resiliência | failover simples | até `c-1` falhas (disjuntas) | failover ordenado |
| Complexidade | `O((V+E)log V)` | empacotamento de Tarjan (dependente de fluxo máx.) | `O(V·E²)` por vizinho |

---

## 7. Estrutura de módulos sugerida (JavaScript)

```
src/
  graph/                        // wrapper p/ Graphology (modelo de dados + lógica de grafos)
    Graph.js            // wrapper p/ Graphology: addNode/addEdge, atributos, copy, removeNode
    Edge.js             // { from, to, weight, capacity, failed } (atributos da aresta)
  algorithms/
    MinHeap.js          // heap pequeno p/ Dijkstra (ou use graphology-shortest-path)
    Dijkstra.js         // dijkstra() + reconstruirCaminho(); usa Graphology p/ dist/prev
    Arborescence.js     // empacotarArborescências() (Tarjan) + arborescênciaSimplificada() (MVP opcional)
    MaxFlow.js          // maxFlow() + construirGrafoResidual() (BFS do Graphology; sem max-flow no core)
    Scoring.js          // classificarVizinhos* (FRR) para cada algoritmo
  simulator/
    SimulationEngine.js // simularRoteamento() (FRR + backtrack) sobre o grafo Graphology
  visual/                       // wrapper p/ Cytoscape.js (desenho, layout, interação)
    CytoscapeScene.js   // cy.add / style / layouts / animações; consome o mesmo grafo Graphology
    CanvasRenderer.js   // pinta nó/aresta/caminho/árvore/fluxo a partir do resultado
```

**Interface comum entre algoritmos (para trocabilidade na UI):**

```ts
interface AlgorithmResult {
  nextHops: Map<string, string[]>;   // source -> lista de next-hops ordenada
  index:   Map<string, number>;      // posição atual do "cursor" de failover
  // saídas auxiliares para visualização:
  path?: string[];                   // Dijkstra: caminho s->t
  treeEdges?: [string, string][];    // Arborescence: arestas da árvore
  flowPerEdge?: { from, to, flow }[]; // MaxFlow: fluxo por aresta
}
```

**Fluxo de uso no site:**

1. Usuário desenha nós/arestas → constrói o grafo no **Graphology** (que vira o
   mesmo grafo do Cytoscape — os IDs de nós/arestas devem coincidir dos dois lados).
2. Usuário marca falhas → `edge.failed = true` (ou remove arestas) no Graphology;
   o Cytoscape reflete isso pintando a aresta falhada (riscada/vermelha).
3. Usuário escolhe o algoritmo → executa `classificarVizinhos*` / `dijkstra` /
   `maxFlow` sobre o grafo Graphology.
4. `SimulationEngine.simularRoteamento()` roda o pacote da fonte ao destino.
5. O Cytoscape (`CytoscapeScene` / `CanvasRenderer`) pinta o resultado (caminho,
   árvore ou fluxo) e os custos no canvas.

---

## 8. Stack tecnológico — Cytoscape + Graphology

A separação de responsabilidades proposta divide o projeto em duas camadas:

| Camada | Biblioteca | Papel |
|---|---|---|
| **Lógica de grafos** (cabeça) | **Graphology** | modelo de dados, operações e algoritmos sobre o grafo |
| **Visualização** (telona) | **Cytoscape.js** | desenho de nós/arestas, layouts, interação e animações |

O mesmo grafo vive dos dois lados: o Graphology guarda os dados e alimenta os
algoritmos; o Cytoscape desenha o mesmo grafo. Para isso funcionar em sincronia:

- **IDs em sincronia:** use a mesma string de ID nos dois lados. Um nó `n1` no
  Graphology tem que ser `n1` no Cytoscape, senão a visualização dessincroniza.
- **Atributos como fonte de verdade:** guarde `weight`, `capacity` e `failed`
  como atributos da aresta no Graphology e leia esses mesmos atributos para
  pintar no Cytoscape (falhada → riscada/vermelha; caminho percorrido →
  destacado; fluxo → espessura/cor por capacidade). Assim o estado nunca é
  duplicado.

### Onde cada biblioteca encaixa

| Parte da arquitetura | Quem faz |
|---|---|
| `Graph` / `Edge` (modelo de dados) | **Graphology** (`new Graph()`, `addNode`, `addEdge`, atributos) |
| Dijkstra clássico (`dist`, `prev`) | **Graphology** via `graphology-shortest-path` / `graphology-algorithms` |
| BFS para Edmonds–Karp (MaxFlow) | **Graphology** (BFS/primitivas); o resto do MaxFlow você escreve |
| Empacotamento de Tarjan (Arborescence) | **Você** + Edmonds–Karp (bloco de construção) — ver [§4.2](#42-estrategia-de-implementacao-empacotamento-de-tarjan) |
| Loop FRR + classificação de vizinhos | **Você** (lógica que diferencia os algoritmos) |
| Desenhar nós/arestas/caminho/árvore/fluxo | **Cytoscape.js** (`cy.add`, style, layouts, animações) |

### Observações práticas

- **Fluxo máximo:** o core do Graphology **não** implementa fluxo máximo. Use o
  Edmonds–Karp da [§5](#5-maxflowrouting-capacidade-caminho-mais-curto) (ou uma
  biblioteca de fluxo) como bloco de construção.
- **Tarjan/empacotamento:** é o coração valioso da Arborescence e não compensa
  achar pronto — vale reimplementar como exercício. A versão simplificada (árvore
  de caminhos mais curtos) sai do Dijkstra do Graphology e serve como MVP.
- **Performance:** topologias interativas têm poucas dezenas de nós; o empacotamento
  dependente de fluxo roda bem no navegador nesse tamanho. Ordene os candidatos
  dos algoritmos para manter a visualização estável entre execuções.
