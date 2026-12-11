import { useMemo, useState } from "react";
import { Plus, Pencil, Trash2, Search, Download } from "lucide-react";
import { useDados } from "@/components/app/dados";
import {
  Autoria,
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
  lerValor,
  MarcaAnexos,
  Selecao,
  valorTexto,
  Vazio,
} from "@/components/app/ui";
import { DatePeriodFilter } from "@/components/date-period-filter";
import { dentroPeriodo, intervaloPeriodo, type Intervalo, type Periodo } from "@/lib/date-period";
import { useSessao } from "@/lib/casa";
import { brl, dataBR } from "@/lib/formatar";
import {
  NOME_ORIGEM,
  resumir,
  type Anexo,
  type Lancamento,
  type TipoLancamento,
} from "@/lib/financas";
import { precisaAprovacao, type Pedido } from "@/lib/aprovacoes";
import { avisar } from "@/lib/avisar";
import { baixarArquivo, paraXLSX } from "@/lib/exportar";

/** New or edited income/expense. Above the limit, the assistant's expense becomes an approval request instead. */
export function FormLancamento({
  aberto,
  fechar,
  editar,
  tipoInicial = "despesa",
}: {
  aberto: boolean;
  fechar: () => void;
  editar?: Lancamento | undefined;
  tipoInicial?: TipoLancamento;
}) {
  const d = useDados();
  const { sessao } = useSessao();
  const [tipo, setTipo] = useState<TipoLancamento>(editar?.tipo ?? tipoInicial);
  const [data, setData] = useState(editar?.data ?? d.hoje);
  const [descricao, setDescricao] = useState(editar?.descricao ?? "");
  const [categoria, setCategoria] = useState(editar?.categoria ?? "");
  const [valor, setValor] = useState(valorTexto(editar?.valor));
  const [conta, setConta] = useState(editar?.conta ?? d.contas[0]?.id ?? "");
  const [forma, setForma] = useState(editar?.forma ?? "");
  const [obs, setObs] = useState(editar?.obs ?? "");
  const [anexos, setAnexos] = useState<Anexo[]>(editar?.anexos ?? []);
  const cats = tipo === "receita" ? d.cats.receitas : d.cats.despesas;
  const v = lerValor(valor);
  const limite = sessao.casa.limite_aprovacao;
  const vaiPedir = !editar && tipo === "despesa" && precisaAprovacao(sessao.eu.papel, v, limite);

  function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (!(v > 0)) {
      avisar("erro", "Informe um valor maior que zero");
      return;
    }
    const cat = categoria || cats[0] || "";
    if (vaiPedir) {
      const p: Pedido = {
        id: d.novoId(),
        descricao: descricao.trim(),
        valor: v,
        categoria: cat,
        criadoEm: new Date().toISOString(),
        dataPrevista: data,
        justificativa: obs.trim() || undefined,
        anexos,
        por: d.eu,
        status: "pendente",
      };
      d.setPedidos((l) => [p, ...l]);
      avisar(
        "info",
        "Enviado para aprovação",
        `A partir de ${brl(limite)} a pessoa atendida aprova antes. Você registra o gasto depois do "sim".`,
      );
      fechar();
      return;
    }
    const l: Lancamento = {
      ...(editar ?? {}),
      id: editar?.id ?? d.novoId(),
      tipo,
      data,
      descricao: descricao.trim(),
      categoria: cat,
      valor: v,
      conta: conta || undefined,
      forma: forma || undefined,
      obs: obs.trim() || undefined,
      anexos,
      por: editar?.por ?? d.eu,
    };
    d.setLancs((ls) => (editar ? ls.map((x) => (x.id === l.id ? l : x)) : [l, ...ls]));
    avisar(
      "sucesso",
      editar
        ? "Lançamento atualizado"
        : tipo === "receita"
          ? "Entrada registrada"
          : "Gasto registrado",
      `${l.descricao} · ${brl(v)}`,
    );
    fechar();
  }

  return (
    <Janela
      aberta={aberto}
      fechar={fechar}
      titulo={editar ? "Editar lançamento" : "Novo lançamento"}
    >
      <form onSubmit={salvar} className="space-y-3">
        {!editar && (
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1 text-sm">
            {(["despesa", "receita"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setTipo(t);
                  setCategoria("");
                }}
                className={`rounded-md py-1.5 font-medium ${tipo === t ? "bg-card shadow-sm" : "text-muted-foreground"}`}
              >
                {t === "despesa" ? "Gasto" : "Entrada"}
              </button>
            ))}
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Campo rotulo="Valor (R$)">
            <CampoValor valor={valor} onChange={setValor} />
          </Campo>
          <Campo rotulo={vaiPedir ? "Data prevista" : "Data"}>
            <input
              type="date"
              required
              value={data}
              onChange={(e) => setData(e.target.value)}
              className={inp}
            />
          </Campo>
        </div>
        <Campo rotulo="Descrição">
          <input
            required
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            className={inp}
            placeholder={
              tipo === "despesa" ? "Ex.: Supermercado do mês" : "Ex.: Salário de novembro"
            }
          />
        </Campo>
        <div className="grid grid-cols-2 gap-3">
          <Campo rotulo="Categoria">
            <Selecao valor={categoria || cats[0] || ""} onChange={setCategoria} opcoes={cats} />
          </Campo>
          {!vaiPedir && (
            <Campo rotulo="Conta">
              <Selecao
                valor={conta}
                onChange={setConta}
                opcoes={d.contas.map((c) => [c.id, c.nome])}
                vazio="Sem conta"
              />
            </Campo>
          )}
        </div>
        {!vaiPedir && (
          <Campo rotulo="Forma de pagamento">
            <Selecao valor={forma} onChange={setForma} opcoes={d.formas} vazio="—" />
          </Campo>
        )}
        <Campo rotulo={vaiPedir ? "Por que este gasto? (a pessoa atendida vai ler)" : "Observação"}>
          <textarea rows={2} value={obs} onChange={(e) => setObs(e.target.value)} className={inp} />
        </Campo>
        <Campo rotulo="Anexos">
          <CampoAnexos anexos={anexos} onChange={setAnexos} />
        </Campo>
        {vaiPedir && (
          <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">
            Este gasto passa do limite de {brl(limite)}: ele vai como <b>pedido de aprovação</b>{" "}
            para a pessoa atendida.
          </p>
        )}
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className={btn2} onClick={fechar}>
            Cancelar
          </button>
          <button className={btn}>{vaiPedir ? "Pedir aprovação" : "Salvar"}</button>
        </div>
      </form>
    </Janela>
  );
}

