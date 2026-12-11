/**
 * Net worth: bank balances + investments + real estate + vehicles and other assets − debts.
 * Each asset keeps a history of valuations (what it was worth on a date); the value on any day is
 * the latest valuation up to that day, so the monthly evolution chart needs no extra records.
 */
import { r2, somarMeses } from "@/lib/formatar";
import type { Anexo } from "@/lib/financas";

export const BENS_KEY = "painel-bens-v1";
export const DIVIDAS_KEY = "painel-dividas-v1";

export type TipoBem = "investimento" | "imovel" | "veiculo" | "outro";
export const NOME_TIPO_BEM: Record<TipoBem, string> = {
  investimento: "Investimentos",
  imovel: "Imóveis",
  veiculo: "Veículos",
  outro: "Outros bens",
};
export const CATEGORIAS_BEM: Record<TipoBem, string[]> = {
  investimento: [
    "Renda fixa (CDB, LCI, LCA)",
    "Tesouro Direto",
    "Poupança",
    "Ações",
    "Fundos imobiliários",
    "Fundos de investimento",
    "Previdência privada",
    "Criptomoedas",
    "Investimento no exterior",
    "Outro investimento",
  ],
  imovel: ["Residencial", "Comercial", "Terreno", "Rural", "Outro imóvel"],
  veiculo: ["Carro", "Moto", "Barco", "Outro veículo"],
  outro: ["Joias e obras de arte", "Participação em empresa", "Outro bem"],
};

export type Avaliacao = { id: string; data: string; valor: number; obs?: string | undefined };
export type Bem = {
  id: string;
  tipo: TipoBem;
  nome: string;
  categoria: string;
  instituicao?: string | undefined;
  endereco?: string | undefined;
  /** Purchase date and amount paid (or first amount invested). */
  aquisicao?: string | undefined;
  valorInicial: number;
  avaliacoes: Avaliacao[];
  /** Rent or income it pays each month (informative). */
  rendaMensal?: number | undefined;
  /** Sold or redeemed: from this date on it no longer counts. */
  vendidoEm?: string | undefined;
  obs?: string | undefined;
  anexos?: Anexo[] | undefined;
};

export type TipoDivida = "financiamento" | "emprestimo" | "cartao" | "outro";
export const NOME_TIPO_DIVIDA: Record<TipoDivida, string> = {
  financiamento: "Financiamento",
  emprestimo: "Empréstimo",
  cartao: "Cartão de crédito",
  outro: "Outra dívida",
};
export type Divida = {
  id: string;
  tipo: TipoDivida;
  nome: string;
  credor?: string | undefined;
  /** Outstanding balance over time (latest up to a date is the debt on that date). */
  saldos: Avaliacao[];
  parcela?: number | undefined;
  parcelasRestantes?: number | undefined;
  taxaMes?: number | undefined;
  /** Asset it finances (e.g. the apartment), to show equity per asset. */
  bemId?: string | undefined;
  quitadaEm?: string | undefined;
  obs?: string | undefined;
};

const ultima = (avs: Avaliacao[], ate: string) => {
  let melhor: Avaliacao | undefined;
  for (const a of avs)
    if (
      a.data <= ate &&
      (!melhor || a.data > melhor.data || (a.data === melhor.data && a.id > melhor.id))
    )
      melhor = a;
  return melhor;
};

/** Value of an asset on a date (0 before it was bought or after it was sold). */
export function valorDoBem(b: Bem, ate: string) {
  if (b.vendidoEm && b.vendidoEm <= ate) return 0;
  if (b.aquisicao && b.aquisicao > ate) return 0;
  const a = ultima(b.avaliacoes, ate);
  return a ? a.valor : b.aquisicao || !b.avaliacoes.length ? b.valorInicial : 0;
}

export function saldoDaDivida(d: Divida, ate: string) {
  if (d.quitadaEm && d.quitadaEm <= ate) return 0;
  return ultima(d.saldos, ate)?.valor ?? 0;
}

