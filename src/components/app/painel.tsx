import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Bell,
  BellRing,
  Info,
  Plus,
  Wallet,
  TrendingUp,
  TrendingDown,
  Landmark,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useDados } from "@/components/app/dados";
import { Autoria, btn, btn2, Card, Kpi, tomDe, Vazio } from "@/components/app/ui";
import { FormLancamento } from "@/components/app/lancamentos";
import { useSessao } from "@/lib/casa";
import { brl, dataBR, mesCurto, mesLongo, pct, somarMeses } from "@/lib/formatar";
import { resumoDoMes, ultimosMeses, variacao } from "@/lib/financas";
import { patrimonioEm } from "@/lib/patrimonio";
import {
  avisos,
  notificacoesSuportadas,
  notificar,
  pedirPermissao,
  textoVencimento,
  type NivelAviso,
} from "@/lib/lembretes";
import { avisar } from "@/lib/avisar";

const CORES = [
  "#1f9b62",
  "#3b82f6",
  "#f59e0b",
  "#ef4444",
  "#8b5cf6",
  "#14b8a6",
  "#ec4899",
  "#64748b",
];
const compacto = (n: number) =>
  n.toLocaleString("pt-BR", { notation: "compact", maximumFractionDigits: 1 });
const ICONE_AVISO: Record<NivelAviso, React.ReactNode> = {
  urgente: <AlertTriangle size={16} className="text-red-600" />,
  atencao: <Bell size={16} className="text-amber-600" />,
  info: <Info size={16} className="text-sky-600" />,
};
const tip = {
  contentStyle: { background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8 },
  formatter: (v: unknown) => brl(Number(v) || 0),
};

