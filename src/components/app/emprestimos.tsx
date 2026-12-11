import { useState } from "react";
import { HandCoins, Pencil, Plus, Trash2, Undo2 } from "lucide-react";
import { useDados } from "@/components/app/dados";
import {
  Autoria,
  btn,
  btn2,
  btnMini,
  Campo,
  CampoValor,
  Card,
  confirmar,
  inp,
  Janela,
  Kpi,
  lerNumero,
  lerValor,
  Selecao,
  valorTexto,
  Vazio,
} from "@/components/app/ui";
import { brl, dataBR, somarDias } from "@/lib/formatar";
import {
  aReceberEm,
  calcularEmprestimo,
  dividirPagamento,
  type Emprestimo,
  type StatusEmp,
} from "@/lib/emprestimos";
import { avisar } from "@/lib/avisar";

const TOM: Record<StatusEmp, string> = {
  "Em dia": "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300",
  Atrasado: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300",
  Quitado: "bg-muted text-muted-foreground",
};
const pctTxt = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 4 });

export function EmprestimosTab() {
  const d = useDados();
  const [form, setForm] = useState<Partial<Emprestimo> | null>(null);
  const [receber, setReceber] = useState<Emprestimo | null>(null);
  const [verQuitados, setVerQuitados] = useState(false);

  const linhas = d.emprestimos
    .map((e) => ({ e, c: calcularEmprestimo(e, d.hoje) }))
    .sort((a, b) => b.e.data.localeCompare(a.e.data));
  const abertos = linhas.filter((l) => l.c.status !== "Quitado");
  const quitados = linhas.filter((l) => l.c.status === "Quitado");
  const jurosRecebidos = linhas.reduce((s, l) => s + l.c.jurosRecebidos, 0);
  const atualizar = (id: string, p: Partial<Emprestimo>) =>
    d.setEmprestimos((s) => s.map((x) => (x.id === id ? { ...x, ...p } : x)));

  const lista = (ls: typeof linhas) => (
    <ul className="divide-y divide-border">
      {ls.map(({ e, c }) => (
        <li key={e.id} className="py-3">
          <div className="flex flex-wrap items-start gap-3">
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-2 font-medium">
                {e.pessoa}
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${TOM[c.status]}`}
                >
                  {c.status}
                  {c.atraso > 0 ? ` · ${c.atraso} dias` : ""}
                </span>
              </p>
              <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                {brl(e.valor)} em {dataBR(e.data)} · vence {dataBR(e.vencimento)} ·{" "}
                {pctTxt(e.juros)}% ao mês
                {e.multaDia ? ` · atraso ${pctTxt(e.multaDia)}% ao dia` : ""} ·{" "}
                {d.nomeConta(e.conta)} <Autoria por={e.por} />
              </p>
              {e.obs && <p className="text-xs text-muted-foreground">{e.obs}</p>}
            </div>
            <div className="text-right text-sm tabular-nums">
              <p>
                Total <b>{brl(c.total)}</b>
              </p>
              <p className="text-xs text-muted-foreground">
                pago {brl(c.pago)} · falta <b className="text-foreground">{brl(c.resta)}</b>
              </p>
            </div>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-1">
            {c.status !== "Quitado" && (
              <button className={btn} onClick={() => setReceber(e)}>
                <HandCoins size={14} />
                Receber
              </button>
            )}
            <button
              className={btnMini}
              onClick={() => {
                if (e.quitadoEm) atualizar(e.id, { quitadoEm: undefined });
                else if (
                  confirmar(
                    `Dar o empréstimo de ${e.pessoa} como quitado? O que falta (${brl(c.resta)}) deixa de ser cobrado.`,
                  )
                )
                  atualizar(e.id, { quitadoEm: d.hoje });
              }}
            >
              {e.quitadoEm ? "Reabrir" : "Dar como quitado"}
            </button>
            <button className={btnMini} aria-label="Editar empréstimo" onClick={() => setForm(e)}>
              <Pencil size={14} />
            </button>
            <button
              className={btnMini}
              aria-label="Excluir empréstimo"
              onClick={() => {
                if (
                  confirmar(
                    `Excluir o empréstimo de ${e.pessoa}? A saída do dinheiro e os pagamentos somem das contas junto.`,
                  )
                )
                  d.excluir("emprestimos", e);
              }}
            >
              <Trash2 size={14} />
            </button>
          </div>
          {e.pagamentos.length > 0 && (
            <ul className="mt-2 space-y-0.5 rounded-lg bg-muted/40 p-2 text-xs">
              {e.pagamentos.map((p, i) => (
                <li key={p.id} className="flex flex-wrap items-center gap-2">
                  <span className="w-12 text-muted-foreground">{dataBR(p.data).slice(0, 5)}</span>
                  <span className="font-medium tabular-nums">{brl(p.valor)}</span>
                  <span className="text-muted-foreground">
                    {p.principal > 0 && `devolve ${brl(p.principal)}`}
                    {p.principal > 0 && p.juros > 0 && " · "}
                    {p.juros > 0 && `juros ${brl(p.juros)}`}
                  </span>
                  <Autoria por={p.por} />
                  {i === e.pagamentos.length - 1 && (
                    <button
                      className="ml-auto inline-flex items-center gap-1 text-muted-foreground hover:text-red-600"
                      onClick={() => {
                        if (confirmar(`Desfazer o pagamento de ${brl(p.valor)}?`))
                          atualizar(e.id, { pagamentos: e.pagamentos.slice(0, -1) });
                      }}
                    >
                      <Undo2 size={12} />
                      Desfazer
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ul>
  );

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi
          id="emp-aberto"
          label="Emprestado (ainda na rua)"
          valor={brl(aReceberEm(d.emprestimos, d.hoje))}
          icone={<HandCoins size={14} />}
          sub="Conta no patrimônio"
        />
        <Kpi
          id="emp-falta"
          label="Falta receber (com juros)"
          valor={brl(abertos.reduce((s, l) => s + l.c.resta, 0))}
        />
        <Kpi id="emp-juros" label="Juros já recebidos" valor={brl(jurosRecebidos)} tom="bom" />
        <Kpi
          id="emp-atraso"
          label="Atrasados"
          valor={String(abertos.filter((l) => l.c.status === "Atrasado").length)}
          tom={abertos.some((l) => l.c.status === "Atrasado") ? "ruim" : "neutro"}
        />
      </div>
      <Card
        titulo="Empréstimos em aberto"
        acao={
          <button className={btn} onClick={() => setForm({})}>
            <Plus size={15} />
            Novo empréstimo
          </button>
        }
      >
        {abertos.length ? (
          lista(abertos)
        ) : (
          <Vazio>
            Registre aqui o dinheiro emprestado a juros. O valor sai da conta escolhida, os
            pagamentos voltam para ela e só os juros contam como ganho.
          </Vazio>
        )}
      </Card>
      {quitados.length > 0 && (
        <Card
          titulo={`Quitados (${quitados.length})`}
          acao={
            <button className={btnMini} onClick={() => setVerQuitados((v) => !v)}>
              {verQuitados ? "Esconder" : "Mostrar"}
            </button>
          }
        >
          {verQuitados ? lista(quitados) : null}
        </Card>
      )}
      {form && <FormEmprestimo inicial={form} fechar={() => setForm(null)} />}
      {receber && <Receber e={receber} fechar={() => setReceber(null)} />}
    </div>
  );
}

function FormEmprestimo({ inicial, fechar }: { inicial: Partial<Emprestimo>; fechar: () => void }) {
  const d = useDados();
  const [pessoa, setPessoa] = useState(inicial.pessoa ?? "");
  const [valor, setValor] = useState(valorTexto(inicial.valor));
  const [data, setData] = useState(inicial.data ?? d.hoje);
  const [vencimento, setVencimento] = useState(inicial.vencimento ?? somarDias(d.hoje, 30));
  const [juros, setJuros] = useState(valorTexto(inicial.juros));
  const [multa, setMulta] = useState(valorTexto(inicial.multaDia));
  const [conta, setConta] = useState(inicial.conta ?? d.contas[0]?.id ?? "");
  const [obs, setObs] = useState(inicial.obs ?? "");
  const v = lerValor(valor),
    j = lerNumero(juros || "0"),
    m = lerNumero(multa || "0");
  const previa =
    v > 0 && vencimento >= data
      ? calcularEmprestimo(
          {
            id: "",
            pessoa,
            valor: v,
            data,
            vencimento,
            juros: j || 0,
            multaDia: 0,
            conta,
            pagamentos: [],
          },
          data,
        )
      : null;

  return (
    <Janela aberta fechar={fechar} titulo={inicial.id ? "Editar empréstimo" : "Novo empréstimo"}>
      <form
        className="space-y-3"
        onSubmit={(ev) => {
          ev.preventDefault();
          if (!(v > 0)) return avisar("erro", "Informe o valor emprestado");
          if (vencimento < data)
            return avisar("erro", "O vencimento é antes da data do empréstimo");
          if (Number.isNaN(j) || Number.isNaN(m)) return avisar("erro", "Confira os juros");
          const dados = {
            pessoa: pessoa.trim(),
            valor: v,
            data,
            vencimento,
            juros: j,
            multaDia: m,
            conta,
            obs: obs.trim() || undefined,
          };
          if (inicial.id)
            d.setEmprestimos((s) => s.map((x) => (x.id === inicial.id ? { ...x, ...dados } : x)));
          else
            d.setEmprestimos((s) => [
              { id: d.novoId(), ...dados, pagamentos: [], por: d.eu },
              ...s,
            ]);
          avisar("sucesso", inicial.id ? "Empréstimo atualizado" : "Empréstimo registrado");
          fechar();
        }}
      >
        <Campo rotulo="Para quem">
          <input
            required
            value={pessoa}
            onChange={(e) => setPessoa(e.target.value)}
            className={inp}
          />
        </Campo>
        <div className="grid grid-cols-2 gap-3">
          <Campo rotulo="Valor emprestado (R$)">
            <CampoValor valor={valor} onChange={setValor} />
          </Campo>
          <Campo rotulo="Sai da conta">
            <Selecao
              valor={conta}
              onChange={setConta}
              opcoes={d.contas.map((c) => [c.id, c.nome])}
            />
          </Campo>
          <Campo rotulo="Data">
            <input
              type="date"
              required
              value={data}
              onChange={(e) => setData(e.target.value)}
              className={inp}
            />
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
          <Campo rotulo="Juros % ao mês">
            <input
              inputMode="decimal"
              placeholder="0"
              value={juros}
              onChange={(e) => setJuros(e.target.value)}
              className={inp}
            />
          </Campo>
          <Campo rotulo="Juros de atraso % ao dia">
            <input
              inputMode="decimal"
              placeholder="0"
              value={multa}
              onChange={(e) => setMulta(e.target.value)}
              className={inp}
            />
          </Campo>
        </div>
        <Campo rotulo="Observação">
          <input
            value={obs}
            onChange={(e) => setObs(e.target.value)}
            placeholder="Opcional"
            className={inp}
          />
        </Campo>
        {previa && (
          <p className="rounded-lg bg-muted/50 px-3 py-2 text-sm">
            {previa.prazo} dias · juros de {brl(previa.jurosPrazo)} · recebe{" "}
            <b>{brl(previa.total)}</b> no vencimento.
          </p>
        )}
        <p className="text-xs text-muted-foreground">
          O valor sai da conta e os pagamentos voltam para ela. Só os juros contam como entrada nos
          relatórios; o que falta receber conta no patrimônio.
        </p>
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

function Receber({ e, fechar }: { e: Emprestimo; fechar: () => void }) {
  const d = useDados();
  const c = calcularEmprestimo(e, d.hoje);
  const [valor, setValor] = useState(valorTexto(c.resta));
  const [data, setData] = useState(d.hoje);
  const v = lerValor(valor);
  const partes = v > 0 ? dividirPagamento(e, v) : null;
  return (
    <Janela
      aberta
      fechar={fechar}
      titulo={`Receber de ${e.pessoa}`}
      descricao={`Falta ${brl(c.resta)}`}
    >
      <form
        className="space-y-3"
        onSubmit={(ev) => {
          ev.preventDefault();
          if (!(v > 0) || !partes) return avisar("erro", "Informe o valor recebido");
          d.setEmprestimos((s) =>
            s.map((x) =>
              x.id === e.id
                ? {
                    ...x,
                    pagamentos: [
                      ...x.pagamentos,
                      { id: d.novoId(), data, valor: v, ...partes, por: d.eu },
                    ],
                  }
                : x,
            ),
          );
          avisar("sucesso", "Pagamento registrado", `Entrou em ${d.nomeConta(e.conta)}.`);
          fechar();
        }}
      >
        <div className="grid grid-cols-2 gap-3">
          <Campo rotulo="Valor recebido (R$)">
            <CampoValor valor={valor} onChange={setValor} />
          </Campo>
          <Campo rotulo="Data">
            <input
              type="date"
              required
              value={data}
              onChange={(ev) => setData(ev.target.value)}
              className={inp}
            />
          </Campo>
        </div>
        {partes && (
          <p className="rounded-lg bg-muted/50 px-3 py-2 text-sm">
            {partes.principal > 0 && <>{brl(partes.principal)} devolvem o valor emprestado</>}
            {partes.principal > 0 && partes.juros > 0 && " e "}
            {partes.juros > 0 && (
              <>
                <b>{brl(partes.juros)}</b> são juros (ganho)
              </>
            )}
            . Entra em {d.nomeConta(e.conta)}.
          </p>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" className={btn2} onClick={fechar}>
            Cancelar
          </button>
          <button className={btn}>Registrar</button>
        </div>
      </form>
    </Janela>
  );
}