/** Gain since purchase, in reais and as a fraction of what was paid. */
export function rendimento(b: Bem, ate: string) {
  const atual = valorDoBem(b, ate),
    ganho = r2(atual - b.valorInicial);
  return { atual, ganho, pct: b.valorInicial ? ganho / b.valorInicial : null };
}

/** Last time someone updated the value (purchase date when never updated). */
export const ultimaAtualizacao = (b: Bem) =>
  b.avaliacoes.reduce<string | undefined>((m, a) => (!m || a.data > m ? a.data : m), undefined) ??
  b.aquisicao;

/** Other assets kept by other tabs: loans still owed to the casa and product stock at cost. */
export type Extras = { aReceber: number; estoque: number };
const SEM_EXTRAS: Extras = { aReceber: 0, estoque: 0 };
export type Patrimonio = {
  contas: number;
  aReceber: number;
  estoque: number;
  porTipo: Record<TipoBem, number>;
  bens: number;
  dividas: number;
  liquido: number;
};

export function patrimonioEm(
  ate: string,
  saldoContas: number,
  bens: Bem[],
  dividas: Divida[],
  extras: Extras = SEM_EXTRAS,
): Patrimonio {
  const porTipo: Record<TipoBem, number> = { investimento: 0, imovel: 0, veiculo: 0, outro: 0 };
  for (const b of bens) porTipo[b.tipo] += valorDoBem(b, ate);
  for (const k of Object.keys(porTipo) as TipoBem[]) porTipo[k] = r2(porTipo[k]);
  const totalBens = r2(Object.values(porTipo).reduce((s, v) => s + v, 0));
  const totalDividas = r2(dividas.reduce((s, d) => s + saldoDaDivida(d, ate), 0));
  return {
    contas: r2(saldoContas),
    aReceber: r2(extras.aReceber),
    estoque: r2(extras.estoque),
    porTipo,
    bens: totalBens,
    dividas: totalDividas,
    liquido: r2(saldoContas + extras.aReceber + extras.estoque + totalBens - totalDividas),
  };
}

/** Net worth at the end of each of the last `n` months up to `ym` (oldest first). `saldoEm` gives bank balances on a date. */
export function evolucao(
  ym: string,
  n: number,
  saldoEm: (data: string) => number,
  bens: Bem[],
  dividas: Divida[],
  extrasEm: (data: string) => Extras = () => SEM_EXTRAS,
) {
  return Array.from({ length: n }, (_, i) => somarMeses(ym, i - n + 1)).map((mes) => {
    const fim = `${mes}-31`;
    return { mes, ...patrimonioEm(fim, saldoEm(fim), bens, dividas, extrasEm(fim)) };
  });
}

/** Assets whose value nobody updated for `dias` days (they make the net worth stale). */
export function semAtualizar(bens: Bem[], hoje: string, dias = 90) {
  const limite = new Date(Date.parse(hoje) - dias * 86400000).toISOString().slice(0, 10);
  return bens.filter((b) => !b.vendidoEm && (ultimaAtualizacao(b) ?? "0000") < limite);
}

export function carregarBens(raw: string | null): Bem[] {
  try {
    const d: unknown = JSON.parse(raw ?? "[]");
    return Array.isArray(d)
      ? (d as Bem[])
          .filter((x) => x && typeof x.id === "string" && x.tipo in NOME_TIPO_BEM)
          .map((x) => ({
            ...x,
            valorInicial: Number(x.valorInicial) || 0,
            avaliacoes: Array.isArray(x.avaliacoes)
              ? x.avaliacoes.map((a) => ({ ...a, valor: Number(a.valor) || 0 }))
              : [],
          }))
      : [];
  } catch {
    return [];
  }
}

export function carregarDividas(raw: string | null): Divida[] {
  try {
    const d: unknown = JSON.parse(raw ?? "[]");
    return Array.isArray(d)
      ? (d as Divida[])
          .filter((x) => x && typeof x.id === "string")
          .map((x) => ({
            ...x,
            saldos: Array.isArray(x.saldos)
              ? x.saldos.map((a) => ({ ...a, valor: Number(a.valor) || 0 }))
              : [],
          }))
      : [];
  } catch {
    return [];
  }
}
