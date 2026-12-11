/**
 * Trash: deleted records stay 30 days and can be restored, so a wrong delete by either person is
 * never final. Shared in the casa like the other lists.
 */
import type { Autor } from "@/lib/financas";

export const LIXEIRA_KEY = "painel-lixeira-v1";
export const DIAS_LIXEIRA = 30;

export type AreaLixeira =
  | "lancamentos"
  | "pagar"
  | "recorrentes"
  | "pedidos"
  | "bens"
  | "dividas"
  | "contas"
  | "transf"
  | "emprestimos"
  | "produtos"
  | "movsProduto"
  | "cambios";
export const NOME_AREA_LIXEIRA: Record<AreaLixeira, string> = {
  lancamentos: "Lançamento",
  pagar: "Conta a pagar",
  recorrentes: "Conta recorrente",
  pedidos: "Pedido de aprovação",
  bens: "Bem",
  dividas: "Dívida",
  contas: "Conta bancária",
  transf: "Transferência",
  emprestimos: "Empréstimo",
  produtos: "Produto",
  movsProduto: "Movimento de estoque",
  cambios: "Operação de câmbio",
};

export type ItemLixeira = {
  id: string;
  area: AreaLixeira;
  item: { id: string } & Record<string, unknown>;
  excluidoEm: string;
  por?: Autor | undefined;
};

export const nomeDoItem = (i: ItemLixeira) =>
  String(
    i.item["descricao"] ??
      i.item["nome"] ??
      i.item["pessoa"] ??
      i.item["cliente"] ??
      `${NOME_AREA_LIXEIRA[i.area]} de ${String(i.item["data"] ?? "")
        .split("-")
        .reverse()
        .join("/")}`,
  );

export function paraLixeira(
  lixo: ItemLixeira[],
  area: AreaLixeira,
  item: { id: string },
  agora: string,
  por?: Autor,
): ItemLixeira[] {
  return [
    {
      id: `${area}:${item.id}:${agora}`,
      area,
      item: item as ItemLixeira["item"],
      excluidoEm: agora,
      por,
    },
    ...lixo,
  ];
}

/** Drops what is older than DIAS_LIXEIRA days. Returns the same array when nothing expired. */
export function limparVencidos(lixo: ItemLixeira[], agora: string) {
  const limite = new Date(Date.parse(agora) - DIAS_LIXEIRA * 86400000).toISOString();
  const fica = lixo.filter((i) => i.excluidoEm >= limite);
  return fica.length === lixo.length ? lixo : fica;
}

export function carregarLixeira(raw: string | null): ItemLixeira[] {
  try {
    const d: unknown = JSON.parse(raw ?? "[]");
    return Array.isArray(d)
      ? (d as ItemLixeira[]).filter((x) => x && typeof x.id === "string" && x.item)
      : [];
  } catch {
    return [];
  }
}
