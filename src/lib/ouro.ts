/**
 * Gold pieces: a product can carry its karat and weight per piece. Stock still counts pieces (a
 * bracelet is sold whole); the weight turns the piece cost and price into a value per gram.
 * Ex.: pulseira 18k, 10 g, paid R$ 4.900 → R$ 490 per gram.
 */
export type Ouro = { quilate: string; gramas: number };

export const QUILATES = ["24k", "22k", "18k", "16k", "14k", "10k"] as const;

/** Value per gram of a piece value (cost or price); null when the weight is unknown. */
export function porGrama(valorPeca: number, ouro: Ouro | undefined) {
  return ouro && ouro.gramas > 0 ? valorPeca / ouro.gramas : null;
}

/** Grams of gold in stock (pieces × weight). */
export function gramasEmEstoque(itens: { qtd: number; ouro?: Ouro | undefined }[]) {
  return itens.reduce((s, p) => s + (p.ouro ? Math.max(0, p.qtd) * p.ouro.gramas : 0), 0);
}

export const fmtGramas = (g: number) =>
  `${g.toLocaleString("pt-BR", { maximumFractionDigits: 2 })} g`;

/** Short label: "Ouro 18k · 10 g". */
export const rotuloOuro = (o: Ouro) => `Ouro ${o.quilate} · ${fmtGramas(o.gramas)}`;
