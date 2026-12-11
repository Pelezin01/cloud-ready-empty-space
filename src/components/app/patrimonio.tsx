import { useState } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  TrendingUp,
  Landmark,
  Home,
  Car,
  Gem,
  CreditCard,
  RefreshCw,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useDados } from "@/components/app/dados";
import {
  btn,
  btn2,
  btnMini,
  Campo,
  CampoAnexos,
  CampoValor,
  Card,
  confirmar,
  inp,
  Janela,
  Kpi,
  lerValor,
  ListaAnexos,
  Selecao,
  tomDe,
  valorTexto,
  Vazio,
} from "@/components/app/ui";
import { brl, dataBR, mesCurto, pct } from "@/lib/formatar";
import {
  CATEGORIAS_BEM,
  evolucao,
  NOME_TIPO_BEM,
  NOME_TIPO_DIVIDA,
  patrimonioEm,
  rendimento,
  saldoDaDivida,
  ultimaAtualizacao,
  valorDoBem,
  type Bem,
  type Divida,
  type TipoBem,
  type TipoDivida,
} from "@/lib/patrimonio";
import type { Anexo } from "@/lib/financas";
import { avisar } from "@/lib/avisar";

const ICONE: Record<TipoBem, React.ReactNode> = {
  investimento: <TrendingUp size={15} />,
  imovel: <Home size={15} />,
  veiculo: <Car size={15} />,
  outro: <Gem size={15} />,
};
const compacto = (n: number) =>
  n.toLocaleString("pt-BR", { notation: "compact", maximumFractionDigits: 1 });

