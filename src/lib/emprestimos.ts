/**
 * Money lent to someone at interest. Simple monthly interest over the agreed term; days late add a
 * daily rate over the amount lent. Each payment pays back the principal first; only what goes
 * beyond it is interest (income). The money leaving and the principal coming back only move the
 * account balance, and what is still owed counts in the net worth.
 */
import {
  EMPRESTIMO_SAIDA,
  EMPRESTIMO_VOLTA,
  JUROS_EMPRESTIMO,
  type Autor,
  type Lancamento,
} from "@/lib/financas";
import { diasEntreDatas, r2 } from "@/lib/formatar";

export const EMPRESTIMOS_KEY = "painel-emprestimos-v1";

export type PagamentoEmp = {
  id: string;
  data: string;
  valor: number;
  principal: number;
  juros: number;
  por?: Autor | undefined;
};
export type Emprestimo = {
  id: string;
  pessoa: string;
  valor: number;
  data: string;
  vencimento: string;
  /** % a month over the agreed term. */
  juros: number;
  /** % a day over the amount lent, after the due date. */
  multaDia: number;
  conta: string;
  pagamentos: PagamentoEmp[];
  /** Closed by hand (forgiven or settled outside the app): from this date nothing more is owed. */
  quitadoEm?: string | undefined;
  obs?: string | undefined;
  por?: Autor | undefined;
};
export type StatusEmp = "Em dia" | "Atrasado" | "Quitado";

const soma = (l: number[]) => r2(l.reduce((s, x) => s + x, 0));

export function calcularEmprestimo(e: Emprestimo, hoje: string) {
  const prazo = Math.max(0, diasEntreDatas(e.data, e.vencimento));
  const jurosPrazo = r2(e.valor * (e.juros / 100) * (prazo / 30));
  const pago = soma(e.pagamentos.map((p) => p.valor));
  const base = e.valor + jurosPrazo;
  const fechado = !!e.quitadoEm || pago >= base;
  const atraso = fechado ? 0 : Math.max(0, diasEntreDatas(e.vencimento, hoje));
  const jurosAtraso = r2(e.valor * (e.multaDia / 100) * atraso);
  const total = r2(base + jurosAtraso);
  const resta = e.quitadoEm ? 0 : Math.max(0, r2(total - pago));
  const status: StatusEmp = resta === 0 ? "Quitado" : atraso > 0 ? "Atrasado" : "Em dia";
  const principalPago = soma(e.pagamentos.map((p) => p.principal));
  const jurosRecebidos = soma(e.pagamentos.map((p) => p.juros));
  return {
    prazo,
    jurosPrazo,
    atraso,
    jurosAtraso,
    total,
    pago,
    resta,
    status,
    principalPago,
    jurosRecebidos,
  };
}

/** Splits a new payment: principal still owed first, the rest is interest. */
export function dividirPagamento(e: Emprestimo, valor: number) {
  const falta = Math.max(0, r2(e.valor - soma(e.pagamentos.map((p) => p.principal))));
  const principal = r2(Math.min(valor, falta));
  return { principal, juros: r2(valor - principal) };
}

/** Principal still owed on a date, over all loans (an asset in the net worth). */
export function aReceberEm(es: Emprestimo[], ate: string) {
  return soma(
    es
      .filter((e) => e.data <= ate && !(e.quitadoEm && e.quitadoEm <= ate))
      .map((e) =>
        Math.max(
          0,
          e.valor - soma(e.pagamentos.filter((p) => p.data <= ate).map((p) => p.principal)),
        ),
      ),
  );
}

/** The account records a loan makes: the money leaving, then each payment (principal and interest). */
export function lancamentosDeEmprestimos(es: Emprestimo[]): Lancamento[] {
  return es.flatMap((e) => {
    const origem = { tipo: "emprestimo" as const, id: e.id };
    const saida: Lancamento = {
      id: `emp-${e.id}`,
      tipo: "despesa",
      data: e.data,
      descricao: `Empréstimo para ${e.pessoa}`,
      categoria: EMPRESTIMO_SAIDA,
      valor: e.valor,
      conta: e.conta,
      por: e.por,
      origem,
    };
    const pags = e.pagamentos.flatMap((p) => {
      const l: Lancamento[] = [];
      if (p.principal > 0)
        l.push({
          id: `emp-${p.id}-p`,
          tipo: "receita",
          data: p.data,
          descricao: `Devolução de empréstimo · ${e.pessoa}`,
          categoria: EMPRESTIMO_VOLTA,
          valor: p.principal,
          conta: e.conta,
          por: p.por,
          origem,
        });
      if (p.juros > 0)
        l.push({
          id: `emp-${p.id}-j`,
          tipo: "receita",
          data: p.data,
          descricao: `Juros · ${e.pessoa}`,
          categoria: JUROS_EMPRESTIMO,
          valor: p.juros,
          conta: e.conta,
          por: p.por,
          origem,
        });
      return l;
    });
    return [saida, ...pags];
  });
}

export function carregarEmprestimos(raw: string | null): Emprestimo[] {
  try {
    const d: unknown = JSON.parse(raw ?? "[]");
    if (!Array.isArray(d)) return [];
    return (d as Emprestimo[])
      .filter((e) => e && typeof e.id === "string" && typeof e.data === "string")
      .map((e) => ({
        ...e,
        valor: Number(e.valor) || 0,
        juros: Number(e.juros) || 0,
        multaDia: Number(e.multaDia) || 0,
        pagamentos: Array.isArray(e.pagamentos) ? e.pagamentos : [],
      }));
  } catch {
    return [];
  }
}
