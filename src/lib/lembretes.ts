/**
 * Reminders: bills about to fall due (each bill says how many days before), approval requests
 * waiting, and assets whose value is stale. Shown in the Painel, and as a phone/computer
 * notification once a day per bill when the app is opened (if the person allowed notifications).
 */
import { diasEntreDatas, dataBR, brl } from "@/lib/formatar";
import type { ContaPagar } from "@/lib/contas-pagar";
import type { Pedido } from "@/lib/aprovacoes";
import type { Papel } from "@/lib/financas";
import { semAtualizar, type Bem } from "@/lib/patrimonio";

export const LEMBRAR_PADRAO = 3;
/** Device-only memory of which reminders were already notified today (not a "painel-" key: never synced). */
const NOTIFICADOS_KEY = "lembretes-notificados-v1";

export type NivelAviso = "urgente" | "atencao" | "info";
export type Aviso = { id: string; nivel: NivelAviso; titulo: string; texto: string; aba: string };

/** Open bills that should be reminded today: overdue, or within their own reminder window. */
export function contasParaLembrar(pagar: ContaPagar[], hoje: string) {
  return pagar
    .filter(
      (c) => !c.pagoEm && diasEntreDatas(hoje, c.vencimento) <= (c.lembrarDias ?? LEMBRAR_PADRAO),
    )
    .sort((a, b) => a.vencimento.localeCompare(b.vencimento));
}

export function textoVencimento(vencimento: string, hoje: string) {
  const d = diasEntreDatas(hoje, vencimento);
  if (d < 0) return `venceu há ${-d} dia${d === -1 ? "" : "s"}`;
  if (d === 0) return "vence hoje";
  if (d === 1) return "vence amanhã";
  return `vence em ${d} dias (${dataBR(vencimento)})`;
}

export function avisos(o: {
  pagar: ContaPagar[];
  pedidos: Pedido[];
  bens: Bem[];
  papel: Papel;
  hoje: string;
}): Aviso[] {
  const out: Aviso[] = [];
  for (const c of contasParaLembrar(o.pagar, o.hoje)) {
    const d = diasEntreDatas(o.hoje, c.vencimento);
    out.push({
      id: `pagar-${c.id}`,
      nivel: d < 0 ? "urgente" : d <= 1 ? "atencao" : "info",
      titulo: `${c.descricao}: ${brl(c.valor)}`,
      texto: textoVencimento(c.vencimento, o.hoje),
      aba: "pagar",
    });
  }
  const esperando = o.pedidos.filter((p) => p.status === "pendente");
  if (esperando.length)
    out.push(
      o.papel === "cliente"
        ? {
            id: "pedidos",
            nivel: "atencao",
            titulo: `${esperando.length} gasto${esperando.length > 1 ? "s" : ""} esperando sua aprovação`,
            texto: esperando.map((p) => `${p.descricao} (${brl(p.valor)})`).join(", "),
            aba: "aprovacoes",
          }
        : {
            id: "pedidos",
            nivel: "info",
            titulo: `${esperando.length} pedido${esperando.length > 1 ? "s" : ""} aguardando aprovação`,
            texto: "A pessoa atendida ainda não respondeu.",
            aba: "aprovacoes",
          },
    );
  if (o.papel === "assistente") {
    const prontos = o.pedidos.filter((p) => p.status === "aprovado" && !p.lancamentoId);
    if (prontos.length)
      out.push({
        id: "aprovados",
        nivel: "atencao",
        titulo: `${prontos.length} gasto${prontos.length > 1 ? "s" : ""} aprovado${prontos.length > 1 ? "s" : ""} para registrar`,
        texto: prontos.map((p) => p.descricao).join(", "),
        aba: "aprovacoes",
      });
  }
  const velhos = semAtualizar(o.bens, o.hoje);
  if (velhos.length)
    out.push({
      id: "bens",
      nivel: "info",
      titulo: `Atualize o valor de ${velhos.length} bem${velhos.length > 1 ? "s" : ""}`,
      texto: `${velhos.map((b) => b.nome).join(", ")}: sem atualização há mais de 90 dias.`,
      aba: "patrimonio",
    });
  const ordem: Record<NivelAviso, number> = { urgente: 0, atencao: 1, info: 2 };
  return out.sort((a, b) => ordem[a.nivel] - ordem[b.nivel]);
}

/* ---------- system notifications ---------- */
export const notificacoesSuportadas = () =>
  typeof window !== "undefined" && "Notification" in window;

export async function pedirPermissao(): Promise<NotificationPermission | "indisponivel"> {
  if (!notificacoesSuportadas()) return "indisponivel";
  return Notification.permission === "default"
    ? Notification.requestPermission()
    : Notification.permission;
}

/** Ids to notify today: each reminder at most once per day on this device. */
export function aNotificar(ids: string[], hoje: string, jaFeitos: Record<string, string>) {
  return ids.filter((id) => jaFeitos[id] !== hoje);
}

/** Shows one notification per bill to remind (and per new approval for the person served). */
export async function notificar(lista: Aviso[], hoje: string) {
  if (!notificacoesSuportadas() || Notification.permission !== "granted") return 0;
  let feitos: Record<string, string> = {};
  try {
    feitos = JSON.parse(localStorage.getItem(NOTIFICADOS_KEY) ?? "{}") as Record<string, string>;
  } catch {
    /* first time */
  }
  const novos = lista.filter((a) => a.nivel !== "info" && aNotificar([a.id], hoje, feitos).length);
  const reg =
    "serviceWorker" in navigator
      ? await navigator.serviceWorker.getRegistration().catch(() => undefined)
      : undefined;
  for (const a of novos) {
    const opcoes = { body: a.texto, tag: a.id, icon: "/icons/icon-192.png" };
    try {
      if (reg) await reg.showNotification(a.titulo, opcoes);
      else new Notification(a.titulo, opcoes);
    } catch {
      /* blocked by the browser */
    }
    feitos[a.id] = hoje;
  }
  localStorage.setItem(NOTIFICADOS_KEY, JSON.stringify(feitos));
  return novos.length;
}
