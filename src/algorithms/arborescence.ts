/**
 * Arborescence (arborescências disjuntas por aresta) — Fase 3.
 * Conforme §3.2 e §7.2 da `../../docs/especificacao_produto.md`.
 *
 * Empacotamento de arborescências pelo **algoritmo de Tarjan** (fiel à
 * referência Python `arborescence_routing.py`):
 *
 * 1. `c` = **conectividade de arestas global** da topologia (nº mínimo de
 *    arestas a remover para desconectar — fiel a `nx.edge_connectivity`).
 *    Para um grafo dirigido simétrico, equivale ao mínimo do fluxo máx.
 *    (caps unitárias) sobre todos os pares de nós — Edmonds–Karp, decisão de
 *    projeto 7.1. A **topologia original** é usada (falhas ignoradas — a
 *    falha é tratada em runtime pelo failover).
 * 2. Empacotamento de `c` arborescências **disjuntas por aresta**, raizadas
 *    em `dest`: árvores "para fora" a partir de `dest` (condições 1 e 4 de
 *    Tarjan), depois **revertidas** para que todas as arestas apontem para
 *    `dest`.
 * 3. `calculate_next_hop` devolve o **sucessor** (rumo ao dest) do nó na
 *    arborescência atual; `handle_failure` **troca de arborescência**
 *    (`arborescence_index++` — implementado como avanço do cursor por nó).
 *
 * Resiliência: tolera até `c − 1` falhas trocando de arborescência (árvores
 * disjuntas por aresta). Caso `c = 0` (grafo desconexo): sem arborescência →
 * "sem caminho".
 *
 * Desvio da referência: onde o Python lança exceção (falha na condição 1 ou
 * árvore não geradora), a implementação devolve as arborescências construídas
 * até o momento (possivelmente nenhuma) — a UI não deve quebrar.
 *
 * Determinismo (decisão de projeto 3.2): arestas candidatas ordenadas por
 * (origem, destino), nós em ordem de menor id — mesma entrada → mesma saída.
 */

import Graphology from 'graphology'
import { type AlgorithmResult, emptyResult, compareNodeIds } from './common'
import { maxFlowUnit } from './flow'

/** Chave de aresta direcional (ordena as duas direções). */
function arcKey(from: string, to: string): string {
  return `${from}\u0000${to}`
}

/** Divide uma chave de aresta em (origem, destino). */
function splitArcKey(key: string): [string, string] {
  const sep = key.indexOf('\u0000')
  return [key.slice(0, sep), key.slice(sep + 1)]
}

/** Ordena chaves de aresta deterministicamente: (origem, destino). */
function compareArcKeys(a: string, b: string): number {
  const [a1, a2] = splitArcKey(a)
  const [b1, b2] = splitArcKey(b)
  return compareNodeIds(a1, b1) || compareNodeIds(a2, b2)
}

/**
 * Conectividade de arestas global da topologia (fiel a `nx.edge_connectivity`):
 * mínimo do fluxo máx. (caps unitárias) sobre todos os pares ordenados de nós.
 * Topologia original — arestas falhadas são ignoradas no cálculo.
 */
function globalEdgeConnectivity(graph: Graphology): number {
  const nodes = [...graph.nodes()].sort(compareNodeIds)
  let min = Number.POSITIVE_INFINITY
  for (let i = 0; i < nodes.length; i += 1) {
    for (let j = i + 1; j < nodes.length; j += 1) {
      const flow = maxFlowUnit(graph, nodes[i], nodes[j]).flow
      if (flow < min) min = flow
      if (min === 0) return 0
    }
  }
  return min === Number.POSITIVE_INFINITY ? 0 : min
}

/**
 * Condition 1 de Tarjan: é possível criar `c` arborescências raizadas em `r`?
 * Grafo auxiliar: super-fonte `condition_1_s` ligada a `c` intermediários
 * `condition_1_i_{i}`, cada um ligado a `r` (caps 1). Exige fluxo máx.
 * `condition_1_s → nó` ≥ c para **todo** nó da topologia (ordem determinística).
 */
function condition1(graph: Graphology, r: string, c: number): boolean {
  const aux = new Graphology({ type: 'directed' })
  for (const node of graph.nodes()) aux.addNode(node)
  graph.forEachEdge((_edge, _attrs, from, to) => {
    aux.addEdge(from as string, to as string)
  })

  const superSource = 'condition_1_s'
  aux.addNode(superSource)
  for (let i = 0; i < c; i += 1) {
    const intermediate = `condition_1_i_${i}`
    aux.addNode(intermediate)
    aux.addEdge(superSource, intermediate)
    aux.addEdge(intermediate, r)
  }

  for (const node of [...graph.nodes()].sort(compareNodeIds)) {
    if (maxFlowUnit(aux, superSource, node).flow < c) return false
  }
  return true
}

/**
 * Condition 4 de Tarjan: a aresta `tail → head` pode entrar na árvore #{j}?
 * Grafo auxiliar: topologia **sem as arestas já usadas**, mais intermediários
 * `condition_4_i_{i}` (i de j+1 a c−1) com arestas `tail → intermediate → r`.
 * Exige fluxo máx. `tail → head` ≥ c − j + 1.
 */
