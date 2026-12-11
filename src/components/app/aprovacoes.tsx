import { useState } from "react";
import { Check, X, Receipt, Ban } from "lucide-react";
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
  ListaAnexos,
  Selecao,
  valorTexto,
  Vazio,
} from "@/components/app/ui";
import { useSessao } from "@/lib/casa";
import { brl, dataBR } from "@/lib/formatar";
import { decidir, lancamentoDoPedido, NOME_STATUS, type Pedido } from "@/lib/aprovacoes";
import type { Anexo } from "@/lib/financas";
import { avisar } from "@/lib/avisar";

const COR: Record<Pedido["status"], string> = {
  pendente: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
  aprovado: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  recusado: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300",
  cancelado: "bg-muted text-muted-foreground",
};

export function AprovacoesTab() {
  const d = useDados();
  const { sessao } = useSessao();
  const souCliente = sessao.eu.papel === "cliente";
  const [decidindo, setDecidindo] = useState<{ p: Pedido; aprovar: boolean } | null>(null);
  const [registrando, setRegistrando] = useState<Pedido | null>(null);
  const [novo, setNovo] = useState(false);
  const pend = d.pedidos.filter((p) => p.status === "pendente");
  const prontos = d.pedidos.filter((p) => p.status === "aprovado" && !p.lancamentoId);
  const historico = d.pedidos
    .filter((p) => !pend.includes(p) && !prontos.includes(p))
    .sort((a, b) => (b.decisao?.em ?? b.criadoEm).localeCompare(a.decisao?.em ?? a.criadoEm));
  const limite = sessao.casa.limite_aprovacao;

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
            {p.categoria} · pedido em {dataBR(p.criadoEm.slice(0, 10))}
            {p.dataPrevista ? ` · para ${dataBR(p.dataPrevista)}` : ""} <Autoria por={p.por} />
          </p>
        </div>
        <p className="text-lg font-bold tabular-nums">{brl(p.valor)}</p>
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
          por {p.decisao.por.nome} em {dataBR(p.decisao.em.slice(0, 10))}
          {p.decisao.comentario ? `: “${p.decisao.comentario}”` : ""}
        </p>
      )}
      {acoes && <div className="flex flex-wrap gap-2 pt-1">{acoes}</div>}
    </li>
  );

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        {limite > 0 ? (
          <>
            Gastos da assistente a partir de <b>{brl(limite)}</b> precisam da aprovação da pessoa
            atendida.{" "}
          </>
        ) : (
          <>Sem limite definido: a aprovação é usada só quando a assistente quiser perguntar. </>
        )}
        {!souCliente && <>O limite muda em Configurações.</>}
      </p>
      <Card
        titulo={souCliente ? "Esperando sua resposta" : "Aguardando a pessoa atendida"}
        acao={
          !souCliente && (
            <button className={btn} onClick={() => setNovo(true)}>
              Pedir aprovação
            </button>
          )
        }
      >
        {!pend.length ? (
          <Vazio>Nada esperando aprovação.</Vazio>
        ) : (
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
                      className={btnMini}
                      onClick={() => {
                        if (confirmar("Cancelar este pedido?"))
                          d.setPedidos((ps) =>
                            ps.map((x) =>
                              x.id === p.id
                                ? {
                                    ...x,
                                    status: "cancelado",
                                    decisao: { em: new Date().toISOString(), por: d.eu },
                                  }
                                : x,
                            ),
                          );
                      }}
                    >
                      <Ban size={13} className="mr-1 inline" />
                      Cancelar pedido
                    </button>
                  )
                }
              />
            ))}
          </ul>
        )}
      </Card>
      {!!prontos.length && (
        <Card titulo="Aprovados: falta registrar o gasto">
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
        </Card>
      )}
      <Card titulo="Histórico">
        {!historico.length ? (
          <Vazio>Os pedidos respondidos aparecem aqui.</Vazio>
        ) : (
          <ul className="divide-y divide-border">
            {historico.map((p) => (
              <Linha key={p.id} p={p} />
            ))}
          </ul>
        )}
      </Card>
      {decidindo && <FormDecisao {...decidindo} fechar={() => setDecidindo(null)} />}
      {registrando && <FormRegistrar pedido={registrando} fechar={() => setRegistrando(null)} />}
      {novo && <PedidoAvulso fechar={() => setNovo(false)} />}
    </div>
  );
}