export function LancamentosTab() {
  const d = useDados();
  const [periodo, setPeriodo] = useState<Periodo>("mes");
  const [pers, setPers] = useState<Intervalo>({ inicio: d.hoje.slice(0, 8) + "01", fim: d.hoje });
  const [busca, setBusca] = useState("");
  const [tipo, setTipo] = useState<"" | TipoLancamento>("");
  const [cat, setCat] = useState("");
  const [quem, setQuem] = useState("");
  const [form, setForm] = useState<{ editar?: Lancamento } | null>(null);
  const intervalo = intervaloPeriodo(periodo, new Date(`${d.hoje}T12:00:00`), pers);

  const lista = useMemo(() => {
    const b = busca.trim().toLowerCase();
    return d.lancs
      .filter(
        (l) =>
          dentroPeriodo(l.data, intervalo) &&
          (!tipo || l.tipo === tipo) &&
          (!cat || l.categoria === cat) &&
          (!quem || l.por?.papel === quem) &&
          (!b || `${l.descricao} ${l.categoria} ${l.obs ?? ""}`.toLowerCase().includes(b)),
      )
      .sort((a, b) => b.data.localeCompare(a.data));
  }, [d.lancs, intervalo, busca, tipo, cat, quem]);
  const r = resumir(lista, intervalo.inicio, intervalo.fim);

  async function exportar() {
    const blob = await paraXLSX([
      {
        nome: "Lançamentos",
        colunas: [
          "Data",
          "Tipo",
          "Descrição",
          "Categoria",
          "Conta",
          "Forma",
          "Valor",
          "Lançado por",
          "Observação",
        ],
        moeda: [6],
        linhas: lista.map((l) => [
          dataBR(l.data),
          l.tipo === "receita" ? "Entrada" : "Gasto",
          l.descricao,
          l.categoria,
          d.nomeConta(l.conta),
          l.forma ?? "",
          l.tipo === "receita" ? l.valor : -l.valor,
          l.por?.nome ?? "",
          l.obs ?? "",
        ]),
      },
    ]);
    baixarArquivo(blob, `lancamentos-${intervalo.inicio}-a-${intervalo.fim}.xlsx`);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <DatePeriodFilter
          periodo={periodo}
          intervalo={intervalo}
          onChange={(p, i) => {
            setPeriodo(p);
            if (i) setPers(i);
          }}
        />
        <div className="relative min-w-48 flex-1">
          <Search size={15} className="absolute left-3 top-2.5 text-muted-foreground" />
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar"
            className={`${inp} pl-8`}
          />
        </div>
        <select
          value={tipo}
          onChange={(e) => setTipo(e.target.value as "" | TipoLancamento)}
          className={`${inp} w-auto`}
        >
          <option value="">Entradas e gastos</option>
          <option value="despesa">Só gastos</option>
          <option value="receita">Só entradas</option>
        </select>
        <select value={cat} onChange={(e) => setCat(e.target.value)} className={`${inp} w-auto`}>
          <option value="">Todas as categorias</option>
          {[
            ...new Set([
              ...d.cats.despesas,
              ...d.cats.receitas,
              ...d.lancs.filter((l) => l.origem).map((l) => l.categoria),
            ]),
          ].map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select value={quem} onChange={(e) => setQuem(e.target.value)} className={`${inp} w-auto`}>
          <option value="">Lançado por todos</option>
          <option value="assistente">Pela assistente</option>
          <option value="cliente">Pela pessoa atendida</option>
        </select>
        <button className={btn2} onClick={() => void exportar()} disabled={!lista.length}>
          <Download size={15} />
          Planilha
        </button>
        <button className={btn} onClick={() => setForm({})}>
          <Plus size={15} />
          Lançar
        </button>
      </div>
      <div className="grid grid-cols-3 gap-2 text-sm">
        <div className="rounded-lg bg-emerald-50 p-3 dark:bg-emerald-950/40">
          <p className="text-xs text-muted-foreground">Entradas</p>
          <p className="font-semibold tabular-nums">{brl(r.receitas)}</p>
        </div>
        <div className="rounded-lg bg-red-50 p-3 dark:bg-red-950/40">
          <p className="text-xs text-muted-foreground">Gastos</p>
          <p className="font-semibold tabular-nums">{brl(r.despesas)}</p>
        </div>
        <div className="rounded-lg bg-muted p-3">
          <p className="text-xs text-muted-foreground">Resultado</p>
          <p className="font-semibold tabular-nums">{brl(r.saldo)}</p>
        </div>
      </div>
      <Card>
        {!lista.length ? (
          <Vazio>
            Nenhum lançamento neste período. Use <b>Lançar</b> para registrar uma entrada ou um
            gasto.
          </Vazio>
        ) : (
          <ul className="divide-y divide-border">
            {lista.map((l) => (
              <li key={l.id} className="flex items-center gap-3 py-2.5">
                <div className="w-14 shrink-0 text-xs text-muted-foreground">
                  {dataBR(l.data).slice(0, 5)}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    {l.descricao} <MarcaAnexos anexos={l.anexos} />
                  </p>
                  <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                    {l.categoria} · {d.nomeConta(l.conta)}
                    {l.forma ? ` · ${l.forma}` : ""} <Autoria por={l.por} />
                    {l.pedidoId && (
                      <span className="text-emerald-700 dark:text-emerald-400">✓ aprovado</span>
                    )}
                    {l.origem && (
                      <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] font-medium">
                        {NOME_ORIGEM[l.origem.tipo]}
                      </span>
                    )}
                  </p>
                </div>
                <p
                  className={`shrink-0 text-sm font-semibold tabular-nums ${l.tipo === "receita" ? "text-emerald-600 dark:text-emerald-400" : ""}`}
                >
                  {l.tipo === "receita" ? "+" : "−"} {brl(l.valor)}
                </p>
                <div className={`flex shrink-0 ${l.origem ? "invisible" : ""}`}>
                  <button
                    className={btnMini}
                    aria-label="Editar"
                    onClick={() => setForm({ editar: l })}
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    className={btnMini}
                    aria-label="Excluir"
                    onClick={() => {
                      if (confirmar(`Excluir "${l.descricao}"?`)) d.excluir("lancamentos", l);
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
      {form && <FormLancamento aberto fechar={() => setForm(null)} editar={form.editar} />}
    </div>
  );
}