function condition4(
  graph: Graphology,
  r: string,
  tail: string,
  head: string,
  c: number,
  j: number,
  usedEdges: Set<string>,
): boolean {
  const aux = new Graphology({ type: 'directed' })
  for (const node of graph.nodes()) aux.addNode(node)
  graph.forEachEdge((_edge, _attrs, from, to) => {
    if (!usedEdges.has(arcKey(from as string, to as string))) {
      aux.addEdge(from as string, to as string)
    }
  })

  for (let i = j + 1; i < c; i += 1) {
    const intermediate = `condition_4_i_${i}`
    aux.addNode(intermediate)
    aux.addEdge(tail, intermediate)
    aux.addEdge(intermediate, r)
  }

  return maxFlowUnit(aux, tail, head).flow >= c - j + 1
}

/**
 * Empacotamento de `c` arborescências raizadas em `r` (algoritmo de Tarjan):
 * para cada árvore #{j}, cresce a partir de `r` escolhendo arestas candidatas
 * (ordenadas deterministicamente) que satisfaçam a condition 4, sem reutilizar
 * arestas. Devolve as árvores "para fora" (arestas afastando-se de `r`), ou
 * `null` se o empacotamento falhar (condição 1 ou árvore não geradora).
 */
function computeRootedArborescences(
  graph: Graphology,
  r: string,
  c: number,
): Graphology[] | null {
  if (!condition1(graph, r, c)) return null

  const totalNodes = graph.order // Graphology 0.26: propriedade, não método.
  // Vizinhos de saída por nó (ordem determinística).
  const outArcs = new Map<string, string[]>()
  graph.forEachEdge((_edge, _attrs, from, to) => {
    const list = outArcs.get(from as string)
    if (list) list.push(to as string)
    else outArcs.set(from as string, [to as string])
  })
  for (const list of outArcs.values()) list.sort(compareNodeIds)

  const usedEdges = new Set<string>()
  const arborescences: Graphology[] = []

  for (let j = 1; j <= c; j += 1) {
    const arbo = new Graphology({ type: 'directed' })
    arbo.addNode(r)
    const candidates = new Set<string>()
    for (const v of outArcs.get(r) ?? []) {
      const key = arcKey(r, v)
      if (!usedEdges.has(key)) candidates.add(key) // arestas já usadas ficam fora
    }

    while (arbo.order < totalNodes) {
      const list = [...candidates].sort(compareArcKeys)
      let added = false
      for (const key of list) {
        candidates.delete(key)
        const [u, v] = splitArcKey(key)
        if (arbo.hasNode(v)) continue // cabeça já na árvore
        if (condition4(graph, r, u, v, c, j, usedEdges)) {
          // networkx cria os nós implicitamente; graphology exige (com guarda).
          if (!arbo.hasNode(u)) arbo.addNode(u)
          if (!arbo.hasNode(v)) arbo.addNode(v)
          arbo.addEdge(u, v)
          usedEdges.add(key)
          for (const w of outArcs.get(v) ?? []) {
            const next = arcKey(v, w)
            if (!usedEdges.has(next)) candidates.add(next)
          }
          added = true
          break
        }
      }
      if (!added && candidates.size === 0) return null // não gera árvore completa
    }

    arborescences.push(arbo)
  }

  return arborescences
}

/**
 * Pré-calcula o empacotamento de arborescências para `source`/`dest`.
 *
 * Retorna `AlgorithmResult` com:
 * - `nextHops[v]`: sucessores de `v` rumo ao `dest` (um por arborescência,
 *   árvore 0 primeiro; failover = trocar de árvore). A raiz (`dest`) fica com
 *   lista vazia.
 * - `treeEdges`: todas as arestas direcionais (rumo ao `dest`) das
 *   arborescências — para destaque no canvas (Fase 5).
 */
export function arborescenceSetup(
  graph: Graphology,
  source: string,
  dest: string,
): AlgorithmResult {
  const result = emptyResult(graph)
  if (source === dest) return result

  // c = conectividade de arestas global (§3.2 passo 1; topologia original).
  const c = globalEdgeConnectivity(graph)
  if (c === 0) return result // grafo desconexo: sem arborescência

  const trees = computeRootedArborescences(graph, dest, c)
  if (trees === null || trees.length === 0) return result

  const treeEdges: Array<[string, string]> = []
  for (const arbo of trees) {
    // Árvore "para fora" (parent → child); revertida: child → parent,
    // todas as arestas apontando para `dest` (§7.2).
    arbo.forEachEdge((_edge, _attrs, from, to) => {
      treeEdges.push([to as string, from as string])
      // Sucessor de `to` rumo ao dest = `from` (parente na árvore).
      const hops = result.nextHops.get(to as string)
      if (hops) hops.push(from as string)
    })
  }
  treeEdges.sort((a, b) => compareNodeIds(a[0], b[0]) || compareNodeIds(a[1], b[1]))

  result.treeEdges = treeEdges
  return result
}

/**
 * Próximo salto (Arborescence): o sucessor de `current` na arborescência atual,
 * trocando de arborescência em caso de falha (cursor por nó).
 */
export function calculateNextHop(
  result: AlgorithmResult,
  current: string,
  visited: Set<string>,
): string | null {
  const hops = result.nextHops.get(current) ?? []
  const cursor = result.index.get(current) ?? 0
  for (let i = cursor; i < hops.length; i += 1) {
    const next = hops[i]
    if (!visited.has(next)) return next
  }
  return null
}

/** Failover (Arborescence): troca de arborescência — avança o cursor (§7.2). */
export function handleFailure(result: AlgorithmResult, current: string): void {
  const cursor = result.index.get(current) ?? 0
  result.index.set(current, cursor + 1)
}