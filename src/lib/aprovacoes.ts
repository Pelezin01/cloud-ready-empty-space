/**
 * Spending approval: above the casa limit, an expense the assistant wants to make becomes a request
 * (pedido) that the person served approves or refuses. Once approved, the assistant registers the
 * actual expense, linked to the request. The person served launches her own spending freely.
 */
import type { Anexo, Autor, Papel } from "@/lib/papel";
import type { Despesa } from "@/lib/partner-withdrawals";

export const APROVACOES_KEY = "painel-aprovacoes-v1";

export type StatusPedido = "pendente" | "aprovado" | "recusado" | "cancelado";
export type Pedido = {
  id: string;
  descricao: string;
  valor: number;
  categoria: string;
  criadoEm: string;
  dataPrevista?: string | undefined;
  justificativa?: string | undefined;
  anexos?: Anexo[] | undefined;
  por: Autor;
  status: StatusPedido;
  decisao?: { em: string; por: Autor; comentario?: string | undefined } | undefined;
  /** The expense registered after approval. */
  lancamentoId?: string | undefined;
};

export const NOME_STATUS: Record<StatusPedido, string> = {
  pendente: "Aguardando aprovação",
  aprovado: "Aprovado",
  recusado: "Recusado",
  cancelado: "Cancelado",
};

/** True when this expense, launched by this role, has to go through approval first. */
export function precisaAprovacao(papel: Papel, valor: number, limite: number) {
  return papel === "assistente" && limite > 0 && valor >= limite;
}

export function decidir(
  p: Pedido,
  aprovado: boolean,
  por: Autor,
  em: string,
  comentario?: string,
): Pedido {
  if (p.status !== "pendente") return p;
  return {
    ...p,
    status: aprovado ? "aprovado" : "recusado",
    decisao: { em, por, comentario: comentario?.trim() || undefined },
  };
}

/** The expense that carries out an approved request (same value and category unless changed at registration). */
export function despesaDoPedido(
  p: Pedido,
  id: string,
  data: string,
  conta: string | undefined,
  forma: string | undefined,
  por: Autor,
  valor = p.valor,
): Despesa {
  return {
    id,
    data,
    descricao: p.descricao,
    tipo: p.categoria,
    valor,
    conta,
    forma,
    por,
    pedidoId: p.id,
    anexos: p.anexos,
  };
}

/** Requests still waiting, and approved ones not registered yet. */
export const pendentes = (ps: Pedido[]) => ps.filter((p) => p.status === "pendente");
export const aprovadosSemLancamento = (ps: Pedido[], despesas: { id: string }[]) => {
  const ids = new Set(despesas.map((l) => l.id));
  return ps.filter((p) => p.status === "aprovado" && (!p.lancamentoId || !ids.has(p.lancamentoId)));
};

export function carregarPedidos(raw: string | null): Pedido[] {
  try {
    const d: unknown = JSON.parse(raw ?? "[]");
    return Array.isArray(d)
      ? (d as Pedido[])
          .filter((x) => x && typeof x.id === "string" && typeof x.status === "string")
          .map((x) => ({ ...x, valor: Number(x.valor) || 0 }))
      : [];
  } catch {
    return [];
  }
}