function FormDecisao({ p, aprovar, fechar }: { p: Pedido; aprovar: boolean; fechar: () => void }) {
  const d = useDados();
  const [comentario, setComentario] = useState("");
  function salvar(e: React.FormEvent) {
    e.preventDefault();
    d.setPedidos((ps) =>
      ps.map((x) =>
        x.id === p.id ? decidir(x, aprovar, d.eu, new Date().toISOString(), comentario) : x,
      ),
    );
    avisar(
      aprovar ? "sucesso" : "info",
      aprovar ? "Gasto aprovado" : "Gasto recusado",
      p.descricao,
    );
    fechar();
  }
  return (
    <Janela
      aberta
      fechar={fechar}
      titulo={`${aprovar ? "Aprovar" : "Recusar"}: ${p.descricao}`}
      descricao={brl(p.valor)}
    >
      <form onSubmit={salvar} className="space-y-3">
        <Campo rotulo={aprovar ? "Comentário (opcional)" : "Motivo (a assistente vai ler)"}>
          <textarea
            rows={3}
            value={comentario}
            onChange={(e) => setComentario(e.target.value)}
            className={inp}
            required={!aprovar}
          />
        </Campo>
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

function FormRegistrar({ pedido, fechar }: { pedido: Pedido; fechar: () => void }) {
  const d = useDados();
  const [data, setData] = useState(d.hoje);
  const [valor, setValor] = useState(valorTexto(pedido.valor));
  const [conta, setConta] = useState(d.contas[0]?.id ?? "");
  const [forma, setForma] = useState("");
  const [anexos, setAnexos] = useState<Anexo[]>(pedido.anexos ?? []);
  function salvar(e: React.FormEvent) {
    e.preventDefault();
    const v = lerValor(valor);
    if (!(v > 0)) {
      avisar("erro", "Informe o valor");
      return;
    }
    if (
      v > pedido.valor * 1.1 &&
      !confirmar(
        `O valor pago (${brl(v)}) passa mais de 10% do aprovado (${brl(pedido.valor)}). Registrar assim mesmo?`,
      )
    )
      return;
    const l = {
      ...lancamentoDoPedido(
        pedido,
        d.novoId(),
        data,
        conta || undefined,
        forma || undefined,
        d.eu,
        v,
      ),
      anexos,
    };
    d.setLancs((ls) => [l, ...ls]);
    d.setPedidos((ps) => ps.map((x) => (x.id === pedido.id ? { ...x, lancamentoId: l.id } : x)));
    avisar("sucesso", "Gasto registrado", `${pedido.descricao} · ${brl(v)}`);
    fechar();
  }
  return (
    <Janela
      aberta
      fechar={fechar}
      titulo={`Registrar: ${pedido.descricao}`}
      descricao={`Aprovado: ${brl(pedido.valor)}`}
    >
      <form onSubmit={salvar} className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Campo rotulo="Valor pago (R$)">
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
        <div className="grid grid-cols-2 gap-3">
          <Campo rotulo="Conta">
            <Selecao
              valor={conta}
              onChange={setConta}
              opcoes={d.contas.map((c) => [c.id, c.nome])}
            />
          </Campo>
          <Campo rotulo="Forma">
            <Selecao valor={forma} onChange={setForma} opcoes={d.formas} vazio="—" />
          </Campo>
        </div>
        <Campo rotulo="Nota fiscal / comprovante">
          <CampoAnexos anexos={anexos} onChange={setAnexos} />
        </Campo>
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

/** Asking for approval below the limit too (e.g. an unusual purchase). */
function PedidoAvulso({ fechar }: { fechar: () => void }) {
  const d = useDados();
  const [descricao, setDescricao] = useState("");
  const [valor, setValor] = useState("");
  const [categoria, setCategoria] = useState(d.cats.despesas[0] ?? "");
  const [data, setData] = useState(d.hoje);
  const [just, setJust] = useState("");
  const [anexos, setAnexos] = useState<Anexo[]>([]);
  function salvar(e: React.FormEvent) {
    e.preventDefault();
    const v = lerValor(valor);
    if (!(v > 0)) {
      avisar("erro", "Informe o valor");
      return;
    }
    d.setPedidos((ps) => [
      {
        id: d.novoId(),
        descricao: descricao.trim(),
        valor: v,
        categoria,
        criadoEm: new Date().toISOString(),
        dataPrevista: data,
        justificativa: just.trim() || undefined,
        anexos,
        por: d.eu,
        status: "pendente",
      },
      ...ps,
    ]);
    avisar("sucesso", "Pedido enviado");
    fechar();
  }
  return (
    <Janela aberta fechar={fechar} titulo="Pedir aprovação">
      <form onSubmit={salvar} className="space-y-3">
        <Campo rotulo="O que vai ser comprado/pago">
          <input
            required
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            className={inp}
          />
        </Campo>
        <div className="grid grid-cols-2 gap-3">
          <Campo rotulo="Valor (R$)">
            <CampoValor valor={valor} onChange={setValor} />
          </Campo>
          <Campo rotulo="Para quando">
            <input
              type="date"
              value={data}
              onChange={(e) => setData(e.target.value)}
              className={inp}
            />
          </Campo>
        </div>
        <Campo rotulo="Categoria">
          <Selecao valor={categoria} onChange={setCategoria} opcoes={d.cats.despesas} />
        </Campo>
        <Campo rotulo="Justificativa">
          <textarea
            rows={2}
            value={just}
            onChange={(e) => setJust(e.target.value)}
            className={inp}
          />
        </Campo>
        <Campo rotulo="Orçamento ou foto (opcional)">
          <CampoAnexos anexos={anexos} onChange={setAnexos} />
        </Campo>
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