export function PainelTab({ irPara }: { irPara: (aba: string) => void }) {
  const d = useDados();
  const { sessao } = useSessao();
  const mes = d.hoje.slice(0, 7);
  const r = resumoDoMes(d.lancs, mes),
    ant = resumoDoMes(d.lancs, somarMeses(mes, -1));
  const saldo = d.saldoContasEm();
  const pat = patrimonioEm(d.hoje, saldo, d.bens, d.dividas, d.extrasEm(d.hoje));
  const lista = avisos({
    pagar: d.pagar,
    pedidos: d.pedidos,
    bens: d.bens,
    papel: sessao.eu.papel,
    hoje: d.hoje,
  });
  const meses = ultimosMeses(d.lancs, mes, 6).map((m) => ({ ...m, nome: mesCurto(m.mes) }));
  const proximas = d.pagar
    .filter((c) => !c.pagoEm)
    .sort((a, b) => a.vencimento.localeCompare(b.vencimento))
    .slice(0, 6);
  const recentes = [...d.lancs].sort((a, b) => b.data.localeCompare(a.data)).slice(0, 6);
  const [novo, setNovo] = useState(false);
  const [permissao, setPermissao] = useState<string>(() =>
    notificacoesSuportadas() ? Notification.permission : "indisponivel",
  );
  const vd = variacao(r.despesas, ant.despesas);

  // Phone/computer notification for what is due (once a day per item), when allowed.
  const chave = lista.map((a) => a.id).join("|");
  useEffect(() => {
    void notificar(lista, d.hoje);
  }, [chave, d.hoje]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-xl font-bold">Olá, {sessao.eu.nome || "tudo bem"}!</h2>
          <p className="text-sm text-muted-foreground">Resumo de {mesLongo(mes)}</p>
        </div>
        <button className={btn} onClick={() => setNovo(true)}>
          <Plus size={15} />
          Lançar
        </button>
      </div>
      {!!lista.length && (
        <Card
          titulo="Avisos"
          acao={
            permissao === "default" && (
              <button
                className={btn2}
                onClick={() =>
                  void pedirPermissao().then((p) => {
                    setPermissao(p);
                    if (p === "granted") {
                      avisar("sucesso", "Lembretes ativados neste aparelho");
                      void notificar(lista, d.hoje);
                    }
                  })
                }
              >
                <BellRing size={15} />
                Receber lembretes no aparelho
              </button>
            )
          }
        >
          <ul className="space-y-2">
            {lista.map((a) => (
              <li key={a.id}>
                <button
                  onClick={() => irPara(a.aba)}
                  className={`flex w-full items-start gap-3 rounded-lg border p-3 text-left hover:bg-muted/60 ${a.nivel === "urgente" ? "border-red-300 bg-red-50/60 dark:border-red-900 dark:bg-red-950/30" : "border-border"}`}
                >
                  <span className="mt-0.5">{ICONE_AVISO[a.nivel]}</span>
                  <span className="min-w-0">
                    <span className="block text-sm font-medium">{a.titulo}</span>
                    <span className="block text-xs text-muted-foreground">{a.texto}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi
          id="p-entradas"
          label="Entradas do mês"
          valor={brl(r.receitas)}
          icone={<TrendingUp size={14} />}
          sub={`${mesCurto(somarMeses(mes, -1))}: ${brl(ant.receitas)}`}
        />
        <Kpi
          id="p-gastos"
          label="Gastos do mês"
          valor={brl(r.despesas)}
          icone={<TrendingDown size={14} />}
          sub={vd === null ? "—" : `${vd >= 0 ? "▲" : "▼"} ${pct(Math.abs(vd))} vs. mês anterior`}
        />
        <Kpi
          id="p-saldo"
          label="Saldo nas contas"
          valor={brl(saldo)}
          tom={tomDe(saldo)}
          icone={<Wallet size={14} />}
          sub={`Sobra do mês: ${brl(r.saldo)}`}
        />
        <Kpi
          id="p-patrimonio"
          label="Patrimônio líquido"
          valor={brl(pat.liquido)}
          tom={tomDe(pat.liquido)}
          icone={<Landmark size={14} />}
          sub={
            <button className="underline" onClick={() => irPara("patrimonio")}>
              ver detalhes
            </button>
          }
        />
      </div>
      <div className="grid gap-4 lg:grid-cols-5">
        <Card titulo="Entradas x gastos (6 meses)" className="lg:col-span-3">
          <div className="h-60">
            <ResponsiveContainer>
              <BarChart data={meses} margin={{ left: 0, right: 8, top: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="nome" tick={{ fontSize: 11 }} stroke="var(--muted-foreground)" />
                <YAxis
                  tickFormatter={compacto}
                  width={44}
                  tick={{ fontSize: 11 }}
                  stroke="var(--muted-foreground)"
                />
                <Tooltip {...tip} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="receitas" name="Entradas" fill="#1f9b62" radius={[4, 4, 0, 0]} />
                <Bar dataKey="despesas" name="Gastos" fill="#ef4444" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card titulo="Para onde foi o dinheiro" className="lg:col-span-2">
          {!r.porCategoria.length ? (
            <Vazio>Sem gastos neste mês.</Vazio>
          ) : (
            <>
              <div className="h-40">
                <ResponsiveContainer>
                  <PieChart>
                    <Pie
                      data={r.porCategoria.slice(0, 8)}
                      dataKey="valor"
                      nameKey="categoria"
                      innerRadius={42}
                      outerRadius={70}
                      paddingAngle={2}
                    >
                      {r.porCategoria.slice(0, 8).map((_, i) => (
                        <Cell key={i} fill={CORES[i % CORES.length] ?? "#64748b"} />
                      ))}
                    </Pie>
                    <Tooltip {...tip} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="mt-2 space-y-1 text-sm">
                {r.porCategoria.slice(0, 6).map((c, i) => (
                  <li key={c.categoria} className="flex items-center gap-2">
                    <span
                      className="size-2.5 shrink-0 rounded-full"
                      style={{ background: CORES[i % CORES.length] }}
                    />
                    <span className="flex-1 truncate">{c.categoria}</span>
                    <span className="tabular-nums">{brl(c.valor)}</span>
                    <span className="w-12 text-right text-xs text-muted-foreground">
                      {pct(c.valor / r.despesas)}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card
          titulo="Próximos vencimentos"
          acao={
            <button className="text-sm text-primary underline" onClick={() => irPara("pagar")}>
              ver todas
            </button>
          }
        >
          {!proximas.length ? (
            <Vazio>Nenhuma conta em aberto.</Vazio>
          ) : (
            <ul className="divide-y divide-border text-sm">
              {proximas.map((c) => (
                <li key={c.id} className="flex items-center gap-3 py-2">
                  <span className="flex-1">
                    <span className="font-medium">{c.descricao}</span>
                    <span
                      className={`block text-xs ${c.vencimento < d.hoje ? "text-red-600" : "text-muted-foreground"}`}
                    >
                      {textoVencimento(c.vencimento, d.hoje)}
                    </span>
                  </span>
                  <span className="tabular-nums">{brl(c.valor)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card
          titulo="Últimos lançamentos"
          acao={
            <button
              className="text-sm text-primary underline"
              onClick={() => irPara("lancamentos")}
            >
              ver todos
            </button>
          }
        >
          {!recentes.length ? (
            <Vazio>Nada lançado ainda.</Vazio>
          ) : (
            <ul className="divide-y divide-border text-sm">
              {recentes.map((l) => (
                <li key={l.id} className="flex items-center gap-3 py-2">
                  <span className="w-12 text-xs text-muted-foreground">
                    {dataBR(l.data).slice(0, 5)}
                  </span>
                  <span className="min-w-0 flex-1 truncate">
                    {l.descricao} <Autoria por={l.por} />
                  </span>
                  <span
                    className={`tabular-nums ${l.tipo === "receita" ? "text-emerald-600 dark:text-emerald-400" : ""}`}
                  >
                    {l.tipo === "receita" ? "+" : "−"} {brl(l.valor)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
      {novo && <FormLancamento aberto fechar={() => setNovo(false)} />}
    </div>
  );
}
