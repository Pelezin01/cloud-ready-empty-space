/** Small pieces the assistant features share: who launched a record, and its receipt files. */
import { useRef, useState } from "react";
import { FileText, Loader2, Paperclip, X } from "lucide-react";
import { useSessao } from "@/lib/casa";
import { ACEITOS, abrirAnexo, apagarAnexo, enviarAnexo, tamanhoFmt } from "@/lib/anexos";
import { NOME_PAPEL, type Anexo, type Autor } from "@/lib/papel";
import { avisar } from "@/lib/avisar";
import { uid } from "@/lib/formatar";

export const inp = "w-full rounded-lg border border-input bg-background px-3 py-2 text-sm";
export const btn =
  "inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50";
export const btn2 =
  "inline-flex items-center justify-center gap-1.5 rounded-lg border border-input bg-background px-3 py-2 text-sm font-medium hover:bg-muted disabled:opacity-50";

export function Autoria({ por }: { por?: Autor | undefined }) {
  if (!por) return null;
  return (
    <span
      className={`inline-block rounded-full px-1.5 py-0.5 text-[10px] font-medium ${por.papel === "assistente" ? "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300" : "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-300"}`}
      title={`Lançado por ${por.nome} (${NOME_PAPEL[por.papel]})`}
    >
      {por.nome || NOME_PAPEL[por.papel]}
    </span>
  );
}

/** Receipts and invoices: upload now, open with a private link, remove before saving. */
export function CampoAnexos({
  anexos,
  onChange,
}: {
  anexos: Anexo[];
  onChange: (a: Anexo[]) => void;
}) {
  const { sessao } = useSessao();
  const ref = useRef<HTMLInputElement>(null);
  const [enviando, setEnviando] = useState(0);
  async function escolher(files: FileList | null) {
    if (!files?.length) return;
    const lista = [...files];
    setEnviando(lista.length);
    const novos: Anexo[] = [];
    for (const f of lista) {
      try {
        novos.push(await enviarAnexo(sessao.casa.id, f, uid(), new Date().toISOString()));
      } catch (e) {
        avisar("erro", e instanceof Error ? e.message : "Falha no envio");
      }
    }
    setEnviando(0);
    if (ref.current) ref.current.value = "";
    if (novos.length) onChange([...anexos, ...novos]);
  }
  return (
    <div className="space-y-2">
      <ListaAnexos
        anexos={anexos}
        onRemover={(a) => {
          void apagarAnexo(a);
          onChange(anexos.filter((x) => x.id !== a.id));
        }}
      />
      <input
        ref={ref}
        type="file"
        multiple
        accept={ACEITOS}
        className="hidden"
        onChange={(e) => void escolher(e.target.files)}
      />
      <button
        type="button"
        className={btn2}
        disabled={!!enviando}
        onClick={() => ref.current?.click()}
      >
        {enviando ? (
          <>
            <Loader2 size={15} className="animate-spin" />
            Enviando {enviando}…
          </>
        ) : (
          <>
            <Paperclip size={15} />
            Anexar comprovante, nota ou boleto
          </>
        )}
      </button>
    </div>
  );
}

export function ListaAnexos({
  anexos,
  onRemover,
}: {
  anexos?: Anexo[] | undefined;
  onRemover?: (a: Anexo) => void;
}) {
  if (!anexos?.length) return null;
  return (
    <ul className="flex flex-wrap gap-1.5">
      {anexos.map((a) => (
        <li
          key={a.id}
          className="flex items-center gap-1 rounded-md border border-border bg-muted/50 px-2 py-1 text-xs"
        >
          <button
            type="button"
            className="flex items-center gap-1 hover:underline"
            title={`${a.nome} · ${tamanhoFmt(a.tamanho)}`}
            onClick={() => void abrirAnexo(a).catch((e: Error) => avisar("erro", e.message))}
          >
            <FileText size={13} />
            <span className="max-w-40 truncate">{a.nome}</span>
          </button>
          {onRemover && (
            <button
              type="button"
              aria-label={`Remover ${a.nome}`}
              onClick={() => onRemover(a)}
              className="text-muted-foreground hover:text-destructive"
            >
              <X size={13} />
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Small paperclip marker for lists. */
export function MarcaAnexos({ anexos }: { anexos?: Anexo[] | undefined }) {
  if (!anexos?.length) return null;
  return (
    <span
      className="inline-flex items-center gap-0.5 text-xs text-muted-foreground"
      title={`${anexos.length} anexo(s)`}
    >
      <Paperclip size={12} />
      {anexos.length}
    </span>
  );
}
