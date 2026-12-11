/**
 * Attachments (receipts, invoices, boletos, contracts): files go to the private "comprovantes"
 * bucket under the casa folder; the record keeps only name, path, type and size.
 */
import { supabase } from "@/integrations/supabase/client";
import type { Anexo } from "@/lib/financas";

export const BUCKET = "comprovantes";
export const TAMANHO_MAXIMO = 10 * 1024 * 1024;
export const ACEITOS = "image/*,application/pdf,.heic,.heif,.xml,.doc,.docx,.xls,.xlsx";

/** Safe storage path: casa folder + unique prefix + a cleaned name (no accents/spaces that break URLs). */
export function caminhoDoArquivo(casaId: string, id: string, nome: string) {
  const limpo =
    nome
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^\w.-]+/g, "-")
      .replace(/-+/g, "-")
      .slice(-80) || "arquivo";
  return `${casaId}/${id}-${limpo}`;
}

export function validarArquivo(f: { size: number; name: string }) {
  if (f.size > TAMANHO_MAXIMO) return `${f.name} passa de 10 MB.`;
  if (!f.size) return `${f.name} está vazio.`;
  return null;
}

export async function enviarAnexo(
  casaId: string,
  arquivo: File,
  id: string,
  agora: string,
): Promise<Anexo> {
  const erro = validarArquivo(arquivo);
  if (erro) throw new Error(erro);
  const caminho = caminhoDoArquivo(casaId, id, arquivo.name);
  const { error } = await supabase.storage.from(BUCKET).upload(caminho, arquivo, {
    contentType: arquivo.type || "application/octet-stream",
    upsert: false,
  });
  if (error) throw new Error(`Não foi possível enviar ${arquivo.name}.`);
  return {
    id,
    nome: arquivo.name,
    caminho,
    tipo: arquivo.type,
    tamanho: arquivo.size,
    enviadoEm: agora,
  };
}

/** Opens the file with a short-lived private link. */
export async function abrirAnexo(a: Anexo) {
  const janela = window.open("", "_blank");
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(a.caminho, 120);
  if (error || !data) {
    janela?.close();
    throw new Error("Não foi possível abrir o arquivo.");
  }
  if (janela) janela.location.href = data.signedUrl;
  else window.location.href = data.signedUrl;
}

export async function apagarAnexo(a: Anexo) {
  await supabase.storage.from(BUCKET).remove([a.caminho]);
}

export const tamanhoFmt = (n: number) =>
  n < 1024 * 1024
    ? `${Math.max(1, Math.round(n / 1024))} KB`
    : `${(n / 1024 / 1024).toFixed(1)} MB`;
