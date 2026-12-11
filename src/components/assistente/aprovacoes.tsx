import { useContext, useState } from "react";
import { Ban, Check, Receipt, X } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Autoria, btn, btn2, CampoAnexos, inp, ListaAnexos } from "@/components/assistente/ui";
import { CatsCtx, ContasCtx, FormasCtx } from "@/components/painel/contextos";
import { useSessao } from "@/lib/casa";
import { brl, hojeLocal, uid } from "@/lib/formatar";
import { decidir, despesaDoPedido, NOME_STATUS, type Pedido } from "@/lib/aprovacoes";
import type { Anexo, Autor } from "@/lib/papel";
import type { Despesa } from "@/lib/partner-withdrawals";
import { avisar } from "@/lib/avisar";

const COR: Record<Pedido["status"], string> = {
  pendente: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
  aprovado: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  recusado: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300",
  cancelado: "bg-muted text-muted-foreground",
};
const dataBR = (d: string) => d.slice(0, 10).split("-").reverse().join("/");
const lerValor = (s: string) => {
  const t = s.trim().replace(/[R$\s]/g, "");
  const milhar = /^-?\d{1,3}(\.\d{3})+$/.test(t);
  const n = Number(t.includes(",") || milhar ? t.replace(/\./g, "").replace(",", ".") : t);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : NaN;
};

