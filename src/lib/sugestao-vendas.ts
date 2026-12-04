export type ItemVendavel = { nome: string; tipo: "produto" | "servico"; precoCentavos: number };
export type SugestaoVenda = ItemVendavel & { quantidade: number };

/**
 * Sugere o que vender (produto ou serviço extra) pra fechar uma falta de faturamento, usando
 * só preços reais já cadastrados — nunca valor fixo. É orientativo: não contabiliza nada, só
 * mostra caminhos possíveis. Prioriza os itens de maior preço (menos unidades pra vender).
 */
export function gerarSugestoesVenda(faltaCentavos: number, itens: ItemVendavel[], limite = 3): SugestaoVenda[] {
  if (faltaCentavos <= 0) return [];
  return itens
    .filter((i) => i.precoCentavos > 0)
    .sort((a, b) => b.precoCentavos - a.precoCentavos)
    .slice(0, limite)
    .map((i) => ({ ...i, quantidade: Math.ceil(faltaCentavos / i.precoCentavos) }));
}