export function PatrimonioTab() {
  const d = useDados();
  const p = patrimonioEm(d.hoje, d.saldoContasEm(), d.bens, d.dividas, d.extrasEm(d.hoje));
  const ev = evolucao(d.hoje.slice(0, 7), 12, d.saldoContasEm, d.bens, d.dividas, d.extrasEm);
  const inicioAno = ev.find((e) => e.mes === `${d.hoje.slice(0, 4)}-01`);
  const [bem, setBem] = useState<Partial<Bem> | null>(null);
  const [div, setDiv] = useState<Partial<Divida> | null>(null);
  const [avaliar, setAvaliar] = useState<
    { tipo: "bem"; x: Bem } | { tipo: "divida"; x: Divida } | null
  >(null);
  const ativos = d.bens.filter((b) => !b.vendidoEm);
  const vendidos = d.bens.filter((b) => b.vendidoEm);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi
          id="pat-liquido"
          label="Patrimônio líquido"
          valor={brl(p.liquido)}
          tom={tomDe(p.liquido)}
          icone={<Landmark size={14} />}
          sub={
            inicioAno
              ? `${p.liquido - inicioAno.liquido >= 0 ? "+" : "−"}${brl(Math.abs(p.liquido - inicioAno.liquido))} desde janeiro`
              : undefined
          }
        />
        <Kpi
          id="pat-invest"
          label="Investimentos"
          valor={brl(p.porTipo.investimento)}
          icone={ICONE.investimento}
        />
        <Kpi
          id="pat-bens"
          label="Imóveis, veículos e outros"
          valor={brl(p.porTipo.imovel + p.porTipo.veiculo + p.porTipo.outro)}
          icone={ICONE.imovel}
        />
        <Kpi
          id="pat-dividas"
          label="Dívidas"
          valor={brl(p.dividas)}
          tom={p.dividas ? "ruim" : "neutro"}
          icone={<CreditCard size={14} />}
          sub={`Contas bancárias: ${brl(p.contas)}${p.aReceber ? ` · Empréstimos a receber: ${brl(p.aReceber)}` : ""}${p.estoque ? ` · Estoque: ${brl(p.estoque)}` : ""}`}
        />
      </div>
      <Card titulo="Evolução do patrimônio líquido (12 meses)">
        <div className="h-56">
          <ResponsiveContainer>
            <AreaChart
              data={ev.map((e) => ({ mes: mesCurto(e.mes), liquido: e.liquido }))}
              margin={{ left: 0, right: 8, top: 8 }}
            >
              <defs>
                <linearGradient id="gPat" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
              <XAxis dataKey="mes" tick={{ fontSize: 11 }} stroke="var(--muted-foreground)" />
              <YAxis
                tickFormatter={compacto}
                tick={{ fontSize: 11 }}
                width={48}
                stroke="var(--muted-foreground)"
              />
              <Tooltip
                formatter={(v: unknown) => brl(Number(v) || 0)}
                contentStyle={{
                  background: "var(--card)",
                  border: "1px solid var(--border)",
                  borderRadius: 8,
                }}
              />
              <Area
                type="monotone"
                dataKey="liquido"
                name="Patrimônio líquido"
                stroke="var(--primary)"
                fill="url(#gPat)"
                strokeWidth={2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Card>
      <Card
        titulo="Bens e investimentos"
        acao={
          <button className={btn} onClick={() => setBem({ tipo: "investimento" })}>
            <Plus size={15} />
            Adicionar
          </button>
        }
      >
        {!ativos.length ? (
          <Vazio>
            Cadastre aplicações, imóveis, veículos e outros bens. Atualize o valor de tempos em
            tempos para o patrimônio ficar certo.
          </Vazio>
        ) : (
          <div className="space-y-4">
            {(Object.keys(NOME_TIPO_BEM) as TipoBem[]).map((t) => {
              const lista = ativos.filter((b) => b.tipo === t);
              if (!lista.length) return null;
              return (
                <div key={t}>
                  <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {ICONE[t]}
                    {NOME_TIPO_BEM[t]} · {brl(p.porTipo[t])}
                  </p>
                  <ul className="divide-y divide-border">
                    {lista.map((b) => {
                      const r = rendimento(b, d.hoje);
                      const fin = d.dividas
                        .filter((x) => x.bemId === b.id)
                        .reduce((s, x) => s + saldoDaDivida(x, d.hoje), 0);
                      return (
                        <li key={b.id} className="flex flex-wrap items-center gap-3 py-2.5">
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium">{b.nome}</p>
                            <p className="text-xs text-muted-foreground">
                              {b.categoria}
                              {b.instituicao ? ` · ${b.instituicao}` : ""}
                              {b.rendaMensal ? ` · rende ${brl(b.rendaMensal)}/mês` : ""} ·
                              atualizado em {dataBR(ultimaAtualizacao(b) ?? "")}
                              {fin ? ` · financiado: falta ${brl(fin)}` : ""}
                            </p>
                            <ListaAnexos anexos={b.anexos} />
                          </div>
                          <div className="text-right">
                            <p className="text-sm font-semibold tabular-nums">{brl(r.atual)}</p>
                            {r.pct !== null && (
                              <p
                                className={`text-xs tabular-nums ${r.ganho >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-600"}`}
                              >
                                {r.ganho >= 0 ? "+" : ""}
                                {pct(r.pct)} desde a compra
                              </p>
                            )}
                          </div>
                          <div className="flex">
                            <button
                              className={btnMini}
                              onClick={() => setAvaliar({ tipo: "bem", x: b })}
                            >
                              <RefreshCw size={13} className="mr-1 inline" />
                              Valor
                            </button>
                            <button
                              className={btnMini}
                              aria-label="Editar"
                              onClick={() => setBem(b)}
                            >
                              <Pencil size={14} />
                            </button>
                            <button
                              className={btnMini}
                              aria-label="Excluir"
                              onClick={() => {
                                if (
                                  confirmar(
                                    `Excluir ${b.nome}? Se foi vendido, prefira editar e marcar a data de venda.`,
                                  )
                                )
                                  d.excluir("bens", b);
                              }}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
          </div>
        )}
        {!!vendidos.length && (
          <details className="mt-3 text-sm">
            <summary className="cursor-pointer text-muted-foreground">
              Vendidos ou resgatados ({vendidos.length})
            </summary>
            <ul className="mt-2 space-y-1">
              {vendidos.map((b) => (
                <li key={b.id} className="flex justify-between">
                  <span>
                    {b.nome}{" "}
                    <span className="text-muted-foreground">· {dataBR(b.vendidoEm ?? "")}</span>
                  </span>
                  <button className={btnMini} onClick={() => setBem(b)}>
                    Ver
                  </button>
                </li>
              ))}
            </ul>
          </details>
        )}
      </Card>
      <Card
        titulo="Dívidas e financiamentos"
        acao={
          <button className={btn2} onClick={() => setDiv({ tipo: "financiamento" })}>
            <Plus size={15} />
            Adicionar dívida
          </button>
        }
      >
        {!d.dividas.length ? (
          <Vazio>
            Financiamento do imóvel, empréstimos, cartão parcelado: o saldo devedor entra no
            patrimônio líquido.
          </Vazio>
        ) : (
          <ul className="divide-y divide-border">
            {d.dividas.map((x) => {
              const s = saldoDaDivida(x, d.hoje);
              return (
                <li key={x.id} className="flex flex-wrap items-center gap-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-sm font-medium ${x.quitadaEm ? "text-muted-foreground line-through" : ""}`}
                    >
                      {x.nome}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {NOME_TIPO_DIVIDA[x.tipo]}
                      {x.credor ? ` · ${x.credor}` : ""}
                      {x.parcela ? ` · parcela ${brl(x.parcela)}` : ""}
                      {x.parcelasRestantes ? ` · faltam ${x.parcelasRestantes}` : ""}
                      {x.taxaMes ? ` · ${String(x.taxaMes).replace(".", ",")}% a.m.` : ""}
                      {x.quitadaEm ? ` · quitada em ${dataBR(x.quitadaEm)}` : ""}
                    </p>
                  </div>
                  <p className="text-sm font-semibold tabular-nums text-red-600 dark:text-red-400">
                    {brl(s)}
                  </p>
                  <div className="flex">
                    {!x.quitadaEm && (
                      <button className={btnMini} onClick={() => setAvaliar({ tipo: "divida", x })}>
                        <RefreshCw size={13} className="mr-1 inline" />
                        Saldo
                      </button>
                    )}
                    <button className={btnMini} aria-label="Editar" onClick={() => setDiv(x)}>
                      <Pencil size={14} />
                    </button>
                    <button
                      className={btnMini}
                      aria-label="Excluir"
                      onClick={() => {
                        if (confirmar(`Excluir ${x.nome}?`)) d.excluir("dividas", x);
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      <p className="text-xs text-muted-foreground">
        Para aplicar ou resgatar dinheiro de um investimento, lance um gasto na categoria “Aplicação
        em investimentos” (ou uma entrada em “Resgate de investimentos”) e atualize o valor do
        investimento aqui. Isso mexe no saldo da conta sem contar como gasto do mês.
      </p>
      {bem && <FormBem inicial={bem} fechar={() => setBem(null)} />}
      {div && <FormDivida inicial={div} fechar={() => setDiv(null)} />}
      {avaliar && <FormAvaliacao alvo={avaliar} fechar={() => setAvaliar(null)} />}
    </div>
  );
}

function FormBem({ inicial, fechar }: { inicial: Partial<Bem>; fechar: () => void }) {
  const d = useDados();
  const [tipo, setTipo] = useState<TipoBem>(inicial.tipo ?? "investimento");
  const [nome, setNome] = useState(inicial.nome ?? "");
  const [categoria, setCategoria] = useState(inicial.categoria ?? "");
  const [instituicao, setInstituicao] = useState(inicial.instituicao ?? "");
  const [endereco, setEndereco] = useState(inicial.endereco ?? "");
  const [aquisicao, setAquisicao] = useState(inicial.aquisicao ?? d.hoje);
  const [valorInicial, setValorInicial] = useState(valorTexto(inicial.valorInicial));
  const [atual, setAtual] = useState("");
  const [renda, setRenda] = useState(valorTexto(inicial.rendaMensal));
  const [vendidoEm, setVendidoEm] = useState(inicial.vendidoEm ?? "");
  const [obs, setObs] = useState(inicial.obs ?? "");
  const [anexos, setAnexos] = useState<Anexo[]>(inicial.anexos ?? []);
  const cats = CATEGORIAS_BEM[tipo];
  function salvar(e: React.FormEvent) {
    e.preventDefault();
    const vi = lerValor(valorInicial || "0");
    if (!(vi >= 0)) {
      avisar("erro", "Valor de compra inválido");
      return;
    }
    const va = atual ? lerValor(atual) : NaN;
    const avaliacoes = [...(inicial.avaliacoes ?? [])];
    if (va >= 0 && !Number.isNaN(va)) avaliacoes.push({ id: d.novoId(), data: d.hoje, valor: va });
    const b: Bem = {
      ...(inicial as Bem),
      id: inicial.id ?? d.novoId(),
      tipo,
      nome: nome.trim(),
      categoria: categoria || cats[0]!,
      instituicao: instituicao.trim() || undefined,
      endereco: endereco.trim() || undefined,
      aquisicao: aquisicao || undefined,
      valorInicial: vi,
      avaliacoes,
      rendaMensal: renda ? lerValor(renda) || undefined : undefined,
      vendidoEm: vendidoEm || undefined,
      obs: obs.trim() || undefined,
      anexos,
    };
    d.setBens((bs) => (inicial.id ? bs.map((x) => (x.id === b.id ? b : x)) : [...bs, b]));
    avisar("sucesso", inicial.id ? "Bem atualizado" : "Bem cadastrado", b.nome);
    fechar();
  }
  return (
    <Janela
      aberta
      fechar={fechar}
      titulo={inicial.id ? `Editar ${inicial.nome}` : "Novo bem ou investimento"}
    >
      <form onSubmit={salvar} className="space-y-3">
        {!inicial.id && (
          <div className="grid grid-cols-4 gap-1 rounded-lg bg-muted p-1 text-xs">
            {(Object.keys(NOME_TIPO_BEM) as TipoBem[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setTipo(t);
                  setCategoria("");
                }}
                className={`rounded-md py-1.5 font-medium ${tipo === t ? "bg-card shadow-sm" : "text-muted-foreground"}`}
              >
                {NOME_TIPO_BEM[t]}
              </button>
            ))}
          </div>
        )}
        <Campo rotulo="Nome">
          <input
            required
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            className={inp}
            placeholder={
              tipo === "investimento"
                ? "Ex.: CDB Banco X 2028"
                : tipo === "imovel"
                  ? "Ex.: Apartamento Moema"
                  : tipo === "veiculo"
                    ? "Ex.: SUV 2023"
                    : "Ex.: Relógio"
            }
          />
        </Campo>
        <div className="grid grid-cols-2 gap-3">
          <Campo rotulo="Tipo">
            <Selecao valor={categoria || cats[0]!} onChange={setCategoria} opcoes={cats} />
          </Campo>
          <Campo
            rotulo={
              tipo === "investimento"
                ? "Banco / corretora"
                : tipo === "veiculo"
                  ? "Placa / modelo"
                  : "Instituição"
            }
          >
            <input
              value={instituicao}
              onChange={(e) => setInstituicao(e.target.value)}
              className={inp}
            />
          </Campo>
        </div>
        {tipo === "imovel" && (
          <Campo rotulo="Endereço">
            <input value={endereco} onChange={(e) => setEndereco(e.target.value)} className={inp} />
          </Campo>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Campo rotulo={tipo === "investimento" ? "Data da aplicação" : "Data da compra"}>
            <input
              type="date"
              value={aquisicao}
              onChange={(e) => setAquisicao(e.target.value)}
              className={inp}
            />
          </Campo>
          <Campo rotulo={tipo === "investimento" ? "Valor aplicado (R$)" : "Valor pago (R$)"}>
            <CampoValor valor={valorInicial} onChange={setValorInicial} />
          </Campo>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Campo
            rotulo="Valor hoje (R$)"
            dica={inicial.id ? "Preencha só se mudou." : "Deixe vazio se é o mesmo da compra."}
          >
            <CampoValor valor={atual} onChange={setAtual} obrigatorio={false} />
          </Campo>
          <Campo rotulo={tipo === "imovel" ? "Aluguel recebido / mês" : "Renda mensal (opcional)"}>
            <CampoValor valor={renda} onChange={setRenda} obrigatorio={false} />
          </Campo>
        </div>
        {inicial.id && (
          <Campo
            rotulo="Vendido / resgatado em"
            dica="Preenchido, deixa de contar no patrimônio a partir desta data."
          >
            <input
              type="date"
              value={vendidoEm}
              onChange={(e) => setVendidoEm(e.target.value)}
              className={inp}
            />
          </Campo>
        )}
        <Campo rotulo="Observação">
          <textarea rows={2} value={obs} onChange={(e) => setObs(e.target.value)} className={inp} />
        </Campo>
        <Campo rotulo="Documentos (escritura, extrato, nota)">
          <CampoAnexos anexos={anexos} onChange={setAnexos} />
        </Campo>
        {!!inicial.avaliacoes?.length && (
          <details className="text-sm">
            <summary className="cursor-pointer text-muted-foreground">Histórico de valores</summary>
            <ul className="mt-1 space-y-0.5">
              {[...inicial.avaliacoes]
                .sort((a, b) => b.data.localeCompare(a.data))
                .map((a) => (
                  <li key={a.id} className="flex justify-between tabular-nums">
                    <span>{dataBR(a.data)}</span>
                    <span>{brl(a.valor)}</span>
                  </li>
                ))}
            </ul>
          </details>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" className={btn2} onClick={fechar}>
            Cancelar
          </button>
          <button className={btn}>Salvar</button>
        </div>
      </form>
    </Janela>
  );
}

function FormDivida({ inicial, fechar }: { inicial: Partial<Divida>; fechar: () => void }) {
  const d = useDados();
  const [tipo, setTipo] = useState<TipoDivida>(inicial.tipo ?? "financiamento");
  const [nome, setNome] = useState(inicial.nome ?? "");
  const [credor, setCredor] = useState(inicial.credor ?? "");
  const [saldo, setSaldo] = useState("");
  const [parcela, setParcela] = useState(valorTexto(inicial.parcela));
  const [restantes, setRestantes] = useState(
    inicial.parcelasRestantes ? String(inicial.parcelasRestantes) : "",
  );
  const [taxa, setTaxa] = useState(
    inicial.taxaMes ? String(inicial.taxaMes).replace(".", ",") : "",
  );
  const [bemId, setBemId] = useState(inicial.bemId ?? "");
  const [quitada, setQuitada] = useState(inicial.quitadaEm ?? "");
  function salvar(e: React.FormEvent) {
    e.preventDefault();
    const saldos = [...(inicial.saldos ?? [])];
    if (saldo) {
      const v = lerValor(saldo);
      if (!(v >= 0)) {
        avisar("erro", "Saldo inválido");
        return;
      }
      saldos.push({ id: d.novoId(), data: d.hoje, valor: v });
    }
    if (!saldos.length) {
      avisar("erro", "Informe quanto falta pagar");
      return;
    }
    const x: Divida = {
      ...(inicial as Divida),
      id: inicial.id ?? d.novoId(),
      tipo,
      nome: nome.trim(),
      credor: credor.trim() || undefined,
      saldos,
      parcela: parcela ? lerValor(parcela) || undefined : undefined,
      parcelasRestantes: Number(restantes) || undefined,
      taxaMes: taxa ? lerValor(taxa) || undefined : undefined,
      bemId: bemId || undefined,
      quitadaEm: quitada || undefined,
    };
    d.setDividas((ds) => (inicial.id ? ds.map((y) => (y.id === x.id ? x : y)) : [...ds, x]));
    fechar();
  }
  return (
    <Janela aberta fechar={fechar} titulo={inicial.id ? `Editar ${inicial.nome}` : "Nova dívida"}>
      <form onSubmit={salvar} className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Campo rotulo="Tipo">
            <Selecao
              valor={tipo}
              onChange={(v) => setTipo(v as TipoDivida)}
              opcoes={Object.entries(NOME_TIPO_DIVIDA)}
            />
          </Campo>
          <Campo rotulo="Credor">
            <input
              value={credor}
              onChange={(e) => setCredor(e.target.value)}
              className={inp}
              placeholder="Banco"
            />
          </Campo>
        </div>
        <Campo rotulo="Nome">
          <input
            required
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            className={inp}
            placeholder="Ex.: Financiamento do apartamento"
          />
        </Campo>
        <div className="grid grid-cols-2 gap-3">
          <Campo rotulo={inicial.id ? "Saldo devedor hoje (se mudou)" : "Quanto falta pagar (R$)"}>
            <CampoValor valor={saldo} onChange={setSaldo} obrigatorio={!inicial.id} />
          </Campo>
          <Campo rotulo="Parcela (R$)">
            <CampoValor valor={parcela} onChange={setParcela} obrigatorio={false} />
          </Campo>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Campo rotulo="Parcelas restantes">
            <input
              type="number"
              min={0}
              value={restantes}
              onChange={(e) => setRestantes(e.target.value)}
              className={inp}
            />
          </Campo>
          <Campo rotulo="Juros ao mês (%)">
            <input
              inputMode="decimal"
              value={taxa}
              onChange={(e) => setTaxa(e.target.value)}
              className={inp}
            />
          </Campo>
        </div>
        <Campo rotulo="Financia qual bem? (opcional)">
          <Selecao
            valor={bemId}
            onChange={setBemId}
            opcoes={d.bens.map((b) => [b.id, b.nome])}
            vazio="Nenhum"
          />
        </Campo>
        {inicial.id && (
          <Campo rotulo="Quitada em">
            <input
              type="date"
              value={quitada}
              onChange={(e) => setQuitada(e.target.value)}
              className={inp}
            />
          </Campo>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" className={btn2} onClick={fechar}>
            Cancelar
          </button>
          <button className={btn}>Salvar</button>
        </div>
      </form>
    </Janela>
  );
}

function FormAvaliacao({
  alvo,
  fechar,
}: {
  alvo: { tipo: "bem"; x: Bem } | { tipo: "divida"; x: Divida };
  fechar: () => void;
}) {
  const d = useDados();
  const atual = alvo.tipo === "bem" ? valorDoBem(alvo.x, d.hoje) : saldoDaDivida(alvo.x, d.hoje);
  const [valor, setValor] = useState(valorTexto(atual));
  const [data, setData] = useState(d.hoje);
  function salvar(e: React.FormEvent) {
    e.preventDefault();
    const v = lerValor(valor);
    if (!(v >= 0)) {
      avisar("erro", "Valor inválido");
      return;
    }
    const av = { id: d.novoId(), data, valor: v };
    if (alvo.tipo === "bem")
      d.setBens((bs) =>
        bs.map((b) => (b.id === alvo.x.id ? { ...b, avaliacoes: [...b.avaliacoes, av] } : b)),
      );
    else
      d.setDividas((ds) =>
        ds.map((x) => (x.id === alvo.x.id ? { ...x, saldos: [...x.saldos, av] } : x)),
      );
    avisar("sucesso", "Valor atualizado", `${alvo.x.nome}: ${brl(v)}`);
    fechar();
  }
  return (
    <Janela
      aberta
      fechar={fechar}
      titulo={
        alvo.tipo === "bem" ? `Quanto vale ${alvo.x.nome}?` : `Quanto falta de ${alvo.x.nome}?`
      }
      descricao={`Valor atual: ${brl(atual)}`}
    >
      <form onSubmit={salvar} className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Campo rotulo="Novo valor (R$)">
            <CampoValor valor={valor} onChange={setValor} />
          </Campo>
          <Campo rotulo="Em">
            <input
              type="date"
              required
              value={data}
              onChange={(e) => setData(e.target.value)}
              className={inp}
            />
          </Campo>
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" className={btn2} onClick={fechar}>
            Cancelar
          </button>
          <button className={btn}>Atualizar</button>
        </div>
      </form>
    </Janela>
  );
}
