/**
 * Modelo de dados do grafo — Fase 1.
 * Conforme §2 e §6.2 da `../../especificacao_produto.md`.
 *
 * O produto desenha um **grafos simples não-direcional** (enlaces), mas cada
 * enlace é representado internamente por **2 arestas direcionais** para que os
 * algoritmos (que operam sobre grafos direcionais/residuais) funcionem — ver
 * decisão de projeto 2.1.
 */

/**
 * `weight` e `capacity` são **constantes internas = 1** e não são exibidos nem
 * editáveis pela UI (§2.2). A alavanca do usuário é topologia + falhas.
 */
export const INTERNAL_WEIGHT = 1
export const INTERNAL_CAPACITY = 1

/** Chaves dos atributos armazenados em cada aresta direcional no Graphology. */
export const EDGE_ATTR = {
  failed: 'failed',
  weight: 'weight',
  capacity: 'capacity',
  /** id canônico do enlace (par ordenado) — usado para sincronizar com o Cytoscape. */
  enlace: 'enlace',
} as const

/** Posição 2D de um nó no canvas (§2.2). */
export interface NodePosition {
  x: number
  y: number
}

/** Dado de nó no modelo do usuário (§2.2). */
export interface NodeData {
  /** string única, sincronizada com o ID no Cytoscape (§2.1/§8). */
  id: string
  /** texto exibido; opcional (default = `id`). */
  label?: string
  /** posição no canvas; opcional — se ausente, um layout é executado. */
  position?: NodePosition
}

/** Dado de enlace no modelo do usuário (§2.3; não-direcional no desenho). */
export interface EdgeData {
  from: string
  to: string
  /** único atributo acessível ao usuário, além do desenho/topologia (§2.3). */
  failed: boolean
}

/** Grafo completo como o usuário o desenha (§2.1/§2.3). */
export interface GraphData {
  nodes: NodeData[]
  edges: EdgeData[]
}

/**
 * Id canônico de um enlace a partir de suas extremidades. Enlaces são
 * não-direcionais, então `A–B` e `B–A` geram o mesmo id. O separador
 * `\u0000` (nulo) é inválido em ids de nós reais, garantindo unicidade.
 */
export function canonicalEnlaceId(a: string, b: string): string {
  return [a, b].sort().join('\u0000')
}