function Janela({
  aberta,
  fechar,
  titulo,
  descricao,
  children,
}: {
  aberta: boolean;
  fechar: () => void;
  titulo: string;
  descricao?: string;
  children: React.ReactNode;
}) {
  return (
    <Dialog
      open={aberta}
      onOpenChange={(v) => {
        if (!v) fechar();
      }}
    >
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{titulo}</DialogTitle>
          {descricao && <DialogDescription>{descricao}</DialogDescription>}
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

/**
 * Spending approval between the assistant and the person she works for. Bigger expenses the
 * assistant launches become requests here; the person approves or refuses with a comment, and
 * the assistant then registers the real expense (it enters the accounts only then).
 */
export function AprovacoesTab({
  pedidos,
  setPedidos,
  despesas,
  onDespesa,
  eu,
}: {
  pedidos: Pedido[];
  setPedidos: (f: (p: Pedido[]) => Pedido[]) => void;
  despesas: { id: string }[];
  onDespesa: (d: Despesa) => void;
  eu: Autor;
}) {
  const { sessao } = useSessao();
  const souCliente = eu.papel === "cliente";
  const [decidindo, setDecidindo] = useState<{ p: Pedido; aprovar: boolean } | null>(null);
  const [registrando, setRegistrando] = useState<Pedido | null>(null);
  const [novo, setNovo] = useState(false);
  const ids = new Set(despesas.map((d) => d.id));
  const pend = pedidos.filter((p) => p.status === "pendente");
  const prontos = pedidos.filter(
    (p) => p.status === "aprovado" && (!p.lancamentoId || !ids.has(p.lancamentoId)),
  );
  const historico = pedidos
    .filter((p) => !pend.includes(p) && !prontos.includes(p))
    .sort((a, b) => (b.decisao?.em ?? b.criadoEm).localeCompare(a.decisao?.em ?? a.criadoEm));
  const limite = sessao.casa.limite_aprovacao;
  const atualizar = (id: string, f: (p: Pedido) => Pedido) =>
    setPedidos((s) => s.map((x) => (x.id === id ? f(x) : x)));

  const Linha = ({ p, acoes }: { p: Pedido; acoes?: React.ReactNode }) => (
    <li className="space-y-1.5 py-3">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-medium">
            {p.descricao}{" "}
            <span className={`ml-1 rounded-md px-1.5 py-0.5 text-xs ${COR[p.status]}`}>
              {NOME_STATUS[p.status]}
            </span>
          </p>
          <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            {p.categoria} · pedido em {dataBR(p.criadoEm)}
            {p.dataPrevista ? ` · para ${dataBR(p.dataPrevista)}` : ""} <Autoria por={p.por} />
          </p>
        </div>
        <p className="font-display text-lg font-bold tabular-nums">{brl(p.valor)}</p>
      </div>
      {p.justificativa && <p className="rounded-md bg-muted/60 p-2 text-sm">“{p.justificativa}”</p>}
      <ListaAnexos anexos={p.anexos} />
      {p.decisao && (
        <p className="text-xs text-muted-foreground">
          {p.status === "aprovado"
            ? "Aprovado"
            : p.status === "recusado"
              ? "Recusado"
              : "Cancelado"}{" "}
          por {p.decisao.por.nome} em {dataBR(p.decisao.em)}
          {p.decisao.comentario ? `: “${p.decisao.comentario}”` : ""}
        </p>
      )}
      {acoes && <div className="flex flex-wrap gap-2 pt-1">{acoes}</div>}
    </li>
  );
  const Bloco = ({
    titulo,
    acao,
    vazio,
    children,
  }: {
    titulo: string;
    acao?: React.ReactNode;
    vazio?: string;
    children?: React.ReactNode;
  }) => (
    <section className="rounded-xl border border-border bg-card p-5">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-lg font-semibold">{titulo}</h2>
        {acao}
      </div>
      {children ?? <p className="py-6 text-center text-sm text-muted-foreground">{vazio}</p>}
    </section>
  );

  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">
        {limite > 0 ? (
          <>
            Gastos lançados pela assistente a partir de{" "}
            <b className="text-foreground">{brl(limite)}</b> precisam de aprovação.{" "}
          </>
        ) : (
          <>
            Sem limite definido: a aprovação é usada só quando a assistente quiser perguntar
            antes.{" "}
          </>
        )}
        O limite fica em <b>Acesso e equipe</b>.
      </p>
      <Bloco
        titulo={souCliente ? "Esperando sua resposta" : "Aguardando aprovação"}
        vazio="Nada esperando aprovação."
        acao={
          !souCliente && (
            <button className={btn} onClick={() => setNovo(true)}>
              Pedir aprovação
            </button>
          )
        }
      >
        {pend.length ? (
          <ul className="divide-y divide-border">
            {pend.map((p) => (
              <Linha
                key={p.id}
                p={p}
                acoes={
                  souCliente ? (
                    <>
                      <button className={btn} onClick={() => setDecidindo({ p, aprovar: true })}>
                        <Check size={15} />
                        Aprovar
                      </button>
                      <button className={btn2} onClick={() => setDecidindo({ p, aprovar: false })}>
                        <X size={15} />
                        Recusar
                      </button>
                    </>
                  ) : (
                    <button
                      className={btn2}
                      onClick={() => {
                        if (confirm("Cancelar este pedido?"))
                          atualizar(p.id, (x) => ({
                            ...x,
                            status: "cancelado",
                            decisao: { em: new Date().toISOString(), por: eu },
                          }));
                      }}
                    >
                      <Ban size={15} />
                      Cancelar pedido
                    </button>
                  )
                }
              />
            ))}
          </ul>
        ) : undefined}
      </Bloco>
      {prontos.length > 0 && (
        <Bloco
          titulo={
            souCliente ? "Aprovados, a assistente vai registrar" : "Aprovados: registrar o gasto"
          }
        >
          <ul className="divide-y divide-border">
            {prontos.map((p) => (
              <Linha
                key={p.id}
                p={p}
                acoes={
                  <button className={btn} onClick={() => setRegistrando(p)}>
                    <Receipt size={15} />
                    Registrar o gasto
                  </button>
                }
              />
            ))}
          </ul>
        </Bloco>
      )}
      <Bloco titulo="Histórico" vazio="As decisões aparecem aqui.">
        {historico.length ? (
          <ul className="divide-y divide-border">
            {historico.slice(0, 50).map((p) => (
              <Linha key={p.id} p={p} />
            ))}
          </ul>
        ) : undefined}
      </Bloco>

      {decidindo && (
        <Decidir
          {...decidindo}
          fechar={() => setDecidindo(null)}
          onOk={(comentario) => {
            atualizar(decidindo.p.id, (x) =>
              decidir(x, decidindo.aprovar, eu, new Date().toISOString(), comentario),
            );
            avisar(
              "sucesso",
              decidindo.aprovar ? "Aprovado" : "Recusado",
              decidindo.aprovar ? "A assistente vai registrar o gasto." : undefined,
            );
            setDecidindo(null);
          }}
        />
      )}
      {registrando && (
        <Registrar
          p={registrando}
          fechar={() => setRegistrando(null)}
          onOk={(data, conta, forma, valor) => {
            const id = uid();
            onDespesa(despesaDoPedido(registrando, id, data, conta, forma, eu, valor));
            atualizar(registrando.id, (x) => ({ ...x, lancamentoId: id }));
            avisar("sucesso", "Gasto registrado", "Entrou nas transações e saiu da conta.");
            setRegistrando(null);
          }}
        />
      )}
      {novo && (
        <NovoPedido
          eu={eu}
          fechar={() => setNovo(false)}
          onOk={(p) => {
            setPedidos((s) => [p, ...s]);
            avisar("sucesso", "Pedido enviado", "Aparece para a pessoa atendida aprovar.");
            setNovo(false);
          }}
        />
      )}
    </div>
  );
}

function Decidir({
  p,
  aprovar,
  fechar,
  onOk,
}: {
  p: Pedido;
  aprovar: boolean;
  fechar: () => void;
  onOk: (comentario: string) => void;
}) {
  const [c, setC] = useState("");
  return (
    <Janela
      aberta
      fechar={fechar}
      titulo={aprovar ? "Aprovar gasto" : "Recusar gasto"}
      descricao={`${p.descricao} · ${brl(p.valor)}`}
    >
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          onOk(c);
        }}
      >
        <label className="block space-y-1 text-sm">
          <span className="font-medium">Comentário {aprovar ? "(opcional)" : ""}</span>
          <textarea
            value={c}
            onChange={(e) => setC(e.target.value)}
            rows={3}
            required={!aprovar}
            placeholder={aprovar ? "Ex.: pode comprar na loja X" : "Por que não?"}
            className={inp}
          />
        </label>
        <div className="flex justify-end gap-2">
          <button type="button" className={btn2} onClick={fechar}>
            Voltar
          </button>
          <button className={btn}>{aprovar ? "Aprovar" : "Recusar"}</button>
        </div>
      </form>
    </Janela>
  );
}

