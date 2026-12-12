/**
 * Alavancagem: money the business borrowed (bank loan, financing, credit line, a person) and will pay back.
 * The mirror image of a loan given (loans.ts): the amount comes INTO the account, payments go out,
 * and only the interest part of each payment is an expense ("Juros de alavancagem").
 * Simple monthly interest over the agreed term, like the loans tab; late days add a daily rate.
 * With `parcelas` the total is split into equal monthly installments that end on the final due date.
 */
import { calcularEmprestimo, diasEntre } from "@/lib/loans";
import type { Anexo, Autor } from "@/lib/papel";

export const ALAVANCAGEM_KEY = "painel-alavancagem-v1";
export const CAT_JUROS_ALAVANCAGEM = "Juros de alavancagem";

export type PagamentoAlav = { id: string; data: string; valor: number };
export type Alavancagem = {
  id: string;
  credor: string; // banco, financeira ou pessoa
  valor: number; // quanto foi pego
  data: string; // quando o dinheiro entrou
  vencimento: string; // prazo final para pagar
  juros: number; // % ao mês
  multaDia: number; // % ao dia de atraso, sobre o valor
  parcelas?: number | undefined; // 1 = paga tudo no vencimento
  conta?: string | undefined; // conta onde entrou e de onde saem os pagamentos
  obs?: string | undefined;
  pagamentos: PagamentoAlav[];
  quitado?: boolean | undefined;
  por?: Autor | undefined;
  anexos?: Anexo[] | undefined;
};

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Same as a loan: term in days, interest for the term, late interest, total, paid, remaining, status. */
export function calcularAlavancagem(a: Alavancagem, hoje: string) {
  const c = calcularEmprestimo({ ...a, pessoa: a.credor }, hoje);
  const n = Math.max(1, Math.round(a.parcelas ?? 1));
  const contratado = r2(a.valor + c.jurosPrazo);
  const parcela = r2(contratado / n);
  return {
    ...c,
    contratado,
    parcelas: n,
    parcela,
    custoEfetivo: a.valor > 0 ? c.jurosPrazo / a.valor : 0,
  };
}

/** Shift an ISO date by whole months, keeping the day (clamped to the month's last day). */
function mesesDepois(d: string, n: number) {
  const [y, m, dia] = d.split("-").map(Number) as [number, number, number];
  const alvo = new Date(Date.UTC(y, m - 1 + n, 1));
  const ultimo = new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0)).getUTCDate();
  alvo.setUTCDate(Math.min(dia, ultimo));
  return alvo.toISOString().slice(0, 10);
}

/** Installments still open, oldest first: what was paid covers the earliest ones. */
export function parcelasAbertas(a: Alavancagem, hoje: string) {
  const c = calcularAlavancagem(a, hoje);
  if (a.quitado || c.resta <= 0) return [];
  let pago = c.pago;
  const lista: { n: number; vencimento: string; valor: number }[] = [];
  for (let k = 1; k <= c.parcelas; k++) {
    const venc = mesesDepois(a.vencimento, k - c.parcelas);
    const base = k === c.parcelas ? r2(c.contratado - c.parcela * (c.parcelas - 1)) : c.parcela;
    const coberto = Math.min(base, pago);
    pago = r2(pago - coberto);
    if (base - coberto > 0.004) lista.push({ n: k, vencimento: venc, valor: r2(base - coberto) });
  }
  // Late interest is charged with the last open installment.
  const extra = r2(c.resta - lista.reduce((s, p) => s + p.valor, 0));
  if (lista.length && Math.abs(extra) > 0.004)
    lista[lista.length - 1]!.valor = r2(lista[lista.length - 1]!.valor + extra);
  return lista;
}

export const proximaParcela = (a: Alavancagem, hoje: string) => parcelasAbertas(a, hoje)[0];

/**
 * Each payment is split in proportion to the contract: part pays back what was borrowed (not an
 * expense), part is interest (an expense). Principal never goes past the amount borrowed.
 */
