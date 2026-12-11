/**
 * Products for sale with stock. The stock is the sum of its moves (stock in, sales, adjustments),
 * each carrying the cost it adds or takes out, so the stock value on any date needs no extra record
 * and the unit cost is a weighted average. Buying stock turns cash into stock (not spending); a sale
 * turns it back, and only the margin (price minus average cost) counts as income.
 */
import {
  ESTOQUE_COMPRA,
  ESTOQUE_VOLTA,
  LUCRO_VENDAS,
  PREJUIZO_VENDAS,
  type Autor,
  type Lancamento,
} from "@/lib/financas";
import { r2 } from "@/lib/formatar";

export const PRODUTOS_KEY = "painel-produtos-v1";
export const MOVS_PRODUTO_KEY = "painel-produtos-movs-v1";

export type Produto = {
  id: string;
  nome: string;
  sku?: string | undefined;
  /** Usual sale price per unit. */
  preco: number;
  /** Warn when the stock reaches this many units (0 = never). */
  minimo: number;
  obs?: string | undefined;
  por?: Autor | undefined;
};
export type TipoMov = "entrada" | "venda" | "ajuste";
export type MovProduto = {
  id: string;
  produtoId: string;
  data: string;
  tipo: TipoMov;
  /** Units in (+) or out (−). */
  qtd: number;
  /** Stock value it adds (+) or takes out (−), at cost. */
  custo: number;
  /** Money: paid for a stock entry, or received for a sale. */
  valor?: number | undefined;
  /** Account the money left or entered; none when it did not move money. */
  conta?: string | undefined;
  forma?: string | undefined;
  cliente?: string | undefined;
  obs?: string | undefined;
  por?: Autor | undefined;
};
export const NOME_MOV: Record<TipoMov, string> = {
  entrada: "Entrada",
  venda: "Venda",
  ajuste: "Ajuste",
};

export function estoqueDe(movs: MovProduto[], produtoId: string, ate?: string) {
  let qtd = 0,
    custo = 0;
  for (const m of movs)
    if (m.produtoId === produtoId && (!ate || m.data <= ate)) {
      qtd += m.qtd;
      custo += m.custo;
    }
  qtd = Math.round(qtd * 1000) / 1000;
  custo = qtd > 0 ? r2(custo) : 0;
  return { qtd, custo, medio: qtd > 0 ? custo / qtd : 0 };
}

/** Moves of products that still exist (a deleted product takes its moves along until restored). */
const vivos = (produtos: Produto[], movs: MovProduto[]) => {
  const ids = new Set(produtos.map((p) => p.id));
  return movs.filter((m) => ids.has(m.produtoId));
};

/** Stock value at cost on a date (an asset in the net worth). */
export function valorEstoqueEm(produtos: Produto[], movs: MovProduto[], ate: string) {
  return r2(produtos.reduce((s, p) => s + estoqueDe(movs, p.id, ate).custo, 0));
}

/** A sale takes units out at the average cost of the day. */
export function novaVenda(
  movs: MovProduto[],
  base: Omit<MovProduto, "tipo" | "custo" | "qtd"> & { qtd: number },
): MovProduto {
  const e = estoqueDe(movs, base.produtoId, base.data);
  const qtd = Math.abs(base.qtd);
  const custo = qtd >= e.qtd ? e.custo : r2(qtd * e.medio);
  return { ...base, tipo: "venda", qtd: -qtd, custo: -custo };
}

/** Resulting margin of a sale (price received minus the cost taken out of stock). */
export const lucroDaVenda = (m: MovProduto) => r2((m.valor ?? 0) + m.custo);

export function lancamentosDeProdutos(produtos: Produto[], movs: MovProduto[]): Lancamento[] {
  const nome = new Map(produtos.map((p) => [p.id, p.nome]));
  return vivos(produtos, movs).flatMap((m) => {
    if (!m.conta || !m.valor) return [];
    const n = nome.get(m.produtoId) ?? "Produto";
    const un = `${Math.abs(m.qtd).toLocaleString("pt-BR")} un.`;
    const comum = {
      data: m.data,
      conta: m.conta,
      forma: m.forma,
      por: m.por,
      origem: { tipo: "produto" as const, id: m.id },
    };
    if (m.tipo === "entrada")
      return [
        {
          ...comum,
          id: `prd-${m.id}`,
          tipo: "despesa" as const,
          descricao: `Compra de estoque · ${n} (${un})`,
          categoria: ESTOQUE_COMPRA,
          valor: m.valor,
        },
      ];
    if (m.tipo !== "venda") return [];
    const custo = -m.custo,
      lucro = lucroDaVenda(m),
      quem = m.cliente ? ` · ${m.cliente}` : "";
    const l: Lancamento[] = [];
    if (custo > 0)
      l.push({
        ...comum,
        id: `prd-${m.id}-c`,
        tipo: "receita",
        descricao: `Venda · ${n} (${un})${quem}`,
        categoria: ESTOQUE_VOLTA,
        valor: custo,
      });
    if (lucro !== 0)
      l.push({
        ...comum,
        id: `prd-${m.id}-l`,
        tipo: lucro > 0 ? "receita" : "despesa",
        descricao: `${lucro > 0 ? "Lucro" : "Prejuízo"} da venda · ${n} (${un})${quem}`,
        categoria: lucro > 0 ? LUCRO_VENDAS : PREJUIZO_VENDAS,
        valor: Math.abs(lucro),
      });
    return l;
  });
}

const listaDe = <T>(raw: string | null, ok: (x: T) => boolean): T[] => {
  try {
    const d: unknown = JSON.parse(raw ?? "[]");
    return Array.isArray(d) ? (d as T[]).filter((x) => x && ok(x)) : [];
  } catch {
    return [];
  }
};
export const carregarProdutos = (raw: string | null) =>
  listaDe<Produto>(raw, (p) => typeof p.id === "string" && typeof p.nome === "string").map((p) => ({
    ...p,
    preco: Number(p.preco) || 0,
    minimo: Number(p.minimo) || 0,
  }));
export const carregarMovsProduto = (raw: string | null) =>
  listaDe<MovProduto>(
    raw,
    (m) =>
      typeof m.id === "string" && typeof m.produtoId === "string" && typeof m.data === "string",
  ).map((m) => ({ ...m, qtd: Number(m.qtd) || 0, custo: Number(m.custo) || 0 }));