function Registrar({
  p,
  fechar,
  onOk,
}: {
  p: Pedido;
  fechar: () => void;
  onOk: (data: string, conta: string, forma: string | undefined, valor: number) => void;
}) {
  const contas = useContext(ContasCtx);
  const formas = useContext(FormasCtx);
  const [data, setData] = useState(hojeLocal());
  const [conta, setConta] = useState(contas[0]?.id ?? "");
  const [forma, setForma] = useState("");
  const [valor, setValor] = useState(String(p.valor).replace(".", ","));
  return (
    <Janela aberta fechar={fechar} titulo="Registrar o gasto aprovado" descricao={p.descricao}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          const v = lerValor(valor);
          if (!(v > 0)) return avisar("erro", "Informe o valor pago");
          onOk(data, conta, forma || undefined, v);
        }}
      >
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-sm">
            Valor pago (R$)
            <input
              inputMode="decimal"
              required
              value={valor}
              onChange={(e) => setValor(e.target.value)}
              className={inp}
            />
          </label>
          <label className="block text-sm">
            Data
            <input
              type="date"
              required
              value={data}
              onChange={(e) => setData(e.target.value)}
              className={inp}
            />
          </label>
          <label className="block text-sm">
            Conta
            <select value={conta} onChange={(e) => setConta(e.target.value)} className={inp}>
              {contas.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            Forma de pagamento
            <select value={forma} onChange={(e) => setForma(e.target.value)} className={inp}>
              <option value="">—</option>
              {formas.map((f) => (
                <option key={f}>{f}</option>
              ))}
            </select>
          </label>
        </div>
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

function NovoPedido({
  eu,
  fechar,
  onOk,
}: {
  eu: Autor;
  fechar: () => void;
  onOk: (p: Pedido) => void;
}) {
  const cats = useContext(CatsCtx);
  const [descricao, setDescricao] = useState("");
  const [valor, setValor] = useState("");
  const [categoria, setCategoria] = useState(cats.despesas[0] ?? "");
  const [dataPrevista, setDataPrevista] = useState("");
  const [justificativa, setJustificativa] = useState("");
  const [anexos, setAnexos] = useState<Anexo[]>([]);
  return (
    <Janela
      aberta
      fechar={fechar}
      titulo="Pedir aprovação"
      descricao="O gasto só entra nas contas depois de aprovado."
    >
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          const v = lerValor(valor);
          if (!(v > 0)) return avisar("erro", "Informe o valor");
          onOk({
            id: uid(),
            descricao: descricao.trim(),
            valor: v,
            categoria,
            criadoEm: new Date().toISOString(),
            dataPrevista: dataPrevista || undefined,
            justificativa: justificativa.trim() || undefined,
            anexos: anexos.length ? anexos : undefined,
            por: eu,
            status: "pendente",
          });
        }}
      >
        <label className="block text-sm">
          O que é
          <input
            required
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            className={inp}
          />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-sm">
            Valor (R$)
            <input
              required
              inputMode="decimal"
              value={valor}
              onChange={(e) => setValor(e.target.value)}
              className={inp}
            />
          </label>
          <label className="block text-sm">
            Para quando
            <input
              type="date"
              value={dataPrevista}
              onChange={(e) => setDataPrevista(e.target.value)}
              className={inp}
            />
          </label>
        </div>
        <label className="block text-sm">
          Categoria
          <select value={categoria} onChange={(e) => setCategoria(e.target.value)} className={inp}>
            {cats.despesas.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          Por quê
          <textarea
            rows={2}
            value={justificativa}
            onChange={(e) => setJustificativa(e.target.value)}
            className={inp}
          />
        </label>
        <CampoAnexos anexos={anexos} onChange={setAnexos} />
        <div className="flex justify-end gap-2">
          <button type="button" className={btn2} onClick={fechar}>
            Cancelar
          </button>
          <button className={btn}>Enviar pedido</button>
        </div>
      </form>
    </Janela>
  );
}

/** Turns an expense the assistant typed into an approval request (same data, nothing leaves the account yet). */
export function pedidoDaDespesa(d: Despesa, eu: Autor): Pedido {
  return {
    id: uid(),
    descricao: d.descricao,
    valor: d.valor,
    categoria: d.tipo,
    criadoEm: new Date().toISOString(),
    dataPrevista: d.data,
    anexos: d.anexos,
    por: eu,
    status: "pendente",
  };
}
