import { useRef, useState, type ReactNode } from "react";
import { Paperclip, X, FileText, Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { BotaoOcultar, mascarar, useOculto } from "@/lib/hide-values";
import { useSessao } from "@/lib/casa";
import { ACEITOS, abrirAnexo, apagarAnexo, enviarAnexo, tamanhoFmt } from "@/lib/anexos";
import { NOME_PAPEL, type Anexo, type Autor } from "@/lib/financas";
import { avisar } from "@/lib/avisar";
import { uid } from "@/lib/formatar";

export const inp = "w-full rounded-lg border border-input bg-background px-3 py-2 text-sm";
export const btn =
  "inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50";
export const btn2 =
  "inline-flex items-center justify-center gap-1.5 rounded-lg border border-input bg-background px-3 py-2 text-sm font-medium hover:bg-muted disabled:opacity-50";
export const btnMini = "rounded-md px-2 py-1 text-xs font-medium hover:bg-muted";

const TONS = {
  neutro: "",
  bom: "text-emerald-600 dark:text-emerald-400",
  ruim: "text-red-600 dark:text-red-400",
  alerta: "text-amber-600 dark:text-amber-400",
};
export type Tom = keyof typeof TONS;
export const tomDe = (n: number): Tom => (n > 0 ? "bom" : n < 0 ? "ruim" : "neutro");

export function Kpi({
  id,
  label,
  valor,
  sub,
  tom = "neutro",
  icone,
}: {
  id: string;
  label: string;
  valor: string;
  sub?: ReactNode;
  tom?: Tom;
  icone?: ReactNode;
}) {
  const [oculto, alternar] = useOculto(id);
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          {icone}
          {label}
        </span>
        <BotaoOcultar oculto={oculto} onClick={alternar} nome={label} />
      </div>
      <p className={`mt-1 font-display text-2xl font-bold tabular-nums ${TONS[tom]}`}>
        {mascarar(oculto, valor)}
      </p>
      {sub && <div className="mt-0.5 text-xs text-muted-foreground">{sub}</div>}
    </div>
  );
}

export function Card({
  titulo,
  acao,
  children,
  className = "",
}: {
  titulo?: ReactNode;
  acao?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-xl border border-border bg-card p-4 ${className}`}>
      {(titulo || acao) && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">{titulo}</h2>
          {acao}
        </div>
      )}
      {children}
    </section>
  );
}

export function Vazio({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
      {children}
    </p>
  );
}

export function Janela({
  aberta,
  fechar,
  titulo,
  descricao,
  children,
  larga,
}: {
  aberta: boolean;
  fechar: () => void;
  titulo: string;
  descricao?: string;
  children: ReactNode;
  larga?: boolean;
}) {
  return (
    <Dialog
      open={aberta}
      onOpenChange={(v) => {
        if (!v) fechar();
      }}
    >
      <DialogContent
        className={`max-h-[92vh] overflow-y-auto ${larga ? "sm:max-w-2xl" : "sm:max-w-lg"}`}
      >
        <DialogHeader>
          <DialogTitle>{titulo}</DialogTitle>
          {descricao && <DialogDescription>{descricao}</DialogDescription>}
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

export function Campo({
  rotulo,
  children,
  dica,
  className = "",
}: {
  rotulo: string;
  children: ReactNode;
  dica?: string | undefined;
  className?: string;
}) {
  return (
    <label className={`block space-y-1 text-sm ${className}`}>
      <span className="font-medium">{rotulo}</span>
      {children}
      {dica && <span className="block text-xs text-muted-foreground">{dica}</span>}
    </label>
  );
}

/** Number typed the Brazilian way, without rounding (exchange rates, percentages, quantities). */
export const lerNumero = (s: string) => {
  const t = s.trim().replace(/[R$\s]/g, "");
  // Brazilian style: "1.000" and "1.250.000" are thousands; a lone dot with 1–2 decimals ("12.5") is a decimal point.
  const milhar = /^-?\d{1,3}(\.\d{3})+$/.test(t);
  const n = Number(t.includes(",") || milhar ? t.replace(/\./g, "").replace(",", ".") : t);
  return Number.isFinite(n) ? n : NaN;
};
/** Money input that accepts "1.234,56", "1.000" or "1234.56", rounded to cents. */
export const lerValor = (s: string) => {
  const n = lerNumero(s);
  return Number.isNaN(n) ? NaN : Math.round(n * 100) / 100;
};
export const valorTexto = (n: number | undefined) => (n ? String(n).replace(".", ",") : "");

export function CampoValor({
  valor,
  onChange,
  obrigatorio = true,
}: {
  valor: string;
  onChange: (v: string) => void;
  obrigatorio?: boolean;
}) {
  return (
    <input
      inputMode="decimal"
      required={obrigatorio}
      placeholder="0,00"
      value={valor}
      onChange={(e) => onChange(e.target.value)}
      className={`${inp} tabular-nums`}
      pattern="[0-9.,\s]*"
      title="Use números, ex.: 1.250,90"
    />
  );
}

export function Selecao({
  valor,
  onChange,
  opcoes,
  vazio,
}: {
  valor: string;
  onChange: (v: string) => void;
  opcoes: (string | [string, string])[];
  vazio?: string | undefined;
}) {
  return (
    <select value={valor} onChange={(e) => onChange(e.target.value)} className={inp}>
      {vazio !== undefined && <option value="">{vazio}</option>}
      {opcoes.map((o) => {
        const [v, r] = typeof o === "string" ? [o, o] : o;
        return (
          <option key={v} value={v}>
            {r}
          </option>
        );
      })}
    </select>
  );
}

export function Autoria({ por }: { por?: Autor | undefined }) {
  if (!por) return null;
  return (
    <span
      className={`inline-block rounded-full px-1.5 py-0.5 text-[10px] font-medium ${por.papel === "assistente" ? "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300" : "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-300"}`}
      title={NOME_PAPEL[por.papel]}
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

/** Small "📎 2" marker for lists. */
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

/** Confirmation step before a destructive action (native, works everywhere). */
export const confirmar = (msg: string) => typeof window !== "undefined" && window.confirm(msg);
