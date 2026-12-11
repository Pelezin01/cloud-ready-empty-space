import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  ListOrdered,
  Wallet,
  CalendarClock,
  CheckCheck,
  Landmark,
  FileText,
  Settings,
  HandCoins,
  Package,
  ArrowLeftRight,
  Sun,
  Moon,
} from "lucide-react";
import { useDados } from "@/components/app/dados";
import { PainelTab } from "@/components/app/painel";
import { LancamentosTab } from "@/components/app/lancamentos";
import { ContasTab } from "@/components/app/contas";
import { PagarTab } from "@/components/app/pagar";
import { AprovacoesTab } from "@/components/app/aprovacoes";
import { PatrimonioTab } from "@/components/app/patrimonio";
import { RelatoriosTab } from "@/components/app/relatorios";
import { ConfigTab } from "@/components/app/config";
import { EmprestimosTab } from "@/components/app/emprestimos";
import { ProdutosTab } from "@/components/app/produtos";
import { CambioTab } from "@/components/app/cambio";
import { calcularEmprestimo } from "@/lib/emprestimos";
import { useSessao } from "@/lib/casa";
import { useTema } from "@/lib/theme";
import { NOME_PAPEL } from "@/lib/financas";

const ABAS = [
  { id: "painel", nome: "Painel", icone: LayoutDashboard },
  { id: "lancamentos", nome: "Lançamentos", icone: ListOrdered },
  { id: "pagar", nome: "Contas a pagar", icone: CalendarClock },
  { id: "aprovacoes", nome: "Aprovações", icone: CheckCheck },
  { id: "contas", nome: "Contas bancárias", icone: Wallet },
  { id: "emprestimos", nome: "Empréstimos", icone: HandCoins },
  { id: "produtos", nome: "Produtos", icone: Package },
  { id: "cambio", nome: "Câmbio", icone: ArrowLeftRight },
  { id: "patrimonio", nome: "Patrimônio", icone: Landmark },
  { id: "relatorios", nome: "Relatório", icone: FileText },
  { id: "config", nome: "Configurações", icone: Settings },
] as const;
type Aba = (typeof ABAS)[number]["id"];
const ehAba = (s: string): s is Aba => ABAS.some((a) => a.id === s);

export function App() {
  const d = useDados();
  const { sessao } = useSessao();
  const { alternar } = useTema();
  const [aba, setAba] = useState<Aba>(() => {
    const h = typeof location !== "undefined" ? location.hash.slice(1) : "";
    return ehAba(h) ? h : "painel";
  });
  useEffect(() => {
    history.replaceState(null, "", `#${aba}`);
    window.scrollTo({ top: 0 });
  }, [aba]);
  const irPara = (a: string) => {
    if (ehAba(a)) setAba(a);
  };
  const badge: Partial<Record<Aba, number>> = {
    aprovacoes:
      sessao.eu.papel === "cliente"
        ? d.pedidos.filter((p) => p.status === "pendente").length
        : d.pedidos.filter((p) => p.status === "aprovado" && !p.lancamentoId).length,
    pagar: d.pagar.filter((c) => !c.pagoEm && c.vencimento <= d.hoje).length,
    emprestimos: d.emprestimos.filter((e) => calcularEmprestimo(e, d.hoje).status === "Atrasado")
      .length,
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-2.5">
          <div className="min-w-0 flex-1">
            <p className="truncate font-display font-bold leading-tight">{sessao.casa.nome}</p>
            <p className="truncate text-xs text-muted-foreground">
              {sessao.eu.nome} · {NOME_PAPEL[sessao.eu.papel]}
            </p>
          </div>
          <button
            type="button"
            onClick={alternar}
            aria-label="Alternar tema claro e escuro"
            className="rounded-lg border border-input p-2 text-muted-foreground hover:bg-muted"
          >
            <Sun size={16} className="dark:hidden" />
            <Moon size={16} className="hidden dark:block" />
          </button>
        </div>
        <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-3 pb-2" aria-label="Seções">
          {ABAS.map((a) => {
            const I = a.icone,
              n = badge[a.id];
            return (
              <button
                key={a.id}
                onClick={() => setAba(a.id)}
                aria-current={aba === a.id ? "page" : undefined}
                className={`flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm ${aba === a.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
              >
                <I size={15} />
                {a.nome}
                {!!n && (
                  <span
                    className={`rounded-full px-1.5 text-[11px] font-bold ${aba === a.id ? "bg-primary-foreground text-primary" : "bg-red-600 text-white"}`}
                  >
                    {n}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-5">
        {aba === "painel" && <PainelTab irPara={irPara} />}
        {aba === "lancamentos" && <LancamentosTab />}
        {aba === "pagar" && <PagarTab />}
        {aba === "aprovacoes" && <AprovacoesTab />}
        {aba === "contas" && <ContasTab />}
        {aba === "emprestimos" && <EmprestimosTab />}
        {aba === "produtos" && <ProdutosTab />}
        {aba === "cambio" && <CambioTab />}
        {aba === "patrimonio" && <PatrimonioTab />}
        {aba === "relatorios" && <RelatoriosTab />}
        {aba === "config" && <ConfigTab />}
      </main>
    </div>
  );
}
