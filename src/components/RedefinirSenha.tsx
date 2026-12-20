import { useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

/** Only a password-recovery link unlocks this form; ordinary sessions are not sufficient. */
export function RedefinirSenha() {
  const navigate = useNavigate();
  const [estado, setEstado] = useState<"verificando" | "pronto" | "invalido" | "salvo">(
    "verificando",
  );
  const [senha, setSenha] = useState("");
  const [confirma, setConfirma] = useState("");
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    let ativo = true;
    // Capture the recovery marker before the SDK consumes and removes the URL hash.
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const query = new URLSearchParams(window.location.search);
    const recuperacao = hash.get("type") === "recovery" || Boolean(query.get("code"));
    if (hash.get("error") || query.get("error") || !recuperacao) {
      setEstado("invalido");
      return;
    }
    // getSession waits for the SDK to validate the link and initialize the session.
    // Do not exchange a code twice or accept an unrelated existing login.
    supabase.auth.getSession().then(({ data, error }) => {
      if (ativo) setEstado(!error && data.session ? "pronto" : "invalido");
    }).catch(() => {
      if (ativo) setEstado("invalido");
    });
    return () => { ativo = false; };
  }, []);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    if (estado !== "pronto" || salvando) return;
    if (senha.length < 8) {
      setErro("A senha precisa ter pelo menos 8 caracteres.");
      return;
    }
    if (senha !== confirma) {
      setErro("As duas senhas não são iguais.");
      return;
    }
    setSalvando(true);
    const { error } = await supabase.auth.updateUser({ password: senha });
    setSalvando(false);
    if (error) {
      setErro(
        /different from the old|same/i.test(error.message)
          ? "A nova senha precisa ser diferente da atual."
          : /weak|short|characters/i.test(error.message)
            ? "Senha fraca. Use pelo menos 8 caracteres, misturando letras e números."
            : "Não foi possível salvar a senha. Peça um novo link e tente de novo.",
      );
      return;
    }
    setEstado("salvo");
    window.history.replaceState(null, "", window.location.pathname);
  }

  const inp = "w-full rounded-lg border border-input bg-background px-3 py-2 text-sm";
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 text-foreground">
      <div className="w-full max-w-sm space-y-4 rounded-xl border border-border bg-card p-6">
        <p className="text-xs uppercase tracking-widest text-primary">Gestão financeira</p>
        <h1 className="font-display text-2xl font-bold">Criar nova senha</h1>
        {estado === "verificando" && (
          <p className="text-sm text-muted-foreground">Conferindo o link…</p>
        )}
        {estado === "invalido" && (
          <>
            <p className="text-sm text-destructive">Este link é inválido ou já expirou.</p>
            <button
              onClick={() => navigate({ to: "/auth" })}
              className="w-full rounded-lg bg-primary py-2 font-semibold text-primary-foreground"
            >
              Pedir um novo link
            </button>
          </>
        )}
        {estado === "pronto" && (
          <form onSubmit={salvar} className="space-y-3">
            <p className="text-sm text-muted-foreground">Use pelo menos 8 caracteres para a nova senha.</p>
            <input
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              aria-label="Nova senha"
              placeholder="Nova senha"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              className={inp}
            />
            <input
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              aria-label="Repita a nova senha"
              placeholder="Repita a nova senha"
              value={confirma}
              onChange={(e) => setConfirma(e.target.value)}
              className={inp}
            />
            {erro && (
              <p role="alert" className="text-sm text-destructive">
                {erro}
              </p>
            )}
            <button
              disabled={salvando}
              className="w-full rounded-lg bg-primary py-2 font-semibold text-primary-foreground disabled:opacity-50"
            >
              {salvando ? "Salvando…" : "Salvar nova senha"}
            </button>
          </form>
        )}
        {estado === "salvo" && (
          <>
            <p className="text-sm text-primary">Senha alterada. Você já está conectado.</p>
            <button
              onClick={() => navigate({ to: "/" })}
              className="w-full rounded-lg bg-primary py-2 font-semibold text-primary-foreground"
            >
              Ir para o painel
            </button>
          </>
        )}
      </div>
    </div>
  );
}
