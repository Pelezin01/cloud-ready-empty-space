import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Sun, Moon } from "lucide-react";
import { useTema } from "@/lib/theme";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Entrar — Painel Financeiro" },
      {
        name: "description",
        content: "Vendas, gastos, contas, marketing e aprovações, organizados pela assistente.",
      },
      { property: "og:title", content: "Entrar — Painel Financeiro" },
      {
        property: "og:description",
        content: "Gestão financeira feita a quatro mãos: assistente e pessoa atendida.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const { alternar } = useTema();
  const [modo, setModo] = useState<"entrar" | "criar">("entrar");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [msg, setMsg] = useState("");
  const [erro, setErro] = useState("");
  const [loading, setLoading] = useState(false);
  const [esqueci, setEsqueci] = useState(false);
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) navigate({ to: "/" });
    });
  }, [navigate]);
  const inp = "w-full rounded-lg border border-input bg-background px-3 py-2 text-sm";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    setMsg("");
    setLoading(true);
    if (modo === "criar") {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password: senha,
        options: { emailRedirectTo: window.location.origin },
      });
      setLoading(false);
      if (error) {
        setErro(
          /registered|already/i.test(error.message)
            ? "Este e-mail já tem conta. Use Entrar."
            : /password/i.test(error.message)
              ? "Senha fraca: use pelo menos 8 caracteres, com letras e números."
              : "Não foi possível criar a conta agora. Tente de novo.",
        );
        return;
      }
      if (data.session) {
        navigate({ to: "/" });
        return;
      }
      setMsg(
        "Conta criada. Enviamos um link de confirmação para o seu e-mail: abra e depois entre aqui.",
      );
      setModo("entrar");
      return;
    }
    const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
    if (error)
      setErro(
        error.message === "Invalid login credentials"
          ? "E-mail ou senha incorretos."
          : /confirm/i.test(error.message)
            ? "Confirme seu e-mail pelo link que enviamos antes de entrar."
            : error.message,
      );
    else navigate({ to: "/" });
    setLoading(false);
  }
  async function recuperar(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    setMsg("");
    setLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setLoading(false);
    if (error) {
      setErro(
        /rate limit|security purposes/i.test(error.message)
          ? "Muitas tentativas seguidas. Espere um minuto e tente de novo."
          : "Não foi possível enviar o e-mail agora. Tente de novo.",
      );
      return;
    }
    setMsg(
      "Se este e-mail tiver uma conta, você vai receber um link para criar uma nova senha. Confira também a caixa de spam.",
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 text-foreground">
      <div className="w-full max-w-sm space-y-4 rounded-xl border border-border bg-card p-6">
        <div className="flex items-start justify-between gap-3">
          <p className="text-xs uppercase tracking-widest text-primary">Painel Financeiro</p>
          <button
            type="button"
            onClick={alternar}
            aria-label="Alternar entre tema claro e escuro"
            className="shrink-0 rounded-lg border border-input p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <Sun size={16} className="dark:hidden" />
            <Moon size={16} className="hidden dark:block" />
          </button>
        </div>
        <div>
          <h1 className="font-display text-2xl font-bold">
            {esqueci ? "Esqueci minha senha" : modo === "entrar" ? "Entrar" : "Criar conta"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {modo === "entrar"
              ? "Vendas, gastos, contas e marketing, organizados entre a assistente e a pessoa atendida."
              : "Cada pessoa usa o próprio login. Depois você cria o painel ou entra com o código de convite."}
          </p>
        </div>
        {esqueci ? (
          <form onSubmit={recuperar} className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Digite o e-mail da sua conta. Vamos enviar um link para você criar uma nova senha.
            </p>
            <input
              type="email"
              required
              aria-label="E-mail"
              placeholder="E-mail"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inp}
            />
            <button
              disabled={loading}
              className="w-full rounded-lg bg-primary py-2 font-semibold text-primary-foreground disabled:opacity-50"
            >
              {loading ? "Enviando…" : "Enviar link de recuperação"}
            </button>
            <button
              type="button"
              onClick={() => {
                setEsqueci(false);
                setErro("");
                setMsg("");
              }}
              className="w-full text-center text-xs text-muted-foreground underline"
            >
              Voltar para o login
            </button>
          </form>
        ) : (
          <form onSubmit={submit} className="space-y-3">
            <input
              type="email"
              required
              aria-label="E-mail"
              placeholder="E-mail"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inp}
            />
            <input
              type="password"
              required
              minLength={modo === "criar" ? 8 : 6}
              placeholder={modo === "criar" ? "Crie uma senha (mín. 8)" : "Senha"}
              autoComplete={modo === "criar" ? "new-password" : "current-password"}
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              className={inp}
            />
            <button
              disabled={loading}
              className="w-full rounded-lg bg-primary py-2 font-semibold text-primary-foreground disabled:opacity-50"
            >
              {loading ? "Aguarde…" : modo === "entrar" ? "Entrar" : "Criar conta"}
            </button>
            {modo === "entrar" && (
              <button
                type="button"
                onClick={() => {
                  setEsqueci(true);
                  setErro("");
                  setMsg("");
                }}
                className="w-full text-center text-xs text-muted-foreground underline"
              >
                Esqueci minha senha
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setModo(modo === "entrar" ? "criar" : "entrar");
                setErro("");
                setMsg("");
              }}
              className="w-full text-center text-sm text-primary underline"
            >
              {modo === "entrar" ? "Primeira vez? Criar conta" : "Já tenho conta: entrar"}
            </button>
          </form>
        )}
        {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
        {msg && <p role="status" className="text-sm text-primary">{msg}</p>}
        <p className="text-center text-xs text-muted-foreground">
          Os dados ficam visíveis só para a assistente e a pessoa atendida do mesmo painel.
        </p>
      </div>
    </div>
  );
}
