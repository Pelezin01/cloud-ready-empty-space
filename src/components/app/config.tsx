import { useRef, useState } from "react";
import { Copy, RefreshCw, Trash2, Undo2, Download, Upload, X, Plus, LogOut } from "lucide-react";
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
  lerValor,
  valorTexto,
  Vazio,
} from "@/components/app/ui";
import { novoCodigo, salvarCasa, salvarMeuNome, useSessao } from "@/lib/casa";
import { CATS_FIXAS, NOME_PAPEL } from "@/lib/financas";
import { NOME_AREA_LIXEIRA, nomeDoItem } from "@/lib/lixeira";
import {
  aplicarBackup,
  coletarBackup,
  guardarCopia,
  resumoBackup,
  validarBackup,
} from "@/lib/backup";
import { baixarArquivo } from "@/lib/exportar";
import { enviarAgora } from "@/lib/cloud-sync";
import { supabase } from "@/integrations/supabase/client";
import { dataBR } from "@/lib/formatar";
import { avisar } from "@/lib/avisar";

export function ConfigTab() {
  const d = useDados();
  const { sessao, recarregar } = useSessao();
  const souAssistente = sessao.eu.papel === "assistente";
  const [nomeCasa, setNomeCasa] = useState(sessao.casa.nome);
  const [limite, setLimite] = useState(valorTexto(sessao.casa.limite_aprovacao));
  const [meuNome, setMeuNome] = useState(sessao.eu.nome);
  const [novaCat, setNovaCat] = useState({ despesas: "", receitas: "" });
  const [salvando, setSalvando] = useState(false);
  const arquivo = useRef<HTMLInputElement>(null);
  const falta = (["assistente", "cliente"] as const).find(
    (p) => !sessao.membros.some((m) => m.papel === p),
  );

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setSalvando(true);
    try {
      if (meuNome.trim() !== sessao.eu.nome) await salvarMeuNome(sessao.eu.user_id, meuNome.trim());
      if (souAssistente) {
        const l = limite.trim() ? lerValor(limite) : 0;
        if (!(l >= 0)) throw new Error("Limite inválido");
        await salvarCasa(sessao.casa.id, {
          nome: nomeCasa.trim() || sessao.casa.nome,
          limite_aprovacao: l,
        });
      }
      await recarregar();
      avisar("sucesso", "Configurações salvas");
    } catch (x) {
      avisar("erro", x instanceof Error ? x.message : "Não foi possível salvar");
    }
    setSalvando(false);
  }

  async function trocarCodigo() {
    if (!confirmar("Gerar um código novo? O atual para de funcionar.")) return;
    try {
      await novoCodigo();
      await recarregar();
      avisar("sucesso", "Novo código gerado");
    } catch (x) {
      avisar("erro", x instanceof Error ? x.message : "Falhou");
    }
  }

  function baixarBackup() {
    const b = coletarBackup(localStorage, sessao.casa.id, new Date().toISOString());
    baixarArquivo(
      new Blob([JSON.stringify(b)], { type: "application/json" }),
      `backup-casa-em-dia-${d.hoje}.json`,
    );
  }
  async function restaurar(f: File | undefined) {
    if (!f) return;
    const v = validarBackup(await f.text());
    if (arquivo.current) arquivo.current.value = "";
    if (!v.ok) {
      avisar("erro", v.erro);
      return;
    }
    const r = resumoBackup(v.backup);
    if (
      !confirmar(
        `Restaurar o backup de ${dataBR(v.backup.criadoEm.slice(0, 10))}? (${r.lancamentos} lançamentos, ${r.pagar} contas a pagar, ${r.bens} bens). Os dados atuais da casa serão substituídos para as duas pessoas.`,
      )
    )
      return;
    await guardarCopia(
      coletarBackup(localStorage, sessao.casa.id, new Date().toISOString()),
      `antes-de-restaurar-${Date.now()}`,
    );
    aplicarBackup(localStorage, v.backup);
    await enviarAgora();
    location.reload();
  }

  const addCat = (k: "despesas" | "receitas") => {
    const n = novaCat[k].trim();
    if (!n || d.cats[k].includes(n)) return;
    d.setCats((c) => ({ ...c, [k]: [...c[k], n] }));
    setNovaCat((x) => ({ ...x, [k]: "" }));
  };

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card titulo="A casa">
        <form onSubmit={(e) => void salvar(e)} className="space-y-3">
          <Campo rotulo="Seu nome">
            <input value={meuNome} onChange={(e) => setMeuNome(e.target.value)} className={inp} />
          </Campo>
          <Campo rotulo="Nome da casa">
            <input
              value={nomeCasa}
              onChange={(e) => setNomeCasa(e.target.value)}
              className={inp}
              disabled={!souAssistente}
            />
          </Campo>
          <Campo
            rotulo="Aprovação obrigatória a partir de (R$)"
            dica={
              souAssistente
                ? "Gastos da assistente deste valor para cima viram pedido de aprovação. Deixe 0 para não exigir. Combine o valor com a pessoa atendida."
                : "Só a assistente altera este valor."
            }
          >
            <CampoValor valor={limite} onChange={setLimite} obrigatorio={false} />
          </Campo>
          <button className={btn} disabled={salvando}>
            {salvando ? "Salvando…" : "Salvar"}
          </button>
        </form>
        <div className="mt-5 space-y-2 border-t border-border pt-4">
          <p className="text-sm font-medium">Pessoas na casa</p>
          <ul className="space-y-1 text-sm">
            {sessao.membros.map((m) => (
              <li key={m.user_id} className="flex justify-between">
                <span>
                  {m.nome || m.email}
                  {m.user_id === sessao.eu.user_id ? " (você)" : ""}
                </span>
                <span className="text-muted-foreground">{NOME_PAPEL[m.papel]}</span>
              </li>
            ))}
          </ul>
          {falta ? (
            <div className="rounded-lg bg-primary/5 p-3 text-sm">
              <p>
                Falta a <b>{NOME_PAPEL[falta].toLowerCase()}</b>. Ela cria a própria conta e, no
                primeiro acesso, escolhe “Tenho um código” e digita:
              </p>
              <div className="mt-2 flex items-center gap-2">
                <code className="rounded-md bg-card px-3 py-1.5 font-mono text-lg tracking-widest">
                  {sessao.casa.codigo_convite}
                </code>
                <button
                  className={btnMini}
                  onClick={() =>
                    void navigator.clipboard
                      .writeText(sessao.casa.codigo_convite)
                      .then(() => avisar("sucesso", "Código copiado"))
                  }
                >
                  <Copy size={14} />
                </button>
                <button
                  className={btnMini}
                  onClick={() => void trocarCodigo()}
                  title="Gerar outro código"
                >
                  <RefreshCw size={14} />
                </button>
              </div>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              A casa está completa: assistente e pessoa atendida.
            </p>
          )}
        </div>
      </Card>

      <Card titulo="Categorias">
        {(["despesas", "receitas"] as const).map((k) => (
          <div key={k} className="mb-4">
            <p className="mb-1 text-sm font-medium">{k === "despesas" ? "Gastos" : "Entradas"}</p>
            <div className="flex flex-wrap gap-1.5">
              {d.cats[k].map((c) => (
                <span
                  key={c}
                  className="flex items-center gap-1 rounded-full border border-border px-2 py-0.5 text-xs"
                >
                  {c}
                  {!CATS_FIXAS.includes(c) && (
                    <button
                      aria-label={`Remover ${c}`}
                      className="text-muted-foreground hover:text-destructive"
                      onClick={() => d.setCats((x) => ({ ...x, [k]: x[k].filter((y) => y !== c) }))}
                    >
                      <X size={12} />
                    </button>
                  )}
                </span>
              ))}
            </div>
            <div className="mt-2 flex gap-2">
              <input
                value={novaCat[k]}
                onChange={(e) => setNovaCat((x) => ({ ...x, [k]: e.target.value }))}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addCat(k);
                  }
                }}
                className={inp}
                placeholder="Nova categoria"
              />
              <button type="button" className={btn2} onClick={() => addCat(k)}>
                <Plus size={15} />
              </button>
            </div>
          </div>
        ))}
        <p className="text-xs text-muted-foreground">
          Remover uma categoria não muda os lançamentos antigos que a usam.
        </p>
      </Card>

      <Card titulo="Lixeira (30 dias)">
        {!d.lixo.length ? (
          <Vazio>Nada excluído recentemente.</Vazio>
        ) : (
          <ul className="max-h-80 divide-y divide-border overflow-y-auto text-sm">
            {d.lixo.map((i) => (
              <li key={i.id} className="flex items-center gap-2 py-2">
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{nomeDoItem(i)}</span>
                  <span className="text-xs text-muted-foreground">
                    {NOME_AREA_LIXEIRA[i.area]} · excluído em {dataBR(i.excluidoEm.slice(0, 10))}
                    {i.por ? ` por ${i.por.nome}` : ""}
                  </span>
                </span>
                <button className={btnMini} onClick={() => d.restaurar(i)}>
                  <Undo2 size={13} className="mr-1 inline" />
                  Restaurar
                </button>
                <button
                  className={btnMini}
                  aria-label="Apagar de vez"
                  onClick={() => {
                    if (confirmar("Apagar de vez? Não dá para desfazer."))
                      d.setLixo((l) => l.filter((x) => x.id !== i.id));
                  }}
                >
                  <Trash2 size={13} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card titulo="Backup e conta">
        <p className="mb-3 text-sm text-muted-foreground">
          Os dados ficam salvos online e aparecem para as duas pessoas. Mesmo assim, baixe um backup
          de vez em quando.
        </p>
        <div className="flex flex-wrap gap-2">
          <button className={btn2} onClick={baixarBackup}>
            <Download size={15} />
            Baixar backup
          </button>
          {souAssistente && (
            <>
              <input
                ref={arquivo}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(e) => void restaurar(e.target.files?.[0])}
              />
              <button className={btn2} onClick={() => arquivo.current?.click()}>
                <Upload size={15} />
                Restaurar backup
              </button>
            </>
          )}
          <button
            className={btn2}
            onClick={() =>
              void enviarAgora().finally(() =>
                supabase.auth.signOut().then(() => location.assign("/auth")),
              )
            }
          >
            <LogOut size={15} />
            Sair
          </button>
        </div>
      </Card>
    </div>
  );
}
