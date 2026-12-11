import { useCallback, useEffect, useState } from "react";
import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { sincronizarCasa } from "@/lib/cloud-sync";
import { carregarSessao, criarCasa, entrarNaCasa, SessaoCtx, type Sessao } from "@/lib/casa";
import type { Papel } from "@/lib/financas";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
    return { userId: data.user.id, email: data.user.email ?? "" };
  },
  component: NaCasa,
});

function NaCasa() {
  const { userId } = Route.useRouteContext();
  const [sessao, setSessao] = useState<Sessao | null>(null);
  const [estado, setEstado] = useState<"carregando" | "semCasa" | "ok" | "erro">("carregando");
  const [erro, setErro] = useState("");

  const recarregar = useCallback(async () => {
    const s = await carregarSessao(userId);
    setSessao(s);
    return s;
  }, [userId]);

  const iniciar = useCallback(async () => {
    setEstado("carregando");
    try {
      const s = await recarregar();
      if (!s) {
        setEstado("semCasa");
        return;
      }
      await sincronizarCasa(s.casa.id);
      setEstado("ok");
    } catch (e) {
      setErro(e instanceof Error ? e.message : "");
      setEstado("erro");
    }
  }, [recarregar]);

  useEffect(() => {
    void iniciar();
  }, [iniciar]);

  if (estado === "carregando")
    return (
      <div className="flex min-h-screen items-center justify-center text-muted-foreground">
        Carregando os dados da casa…
      </div>
    );
  if (estado === "erro")
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 px-4 text-center">
        <p>Não foi possível carregar os dados.</p>
        {erro && <p className="text-sm text-muted-foreground">{erro}</p>}
        <button
          onClick={() => void iniciar()}
          className="rounded-lg bg-primary px-4 py-2 text-primary-foreground"
        >
          Tentar de novo
        </button>
      </div>
    );
  if (estado === "semCasa" || !sessao) return <Boas onPronto={() => void iniciar()} />;
  return (
    <SessaoCtx.Provider
      value={{
        sessao,
        recarregar: async () => {
          await recarregar();
        },
      }}
    >
      <Outlet />
    </SessaoCtx.Provider>
  );
}

/** First access: the assistant creates the casa; the person served joins with the invite code (or the other way round). */
function Boas({ onPronto }: { onPronto: () => void }) {
  const [modo, setModo] = useState<"criar" | "entrar">("criar");
  const [nome, setNome] = useState("");
  const [casa, setCasa] = useState("");
  const [papel, setPapel] = useState<Papel>("assistente");
  const [codigo, setCodigo] = useState("");
  const [erro, setErro] = useState("");
  const [indo, setIndo] = useState(false);
  const inp = "w-full rounded-lg border border-input bg-background px-3 py-2 text-sm";

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    setIndo(true);
    try {
      if (modo === "criar") await criarCasa(casa, nome, papel);
      else await entrarNaCasa(codigo, nome);
      onPronto();
    } catch (x) {
      setErro(x instanceof Error ? x.message : "Não deu certo. Tente de novo.");
    }
    setIndo(false);
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10 text-foreground">
      <div className="w-full max-w-md space-y-5 rounded-xl border border-border bg-card p-6">
        <div>
          <p className="text-xs uppercase tracking-widest text-primary">Primeiro acesso</p>
          <h1 className="mt-1 font-display text-2xl font-bold">Vamos montar a casa</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            A assistente e a pessoa atendida ficam na mesma casa e veem os mesmos números. Quem
            chega primeiro cria; a outra pessoa entra com o código de convite.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1 text-sm">
          {(["criar", "entrar"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                setModo(m);
                setErro("");
              }}
              className={`rounded-md py-1.5 font-medium ${modo === m ? "bg-card shadow-sm" : "text-muted-foreground"}`}
            >
              {m === "criar" ? "Criar uma casa" : "Tenho um código"}
            </button>
          ))}
        </div>
        <form onSubmit={enviar} className="space-y-3">
          <label className="block space-y-1 text-sm">
            <span>Seu nome</span>
            <input
              required
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              className={inp}
              placeholder="Como a outra pessoa vai te ver"
            />
          </label>
          {modo === "criar" ? (
            <>
              <label className="block space-y-1 text-sm">
                <span>Nome da casa</span>
                <input
                  value={casa}
                  onChange={(e) => setCasa(e.target.value)}
                  className={inp}
                  placeholder="Ex.: Finanças do Roberto"
                />
              </label>
              <fieldset className="space-y-1 text-sm">
                <legend>Eu sou</legend>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      ["assistente", "A assistente"],
                      ["cliente", "A pessoa atendida"],
                    ] as const
                  ).map(([v, r]) => (
                    <label
                      key={v}
                      className={`flex cursor-pointer items-center gap-2 rounded-lg border p-2 ${papel === v ? "border-primary bg-primary/5" : "border-input"}`}
                    >
                      <input
                        type="radio"
                        name="papel"
                        checked={papel === v}
                        onChange={() => setPapel(v)}
                      />
                      {r}
                    </label>
                  ))}
                </div>
              </fieldset>
            </>
          ) : (
            <label className="block space-y-1 text-sm">
              <span>Código de convite</span>
              <input
                required
                value={codigo}
                onChange={(e) => setCodigo(e.target.value.toUpperCase())}
                className={`${inp} font-mono tracking-widest`}
                placeholder="8 letras e números"
                maxLength={8}
              />
            </label>
          )}
          <button
            disabled={indo}
            className="w-full rounded-lg bg-primary py-2 font-semibold text-primary-foreground disabled:opacity-50"
          >
            {indo ? "Aguarde…" : modo === "criar" ? "Criar e entrar" : "Entrar na casa"}
          </button>
        </form>
        {erro && <p className="text-sm text-destructive">{erro}</p>}
        <button
          type="button"
          onClick={() => void supabase.auth.signOut().then(() => location.assign("/auth"))}
          className="w-full text-center text-xs text-muted-foreground underline"
        >
          Sair desta conta
        </button>
      </div>
    </div>
  );
}
