/**
 * Who uses the panel: the assistant, who runs the day to day, and the person she works for, who
 * sees everything, approves bigger spending and can launch too. Every record can carry its author.
 */
export type Papel = "assistente" | "cliente";
export const NOME_PAPEL: Record<Papel, string> = {
  assistente: "Assistente",
  cliente: "Pessoa atendida",
};

/** Who made a record: shown next to it, so each one knows what the other launched. */
export type Autor = { papel: Papel; nome: string };

/** A receipt, invoice or bill file stored in the casa folder of the "comprovantes" bucket. */
export type Anexo = {
  id: string;
  nome: string;
  caminho: string;
  tipo: string;
  tamanho: number;
  enviadoEm: string;
};
