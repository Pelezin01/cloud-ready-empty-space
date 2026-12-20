import { useState } from "react";
import { Bell, Copy, RefreshCw } from "lucide-react";
import { btn, btn2, inp } from "@/components/assistente/ui";
import { novoCodigo, salvarCasa, salvarMeuNome, useSessao } from "@/lib/casa";
import { NOME_PAPEL } from "@/lib/papel";
import { notificacoesSuportadas, pedirPermissao } from "@/lib/lembretes";
import { brl } from "@/lib/formatar";
import { avisar } from "@/lib/avisar";

/** Who uses the panel and the invite code for the second person. */
export function EquipeTab() {
  const { sessao, recarregar } = useSessao();
  const souAssistente = sessao.eu.papel === "assistente";
  const [nomeCasa, setNomeCasa] = useState(sessao.casa.nome);
  const [meuNome, setMeuNome] = useState(sessao.eu.nome);
  const [salvando, setSalvando] = useState(false);
  const [permissao, setPermissao] = useState(() =>
    notificacoesSuportadas() ? Notification.permission : "indisponivel",
  );
  const falta = (["assistente", "cliente"] as const).find(
    (p) => !sessao.membros.some((m) => m.papel === p),
  );

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setSalvando(true);
    try {
      if (meuNome.trim() && meuNome.trim() !== sessao.eu.nome)
        await salvarMeuNome(sessao.eu.user_id, meuNome.trim());
      if (souAssistente)
        await salvarCasa(sessao.casa.id, { nome: nomeCasa.trim() || sessao.casa.nome });
      await recarregar();
      avisar("sucesso", "Salvo");
    } catch (err) {
      avisar("erro", "Não foi possível salvar", err instanceof Error ? err.message : undefined);
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <form onSubmit={salvar} className="space-y-3 rounded-xl border border-border bg-card p-5">
        <h2 className="font-display text-lg font-semibold">Painel</h2>
        <label className="block text-sm">
          Nome do painel
          <input
            value={nomeCasa}
            onChange={(e) => setNomeCasa(e.target.value)}
            disabled={!souAssistente}
            className={inp}
          />
        </label>
        <label className="block text-sm">
          Meu nome
          <input value={meuNome} onChange={(e) => setMeuNome(e.target.value)} className={inp} />
        </label>
        <button className={btn} disabled={salvando}>
          {salvando ? "Salvando…" : "Salvar"}
        </button>
      </form>

      <section className="space-y-3 rounded-xl border border-border bg-card p-5">
        <h2 className="font-display text-lg font-semibold">Quem usa</h2>
        <ul className="divide-y divide-border">
          {sessao.membros.map((m) => (
            <li key={m.user_id} className="flex items-center justify-between gap-2 py-2 text-sm">
              <span>
                <b>{m.nome || m.email}</b>
                {m.user_id === sessao.eu.user_id && " (você)"}
                <span className="block text-xs text-muted-foreground">{m.email}</span>
              </span>
              <span className="rounded-full bg-muted px-2 py-0.5 text-xs">
                {NOME_PAPEL[m.papel]}
              </span>
            </li>
          ))}
        </ul>
        {falta ? (
          <div className="rounded-lg bg-muted/50 p-3 text-sm">
            <p>
              Falta entrar: <b>{NOME_PAPEL[falta]}</b>. Ela cria a conta com o e-mail dela e, no
              primeiro acesso, escolhe “Entrar com código”:
            </p>
            <p className="mt-2 flex items-center gap-2">
              <code className="rounded bg-background px-2 py-1 font-mono text-lg tracking-widest">
                {sessao.casa.codigo_convite}
              </code>
              <button
                type="button"
                className={btn2}
                onClick={() =>
                  void navigator.clipboard
                    .writeText(sessao.casa.codigo_convite)
                    .then(() => avisar("sucesso", "Código copiado"))
                }
              >
                <Copy size={14} />
                Copiar
              </button>
              {souAssistente && (
                <button
                  type="button"
                  className={btn2}
                  onClick={() =>
                    void novoCodigo()
                      .then(recarregar)
                      .then(() => avisar("sucesso", "Código trocado"))
                  }
                >
                  <RefreshCw size={14} />
                  Trocar
                </button>
              )}
            </p>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">
            As duas pessoas já estão no painel. Cada painel tem uma assistente e uma pessoa
            atendida.
          </p>
        )}
      </section>

      <section className="space-y-2 rounded-xl border border-border bg-card p-5 lg:col-span-2">
        <h2 className="font-display text-lg font-semibold">Lembretes neste aparelho</h2>
        <p className="text-sm text-muted-foreground">
          Avisos de contas perto do vencimento, uma vez por dia, quando o painel é aberto.
        </p>
        {permissao === "granted" ? (
          <p className="text-sm text-emerald-700 dark:text-emerald-400">
            Notificações ligadas neste aparelho.
          </p>
        ) : permissao === "indisponivel" ? (
          <p className="text-sm text-muted-foreground">
            Este navegador não mostra notificações. No iPhone, adicione o painel à Tela de Início
            primeiro.
          </p>
        ) : (
          <button
            className={btn2}
            onClick={() => void pedirPermissao().then((p) => setPermissao(p))}
          >
            <Bell size={15} />
            Ligar notificações
          </button>
        )}
      </section>
    </div>
  );
}