export function partesPagamentosAlav(a: Alavancagem, hoje: string) {
  const c = calcularAlavancagem(a, hoje);
  const fracao = c.total > 0 ? Math.min(1, a.valor / c.total) : 1;
  let falta = a.valor;
  return [...a.pagamentos]
    .sort((x, y) => x.data.localeCompare(y.data))
    .map((p) => {
      const principal = r2(Math.min(p.valor * fracao, Math.max(0, falta)));
      falta = r2(falta - principal);
      return { ...p, principal, juros: r2(p.valor - principal) };
    });
}

/** Account movements that are not profit or expense: the money borrowed coming in, principal going out. */
export function movimentosAlavancagem(
  as: Alavancagem[],
  hoje: string,
  contaDe: (c?: string) => string,
) {
  return as.flatMap((a) => [
    {
      id: "alv" + a.id,
      conta: contaDe(a.conta),
      data: a.data,
      nome: `Alavancagem · ${a.credor}`,
      valor: a.valor,
    },
    ...partesPagamentosAlav(a, hoje)
      .filter((p) => p.principal > 0)
      .map((p) => ({
        id: "alvp" + p.id,
        conta: contaDe(a.conta),
        data: p.data,
        nome: `Pagamento de alavancagem · ${a.credor}`,
        valor: -p.principal,
      })),
  ]);
}

/** Interest paid becomes an expense in the account the money came into. */
export function jurosPagos(as: Alavancagem[], hoje: string) {
  return as.flatMap((a) =>
    partesPagamentosAlav(a, hoje)
      .filter((p) => p.juros > 0)
      .map((p) => ({
        id: "alvj" + p.id,
        data: p.data,
        descricao: `Juros · ${a.credor}`,
        tipo: CAT_JUROS_ALAVANCAGEM,
        valor: p.juros,
        conta: a.conta,
      })),
  );
}

/** What is still owed, by due installment, for the cash-flow forecast (negative = goes out). */
export function saidasPrevistas(as: Alavancagem[], hoje: string) {
  return as.flatMap((a) => {
    const n = calcularAlavancagem(a, hoje).parcelas;
    return parcelasAbertas(a, hoje).map((p) => ({
      credor: a.credor,
      descricao: n > 1 ? `parcela ${p.n}/${n}` : "pagamento",
      vencimento: p.vencimento,
      valor: p.valor,
    }));
  });
}

export const totalDevido = (as: Alavancagem[], hoje: string) =>
  r2(as.reduce((s, a) => s + calcularAlavancagem(a, hoje).resta, 0));

export function criarAlavancagem(d: Omit<Alavancagem, "pagamentos">): Alavancagem {
  if (!d.credor.trim()) throw new Error("Informe de quem foi pego o dinheiro.");
  if (!Number.isFinite(d.valor) || d.valor <= 0)
    throw new Error("Informe um valor maior que zero.");
  if (!d.data || !d.vencimento) throw new Error("Informe a data e o prazo para pagar.");
  if (diasEntre(d.data, d.vencimento) < 0)
    throw new Error("O prazo para pagar é antes da data em que o dinheiro entrou.");
  return {
    ...d,
    credor: d.credor.trim(),
    valor: r2(d.valor),
    juros: Math.max(0, d.juros || 0),
    multaDia: Math.max(0, d.multaDia || 0),
    parcelas: Math.max(1, Math.round(d.parcelas ?? 1)),
    pagamentos: [],
  };
}

export function carregarAlavancagem(raw: string | null): Alavancagem[] {
  try {
    const d: unknown = JSON.parse(raw ?? "[]");
    if (!Array.isArray(d)) return [];
    return (d as Alavancagem[])
      .filter((a) => a && typeof a.id === "string" && Number(a.valor) > 0)
      .map((a) => ({ ...a, valor: Number(a.valor), pagamentos: a.pagamentos ?? [] }));
  } catch {
    return [];
  }
}
