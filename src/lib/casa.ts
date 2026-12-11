/**
 * The casa: the shared space of the assistant and the person served. Membership, invite code and
 * the approval limit live in Cloud tables (casas, membros); everything else in casa_storage.
 */
import { createContext, useContext } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Autor, Papel } from "@/lib/financas";

export type Membro = { user_id: string; papel: Papel; nome: string; email: string };
export type Casa = { id: string; nome: string; codigo_convite: string; limite_aprovacao: number };
export type Sessao = { casa: Casa; eu: Membro; membros: Membro[] };

const erroLegivel = (e: { message?: string } | null) =>
  e?.message || "Não foi possível falar com o servidor.";

/** Loads the casa of the logged user; null when the user has not created or joined one yet. */
export async function carregarSessao(userId: string): Promise<Sessao | null> {
  const { data: eu, error } = await supabase
    .from("membros")
    .select("casa_id,user_id,papel,nome,email")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(erroLegivel(error));
  if (!eu) return null;
  const [c, m] = await Promise.all([
    supabase
      .from("casas")
      .select("id,nome,codigo_convite,limite_aprovacao")
      .eq("id", eu.casa_id)
      .single(),
    supabase.from("membros").select("user_id,papel,nome,email").eq("casa_id", eu.casa_id),
  ]);
  if (c.error) throw new Error(erroLegivel(c.error));
  if (m.error) throw new Error(erroLegivel(m.error));
  return {
    casa: { ...c.data, limite_aprovacao: Number(c.data.limite_aprovacao) || 0 },
    eu: eu as Membro,
    membros: m.data as Membro[],
  };
}

export async function criarCasa(nomeCasa: string, meuNome: string, papel: Papel) {
  const { error } = await supabase.rpc("criar_casa", {
    nome_casa: nomeCasa,
    meu_nome: meuNome,
    papel,
  });
  if (error) throw new Error(erroLegivel(error));
}

export async function entrarNaCasa(codigo: string, meuNome: string): Promise<Papel> {
  const { data, error } = await supabase.rpc("entrar_na_casa", { codigo, meu_nome: meuNome });
  if (error) throw new Error(erroLegivel(error));
  return data as Papel;
}

export async function novoCodigo(): Promise<string> {
  const { data, error } = await supabase.rpc("novo_codigo_convite");
  if (error) throw new Error(erroLegivel(error));
  return data;
}

export async function salvarCasa(id: string, campos: { nome?: string; limite_aprovacao?: number }) {
  const { error } = await supabase.from("casas").update(campos).eq("id", id);
  if (error) throw new Error(erroLegivel(error));
}

export async function salvarMeuNome(userId: string, nome: string) {
  const { error } = await supabase.from("membros").update({ nome }).eq("user_id", userId);
  if (error) throw new Error(erroLegivel(error));
}

export const autorDe = (m: Membro): Autor => ({
  papel: m.papel,
  nome: m.nome || m.email.split("@")[0] || "",
});

export const SessaoCtx = createContext<{ sessao: Sessao; recarregar: () => Promise<void> } | null>(
  null,
);
export function useSessao() {
  const s = useContext(SessaoCtx);
  if (!s) throw new Error("useSessao fora da casa");
  return s;
}
