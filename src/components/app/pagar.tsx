import { useState } from "react";
import { Plus, Repeat, Check, Undo2, Pencil, Trash2, Bell } from "lucide-react";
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
import { brl, dataBR } from "@/lib/formatar";
import {
  desfazerPagamento,
  pagarConta,
  statusPagar,
  type ContaPagar,
  type Recorrente,
} from "@/lib/contas-pagar";
import { LEMBRAR_PADRAO, textoVencimento } from "@/lib/lembretes";
import type { Anexo } from "@/lib/financas";
import { avisar } from "@/lib/avisar";

const COR = {
  vencida: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300",
  "vence-hoje": "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
  "a-vencer": "bg-muted text-muted-foreground",
  paga: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
};

export function PagarTab() {
  const d = useDados();
  const [ver, setVer] = useState<"abertas" | "pagas">("abertas");
  const [form, setForm] = useState<Partial<ContaPagar> | null>(null);
  const [rec, setRec] = useState<Partial<Recorrente> | null>(null);
  const [pagando, setPagando] = useState<ContaPagar | null>(null);
  const abertas = d.pagar
    .filter((c) => !c.pagoEm)
    .sort((a, b) => a.vencimento.localeCompare(b.vencimento));
  const pagas = d.pagar
    .filter((c) => c.pagoEm)
    .sort((a, b) => (b.pagoEm ?? "").localeCompare(a.pagoEm ?? ""))
    .slice(0, 100);
  const totalAberto = abertas.reduce((t, c) => t + c.valor, 0);
  const vencidas = abertas.filter((c) => c.vencimento < d.hoje);
  const lista = ver === "abertas" ? abertas : pagas;

  function desfazer(c: ContaPagar) {
    if (!confirmar(`Desfazer o pagamento de "${c.descricao}"? O gasto gerado vai para a lixeira.`))
      return;
    const l = d.lancs.find((x) => x.id === c.despesaId);
    d.setPagar((ps) => ps.map((p) => (p.id === c.id ? desfazerPagamento(p) : p)));
    if (l) {
      d.setLancs((ls) => ls.filter((x) => x.id !== l.id));
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="text-xs text-muted-foreground">Em aberto</p>
          <p className="text-2xl font-bold tabular-nums">{brl(totalAberto)}</p>
          <p className="text-xs text-muted-foreground">{abertas.length} conta(s)</p>
        </div>
        <div
          className={`rounded-xl border p-4 ${vencidas.length ? "border-red-300 bg-red-50 dark:border-red-900 dark:bg-red-950/40" : "border-border bg-card"}`}
        >
          <p className="text-xs text-muted-foreground">Vencidas</p>
          <p className="text-2xl font-bold tabular-nums">{vencidas.length}</p>
          <p className="text-xs text-muted-foreground">
            {brl(vencidas.reduce((t, c) => t + c.valor, 0))}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="text-xs text-muted-foreground">Recorrentes ativas</p>
          <p className="text-2xl font-bold tabular-nums">{d.recs.filter((r) => r.ativo).length}</p>
          <p className="text-xs text-muted-foreground">geram a conta todo mês sozinhas</p>
        </div>
      </div>
      <Card
        titulo={
          <div className="flex gap-1 rounded-lg bg-muted p-1 text-sm">
            {(["abertas", "pagas"] as const).map((v) => (
              <button
                key={v}
                onClick={() => setVer(v)}
                className={`rounded-md px-3 py-1 ${ver === v ? "bg-card shadow-sm" : "text-muted-foreground"}`}
              >
                {v === "abertas" ? "A pagar" : "Pagas"}
              </button>
            ))}
          </div>
        }
        acao={
          <div className="flex gap-2">
            <button className={btn2} onClick={() => setRec({})}>
              <Repeat size={15} />
              Recorrente
            </button>
            <button className={btn} onClick={() => setForm({})}>
              <Plus size={15} />
              Nova conta
            </button>
          </div>
        }
      >
        {!lista.length ? (
          <Vazio>
            {ver === "abertas"
              ? "Nenhuma conta a pagar. Cadastre boletos e faturas para receber lembretes antes do vencimento."
              : "Nenhuma conta paga ainda."}
          </Vazio>
        ) : (
          <ul className="divide-y divide-border">
            {lista.map((c) => {
              const st = statusPagar(c, d.hoje);
              return (
                <li key={c.id} className="flex flex-wrap items-center gap-3 py-2.5">
                  <span
                    className={`w-24 shrink-0 rounded-md px-2 py-1 text-center text-xs font-medium ${COR[st]}`}
                  >
                    {c.pagoEm
                      ? `paga ${dataBR(c.pagoEm).slice(0, 5)}`
                      : dataBR(c.vencimento).slice(0, 5)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {c.descricao}
                      {c.fornecedor ? (
                        <span className="text-muted-foreground"> · {c.fornecedor}</span>
                      ) : null}{" "}
                      <MarcaAnexos anexos={c.anexos} />
                      {c.recorrenteId && (
                        <Repeat size={12} className="ml-1 inline text-muted-foreground" />
                      )}
                    </p>
                    <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                      {c.tipo}
                      {!c.pagoEm && (
                        <>
                          {" "}
                          · {textoVencimento(c.vencimento, d.hoje)} · <Bell size={11} />
                          {c.lembrarDias ?? LEMBRAR_PADRAO}d antes
                        </>
                      )}{" "}
                      <Autoria por={c.por} />
                    </p>
                  </div>
                  <p className="text-sm font-semibold tabular-nums">{brl(c.valor)}</p>
                  <div className="flex">
                    {c.pagoEm ? (
                      <button className={btnMini} onClick={() => desfazer(c)}>
                        <Undo2 size={14} className="mr-1 inline" />
                        Desfazer
                      </button>
                    ) : (
                      <button
                        className={`${btnMini} text-emerald-700 dark:text-emerald-400`}
                        onClick={() => setPagando(c)}
                      >
                        <Check size={14} className="mr-1 inline" />
                        Paguei
                      </button>
                    )}
                    {!c.pagoEm && (
                      <button className={btnMini} aria-label="Editar" onClick={() => setForm(c)}>
                        <Pencil size={14} />
                      </button>
                    )}
                    <button
                      className={btnMini}
                      aria-label="Excluir"
                      onClick={() => {
                        if (confirmar(`Excluir "${c.descricao}"?`)) d.excluir("pagar", c);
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
      {!!d.recs.length && (
        <Card titulo="Contas recorrentes">
          <ul className="divide-y divide-border text-sm">
            {d.recs.map((r) => (
              <li key={r.id} className="flex items-center gap-3 py-2">
                <span className="flex-1">
                  <b className={r.ativo ? "" : "text-muted-foreground line-through"}>
                    {r.descricao}
                  </b>{" "}
                  <span className="text-muted-foreground">
                    · todo dia {r.dia} · {r.tipo}
                    {r.fim ? ` · até ${r.fim}` : ""}
                  </span>
                </span>
                <span className="tabular-nums">{brl(r.valor)}</span>
                <button
                  className={btnMini}
                  onClick={() =>
                    d.setRecs((rs) =>
                      rs.map((x) => (x.id === r.id ? { ...x, ativo: !x.ativo } : x)),
                    )
                  }
                >
                  {r.ativo ? "Pausar" : "Reativar"}
                </button>
                <button className={btnMini} aria-label="Editar" onClick={() => setRec(r)}>
                  <Pencil size={14} />
                </button>
                <button
                  className={btnMini}
                  aria-label="Excluir"
                  onClick={() => {
                    if (
                      confirmar(
                        `Excluir a recorrente "${r.descricao}"? As contas já geradas continuam.`,
                      )
                    )
                      d.excluir("recorrentes", r);
                  }}
                >
                  <Trash2 size={14} />
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {form && <FormConta inicial={form} fechar={() => setForm(null)} />}
      {rec && <FormRecorrente inicial={rec} fechar={() => setRec(null)} />}
      {pagando && <FormPagar conta={pagando} fechar={() => setPagando(null)} />}
    </div>
  );
}

function FormConta({ inicial, fechar }: { inicial: Partial<ContaPagar>; fechar: () => void }) {
  const d = useDados();
  const [descricao, setDescricao] = useState(inicial.descricao ?? "");
  const [fornecedor, setFornecedor] = useState(inicial.fornecedor ?? "");
  const [valor, setValor] = useState(valorTexto(inicial.valor));
  const [vencimento, setVencimento] = useState(inicial.vencimento ?? d.hoje);
  const [tipo, setTipo] = useState(inicial.tipo ?? d.cats.despesas[0] ?? "");
  const [conta, setConta] = useState(inicial.conta ?? "");
  const [forma, setForma] = useState(inicial.forma ?? "");
  const [lembrar, setLembrar] = useState(String(inicial.lembrarDias ?? LEMBRAR_PADRAO));
  const [anexos, setAnexos] = useState<Anexo[]>(inicial.anexos ?? []);
  function salvar(e: React.FormEvent) {
    e.preventDefault();
    const v = lerValor(valor);
    if (!(v > 0)) {
      avisar("erro", "Informe o valor");
      return;
    }
    const c: ContaPagar = {
      ...(inicial as ContaPagar),
      id: inicial.id ?? d.novoId(),
      descricao: descricao.trim(),
      fornecedor: fornecedor.trim() || undefined,
      valor: v,
      vencimento,
      tipo,
      conta: conta || undefined,
      forma: forma || undefined,
      lembrarDias: Math.max(0, Number(lembrar) || 0),
      anexos,
      por: inicial.por ?? d.eu,
    };
    d.setPagar((ps) => (inicial.id ? ps.map((p) => (p.id === c.id ? c : p)) : [...ps, c]));
    avisar(
      "sucesso",
      inicial.id ? "Conta atualizada" : "Conta cadastrada",
      `Lembrete ${c.lembrarDias} dia(s) antes do vencimento.`,
    );
    fechar();
  }
  return (
    <Janela
      aberta
      fechar={fechar}
      titulo={inicial.id ? "Editar conta a pagar" : "Nova conta a pagar"}
    >
      <form onSubmit={salvar} className="space-y-3">
        <Campo rotulo="Descrição">
          <input
            required
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            className={inp}
            placeholder="Ex.: Fatura do cartão, IPTU, escola"
          />
        </Campo>
        <Campo rotulo="Para quem (opcional)">
          <input
            value={fornecedor}
            onChange={(e) => setFornecedor(e.target.value)}
            className={inp}
          />
        </Campo>
        <div className="grid grid-cols-2 gap-3">
          <Campo rotulo="Valor (R$)">
            <CampoValor valor={valor} onChange={setValor} />
          </Campo>
          <Campo rotulo="Vencimento">
            <input
              type="date"
              required
              value={vencimento}
              onChange={(e) => setVencimento(e.target.value)}
              className={inp}
            />
          </Campo>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Campo rotulo="Categoria">
            <Selecao valor={tipo} onChange={setTipo} opcoes={d.cats.despesas} />
          </Campo>
          <Campo rotulo="Lembrar quantos dias antes">
            <input
              type="number"
              min={0}
              max={60}
              value={lembrar}
              onChange={(e) => setLembrar(e.target.value)}
              className={inp}
            />
          </Campo>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Campo rotulo="Pagar pela conta">
            <Selecao
              valor={conta}
              onChange={setConta}
              opcoes={d.contas.map((c) => [c.id, c.nome])}
              vazio="Escolher na hora"
            />
          </Campo>
          <Campo rotulo="Forma">
            <Selecao valor={forma} onChange={setForma} opcoes={d.formas} vazio="—" />
          </Campo>
        </div>
        <Campo rotulo="Boleto, fatura ou nota">
          <CampoAnexos anexos={anexos} onChange={setAnexos} />
        </Campo>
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

function FormRecorrente({ inicial, fechar }: { inicial: Partial<Recorrente>; fechar: () => void }) {
  const d = useDados();
  const [descricao, setDescricao] = useState(inicial.descricao ?? "");
  const [valor, setValor] = useState(valorTexto(inicial.valor));
  const [dia, setDia] = useState(String(inicial.dia ?? 10));
  const [tipo, setTipo] = useState(inicial.tipo ?? d.cats.despesas[0] ?? "");
  const [conta, setConta] = useState(inicial.conta ?? "");
  const [forma, setForma] = useState(inicial.forma ?? "");
  const [inicio, setInicio] = useState(inicial.inicio ?? d.hoje.slice(0, 7));
  const [fim, setFim] = useState(inicial.fim ?? "");
  const [lembrar, setLembrar] = useState(String(inicial.lembrarDias ?? LEMBRAR_PADRAO));
  function salvar(e: React.FormEvent) {
    e.preventDefault();
    const v = lerValor(valor);
    if (!(v > 0)) {
      avisar("erro", "Informe o valor");
      return;
    }
    const r: Recorrente = {
      ...(inicial as Recorrente),
      id: inicial.id ?? d.novoId(),
      descricao: descricao.trim(),
      valor: v,
      dia: Math.min(31, Math.max(1, Number(dia) || 1)),
      tipo,
      conta: conta || undefined,
      forma: forma || undefined,
      inicio,
      fim: fim || undefined,
      ativo: inicial.ativo ?? true,
      gerados: inicial.gerados ?? [],
      lembrarDias: Math.max(0, Number(lembrar) || 0),
    };
    d.setRecs((rs) => (inicial.id ? rs.map((x) => (x.id === r.id ? r : x)) : [...rs, r]));
    avisar("sucesso", "Recorrente salva", "A conta de cada mês aparece sozinha em A pagar.");
    fechar();
  }
  return (
    <Janela
      aberta
      fechar={fechar}
      titulo={inicial.id ? "Editar recorrente" : "Nova conta recorrente"}
      descricao="Aluguel, condomínio, escola, assinaturas: a conta do mês é criada sozinha."
    >
      <form onSubmit={salvar} className="space-y-3">
        <Campo rotulo="Descrição">
          <input
            required
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            className={inp}
          />
        </Campo>
        <div className="grid grid-cols-3 gap-3">
          <Campo rotulo="Valor (R$)">
            <CampoValor valor={valor} onChange={setValor} />
          </Campo>
          <Campo rotulo="Dia do vencimento">
            <input
              type="number"
              min={1}
              max={31}
              value={dia}
              onChange={(e) => setDia(e.target.value)}
              className={inp}
            />
          </Campo>
          <Campo rotulo="Lembrar (dias antes)">
            <input
              type="number"
              min={0}
              max={60}
              value={lembrar}
              onChange={(e) => setLembrar(e.target.value)}
              className={inp}
            />
          </Campo>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Campo rotulo="Categoria">
            <Selecao valor={tipo} onChange={setTipo} opcoes={d.cats.despesas} />
          </Campo>
          <Campo rotulo="Conta">
            <Selecao
              valor={conta}
              onChange={setConta}
              opcoes={d.contas.map((c) => [c.id, c.nome])}
              vazio="Escolher na hora"
            />
          </Campo>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <Campo rotulo="Forma">
            <Selecao valor={forma} onChange={setForma} opcoes={d.formas} vazio="—" />
          </Campo>
          <Campo rotulo="Começa em">
            <input
              type="month"
              required
              value={inicio}
              onChange={(e) => setInicio(e.target.value)}
              className={inp}
            />
          </Campo>
          <Campo rotulo="Termina em">
            <input
              type="month"
              value={fim}
              onChange={(e) => setFim(e.target.value)}
              className={inp}
            />
          </Campo>
        </div>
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

function FormPagar({ conta, fechar }: { conta: ContaPagar; fechar: () => void }) {
  const d = useDados();
  const [data, setData] = useState(d.hoje);
  const [valor, setValor] = useState(valorTexto(conta.valor));
  const [contaId, setContaId] = useState(conta.conta ?? d.contas[0]?.id ?? "");
  const [forma, setForma] = useState(conta.forma ?? "");
  const [anexos, setAnexos] = useState<Anexo[]>(conta.anexos ?? []);
  function salvar(e: React.FormEvent) {
    e.preventDefault();
    const v = lerValor(valor);
    if (!(v > 0)) {
      avisar("erro", "Informe o valor pago");
      return;
    }
    const r = pagarConta(
      { ...conta, anexos },
      data,
      contaId || undefined,
      forma || undefined,
      d.novoId,
      { valor: v },
      d.eu,
    );
    d.setPagar((ps) => ps.map((p) => (p.id === conta.id ? r.conta : p)));
    d.setLancs((ls) => [r.despesa, ...ls]);
    avisar("sucesso", "Conta paga", `${conta.descricao} · ${brl(v)} entrou nos gastos.`);
    fechar();
  }
  return (
    <Janela
      aberta
      fechar={fechar}
      titulo={`Pagar: ${conta.descricao}`}
      descricao="O pagamento vira um gasto na conta escolhida. Anexe o comprovante."
    >
      <form onSubmit={salvar} className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Campo rotulo="Valor pago (R$)">
            <CampoValor valor={valor} onChange={setValor} />
          </Campo>
          <Campo rotulo="Pago em">
            <input
              type="date"
              required
              value={data}
              onChange={(e) => setData(e.target.value)}
              className={inp}
            />
          </Campo>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Campo rotulo="Saiu da conta">
            <Selecao
              valor={contaId}
              onChange={setContaId}
              opcoes={d.contas.map((c) => [c.id, c.nome])}
            />
          </Campo>
          <Campo rotulo="Forma">
            <Selecao valor={forma} onChange={setForma} opcoes={d.formas} vazio="—" />
          </Campo>
        </div>
        <Campo rotulo="Comprovante">
          <CampoAnexos anexos={anexos} onChange={setAnexos} />
        </Campo>
        <div className="flex justify-end gap-2">
          <button type="button" className={btn2} onClick={fechar}>
            Cancelar
          </button>
          <button className={btn}>Confirmar pagamento</button>
        </div>
      </form>
    </Janela>
  );
}
