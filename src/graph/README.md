# src/graph

Modelo de dados do grafo (lógica de grafos), baseado em **Graphology**.
Conforme §2 e §6.2 da `../../especificacao_produto.md`.

Responsabilidades:

- `types.ts` — interfaces de Nó/Aresta (`id`, `label`, posição; `weight`/`capacity` = 1; `failed`).
- `build.ts` — constrói o Graphology a partir dos dados do usuário; aplica a
  conversão não-direcional → bidirecional (2 arestas direcionais por enlace).
- `sync.ts` — sincronização Graphology ↔ Cytoscape (IDs, posições, `failed`).

Estado: **Fase 1 concluída** (construção, sincronização e testes em `graph.test.ts`).

---

## Contrato com o Graphology (v0.26)

> **Importante para as fases seguintes (algoritmos, simulação, canvas):** o
> pacote instalado é o **Graphology 0.26**, cuja API **diferda** das versões
> antigas (e da maioria dos tutoriais online). Os pontos abaixo são os que
> impactam a implementação; segui-los evita retrabalho.

### Opções de construção
- Grafo **direcional** por configuração: `new Graphology({ type: 'directed' })`.
- O campo **não** é `directed: boolean`. As opções válidas são:
  `{ type?: 'mixed' | 'directed' | 'undirected' }`, `{ allowSelfLoops?: boolean }`,
  `{ multi?: boolean }`.

### Nós
- `addNode(id, attributes?)` — atributos como **2º argumento**. Retorna o `id`.
- `forEachNode((id, attributes))`.
- `getNodeAttribute(id, name)` / `getNodeAttributes(id)`.
- `mergeNodeAttributes(node, attributes)` — **forma objeto** (merge).
- `updateNodeAttributes(node, updater)` — o 2º argumento é uma **função**
  `(attrs) => attrs`, não um objeto.

### Arestas
- `addEdge(source, target, attributes?)` — atributos como **3º argumento**.
  (Não existe `addEdgeWithAttributes` nesta versão.)
- `forEachEdge((edgeKey, attributes, source, target))` — **`source` e `target`
  são parâmetros do callback, NÃO ficam nos atributos da aresta.**
- `getEdgeAttribute(source, target, name)` / `getEdgeAttributes(source, target)`.
- `source(edgeKey)` / `target(edgeKey)` — extremidades a partir da chave da aresta.
- `edge(source, target)` — retorna a chave da aresta ou `undefined`.
- `hasEdge(source, target)`.
- `edges()` — lista de chaves; `edges(source, target)` filtra por extremidades.

### Atenção / armadilhas registradas
- **Não existem `nodeCount()` nem `edgeCount()`.** Use `nodes().length` e
  `edges().length`.
- **Extremidades não estão nos atributos da aresta** (ver acima). Por isso o
  `build.ts` dedupa enlaces por **id canônico** (`canonicalEnlaceId`) e reconstrói
  cada enlace como 2 arestas direcionais lendo `source`/`target` do callback de
  iteração. Ao reconstruir um `GraphData` a partir do Graphology, use esses params
  (não `attrs.source`/`attrs.target`, que seriam `undefined`).
- `weight`/`capacity` = `1` (constantes internas, §2.2); `failed` preservado em
  ambos os sentidos do enlace.

### Cytoscape (sincronização)
- Elementos renderizados carregam `group: 'nodes'` / `group: 'edges'` (campo
  **obrigatório** do `ElementDefinition` do Cytoscape); sem ele, a reconstrução
  inversa (`cytoscapeToGraph`) não separa nós de arestas.
