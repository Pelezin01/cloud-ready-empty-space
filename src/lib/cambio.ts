/**
 * Currency exchange deals: a client buys foreign currency at the sale rate, and it is bought from
 * the supplier at the purchase rate; the difference (spread) is the profit.
 * - "completo": the client pays into one account and the supplier is paid from another. Both
 *   amounts move balances, but only the spread counts as income.
 * - "direto": the client paid the supplier directly; only the spread enters the account.
 */
import {
  CAMBIO_RECEBIDO,
  CAMBIO_REPASSE,
  LUCRO_CAMBIO,
  PREJUIZO_CAMBIO,
  type Autor,
  type Lancamento,
} from "@/lib/financas";
import { r2 } from "@/lib/formatar";

export const CAMBIO_KEY = "painel-cambio-v1";
export const MOEDAS = { USD: "Dólar (US$)", EUR: "Euro (€)", GBP: "Libra (£)" } as const;
export type Moeda = keyof typeof MOEDAS;
export const SIMBOLO: Record<Moeda, string> = { USD: "US$", EUR: "€", GBP: "£" };

export type Cambio = {
  id: string;
  data: string;
  moeda: Moeda;
  /** Amount of foreign currency. */
  quantia: number;
  /** R$ per unit paid to the supplier. */
  compra: number;
  /** R$ per unit charged to the client. */
  venda: number;
  modo: "completo" | "direto";
  contaEntrada: string;
  /** Account the supplier was paid from ("completo" only). */
  contaRepasse?: string | undefined;
  cliente?: string | undefined;
  forma?: string | undefined;
  obs?: string | undefined;
  por?: Autor | undefined;
};

export const resultadoCambio = (c: Pick<Cambio, "quantia" | "compra" | "venda">) =>
  r2(c.quantia * (c.venda - c.compra));
export const totalCliente = (c: Cambio) => r2(c.quantia * c.venda);
export const totalFornecedor = (c: Cambio) => r2(c.quantia * c.compra);

export function lancamentosDeCambio(cs: Cambio[]): Lancamento[] {
  return cs.flatMap((c) => {
    const q = `${SIMBOLO[c.moeda] ?? c.moeda} ${c.quantia.toLocaleString("pt-BR")}`;
    const quem = c.cliente ? ` · ${c.cliente}` : "";
    const comum = {
      data: c.data,
      forma: c.forma,
      por: c.por,
      origem: { tipo: "cambio" as const, id: c.id },
    };
    const res = resultadoCambio(c);
    const l: Lancamento[] = [];
    if (c.modo === "completo") {
      l.push({
        ...comum,
        id: `cmb-${c.id}-r`,
        tipo: "receita",
        descricao: `Câmbio ${q}${quem} (recebido)`,
        categoria: CAMBIO_RECEBIDO,
        valor: totalFornecedor(c),
        conta: c.contaEntrada,
      });
      l.push({
        ...comum,
        id: `cmb-${c.id}-p`,
        tipo: "despesa",
        descricao: `Câmbio ${q}${quem} (repasse ao fornecedor)`,
        categoria: CAMBIO_REPASSE,
        valor: totalFornecedor(c),
        conta: c.contaRepasse ?? c.contaEntrada,
      });
    }
    if (res !== 0)
      l.push({
        ...comum,
        id: `cmb-${c.id}-l`,
        tipo: res > 0 ? "receita" : "despesa",
        descricao: `${res > 0 ? "Lucro" : "Prejuízo"} do câmbio ${q}${quem}`,
        categoria: res > 0 ? LUCRO_CAMBIO : PREJUIZO_CAMBIO,
        valor: Math.abs(res),
        conta: c.contaEntrada,
      });
    return l;
  });
}

export function carregarCambios(raw: string | null): Cambio[] {
  try {
    const d: unknown = JSON.parse(raw ?? "[]");
    if (!Array.isArray(d)) return [];
    return (d as Cambio[])
      .filter((c) => c && typeof c.id === "string" && typeof c.data === "string")
      .map((c) => ({
        ...c,
        moeda: c.moeda in MOEDAS ? c.moeda : "USD",
        quantia: Number(c.quantia) || 0,
        compra: Number(c.compra) || 0,
        venda: Number(c.venda) || 0,
        modo: c.modo === "direto" ? "direto" : "completo",
      }));
  } catch {
    return [];
  }
}
