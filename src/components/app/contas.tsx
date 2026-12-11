import { useState } from "react";
import { Plus, ArrowLeftRight, Pencil, Trash2 } from "lucide-react";
import { useDados } from "@/components/app/dados";
import {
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
  lerValor,
  Selecao,
  valorTexto,
  Vazio,
} from "@/components/app/ui";
import { brl, dataBR } from "@/lib/formatar";
import { saldosDasContas, somaSaldos, TIPOS_CONTA, type Conta, type Transf } from "@/lib/financas";
import { avisar } from "@/lib/avisar";

export function ContasTab() {
  const d = useDados();
  const saldos = saldosDasContas(d.contas, d.lancs, d.transf);
  const [conta, setConta] = useState<Partial<Conta> | null>(null);
  const [transf, setTransf] = useState(false);
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Kpi id="contas-total" label="Saldo somado das contas" valor={brl(somaSaldos(saldos))} />
      </div>
      <Card
        titulo="Contas e carteiras"
        acao={
          <div className="flex gap-2">
            <button className={btn2} onClick={() => setTransf(true)} disabled={d.contas.length < 2}>
              <ArrowLeftRight size={15} />
              Transferir
            </button>
            <button className={btn} onClick={() => setConta({})}>
              <Plus size={15} />
              Nova conta
            </button>
          </div>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {saldos.map((s) => (
            <div key={s.id} className="rounded-lg border border-border p-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-medium">{s.nome}</p>
                  <p className="text-xs text-muted-foreground">{s.tipo}</p>
                </div>
                <div className="flex">
                  <button
                    className={btnMini}
                    aria-label="Editar conta"
                    onClick={() => setConta(d.contas.find((c) => c.id === s.id) ?? null)}
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    className={btnMini}
                    aria-label="Excluir conta"
                    onClick={() => {
                      if (
                        d.lancs.some((l) => l.conta === s.id) ||
                        d.transf.some((t) => t.de === s.id || t.para === s.id)
                      ) {
                        avisar(
                          "erro",
                          "Esta conta tem lançamentos",
                          "Mova ou exclua os lançamentos dela antes.",
                        );
                        return;
                      }
                      if (confirmar(`Excluir a conta ${s.nome}?`))
                        d.excluir(
                          "contas",
                          d.contas.find((c) => c.id === s.id)!,
                        );
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
              <p
                className={`mt-2 text-xl font-bold tabular-nums ${s.saldo < 0 ? "text-red-600" : ""}`}
              >
                {brl(s.saldo)}
              </p>
              <p className="text-xs text-muted-foreground">
                Inicial {brl(s.inicial)} · entrou {brl(s.entrou)} · saiu {brl(s.saiu)}
              </p>
            </div>
          ))}
        </div>
      </Card>
      <Card titulo="Transferências entre contas">
        {!d.transf.length ? (
          <Vazio>
            Nenhuma transferência. Elas mudam o saldo de cada conta, mas não contam como gasto.
          </Vazio>
        ) : (
          <ul className="divide-y divide-border text-sm">
            {[...d.transf]
              .sort((a, b) => b.data.localeCompare(a.data))
              .map((t) => (
                <li key={t.id} className="flex items-center gap-3 py-2">
                  <span className="w-20 text-xs text-muted-foreground">{dataBR(t.data)}</span>
                  <span className="flex-1">
                    {d.nomeConta(t.de)} → {d.nomeConta(t.para)}
                    {t.obs ? <span className="text-muted-foreground"> · {t.obs}</span> : null}
                  </span>
                  <span className="tabular-nums">{brl(t.valor)}</span>
                  <button
                    className={btnMini}
                    aria-label="Excluir transferência"
                    onClick={() => {
                      if (confirmar("Excluir esta transferência?")) d.excluir("transf", t);
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                </li>
              ))}
          </ul>
        )}
      </Card>
      {conta && <FormConta inicial={conta} fechar={() => setConta(null)} />}
      {transf && <FormTransf fechar={() => setTransf(false)} />}
    </div>
  );
}

function FormConta({ inicial, fechar }: { inicial: Partial<Conta>; fechar: () => void }) {
  const d = useDados();
  const [nome, setNome] = useState(inicial.nome ?? "");
  const [tipo, setTipo] = useState(inicial.tipo ?? TIPOS_CONTA[0]!);
  const [saldo, setSaldo] = useState(valorTexto(inicial.inicial));
  function salvar(e: React.FormEvent) {
    e.preventDefault();
    const c: Conta = {
      id: inicial.id ?? d.novoId(),
      nome: nome.trim(),
      tipo,
      inicial: lerValor(saldo || "0") || 0,
    };
    d.setContas((x) => ({
      ...x,
      contas: inicial.id ? x.contas.map((y) => (y.id === c.id ? c : y)) : [...x.contas, c],
    }));
    fechar();
  }
  return (
    <Janela aberta fechar={fechar} titulo={inicial.id ? "Editar conta" : "Nova conta"}>
      <form onSubmit={salvar} className="space-y-3">
        <Campo rotulo="Nome">
          <input
            required
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            className={inp}
            placeholder="Ex.: Itaú corrente"
          />
        </Campo>
        <Campo rotulo="Tipo">
          <Selecao valor={tipo} onChange={setTipo} opcoes={TIPOS_CONTA} />
        </Campo>
        <Campo
          rotulo="Saldo inicial (R$)"
          dica="O saldo no dia em que começou a usar o app. Pode ser negativo."
        >
          <input
            inputMode="decimal"
            value={saldo}
            onChange={(e) => setSaldo(e.target.value)}
            className={inp}
            placeholder="0,00"
          />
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

function FormTransf({ fechar }: { fechar: () => void }) {
  const d = useDados();
  const [de, setDe] = useState(d.contas[0]?.id ?? "");
  const [para, setPara] = useState(d.contas[1]?.id ?? "");
  const [valor, setValor] = useState("");
  const [data, setData] = useState(d.hoje);
  const [obs, setObs] = useState("");
  function salvar(e: React.FormEvent) {
    e.preventDefault();
    const v = lerValor(valor);
    if (de === para) {
      avisar("erro", "Escolha contas diferentes");
      return;
    }
    if (!(v > 0)) {
      avisar("erro", "Informe o valor");
      return;
    }
    const t: Transf = { id: d.novoId(), data, de, para, valor: v, obs: obs.trim() || undefined };
    d.setContas((x) => ({ ...x, transf: [t, ...x.transf] }));
    avisar("sucesso", "Transferência registrada");
    fechar();
  }
  const ops = d.contas.map((c) => [c.id, c.nome] as [string, string]);
  return (
    <Janela aberta fechar={fechar} titulo="Transferir entre contas">
      <form onSubmit={salvar} className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Campo rotulo="De">
            <Selecao valor={de} onChange={setDe} opcoes={ops} />
          </Campo>
          <Campo rotulo="Para">
            <Selecao valor={para} onChange={setPara} opcoes={ops} />
          </Campo>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Campo rotulo="Valor (R$)">
            <CampoValor valor={valor} onChange={setValor} />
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
        </div>
        <Campo rotulo="Observação">
          <input value={obs} onChange={(e) => setObs(e.target.value)} className={inp} />
        </Campo>
        <div className="flex justify-end gap-2">
          <button type="button" className={btn2} onClick={fechar}>
            Cancelar
          </button>
          <button className={btn}>Transferir</button>
        </div>
      </form>
    </Janela>
  );
}
