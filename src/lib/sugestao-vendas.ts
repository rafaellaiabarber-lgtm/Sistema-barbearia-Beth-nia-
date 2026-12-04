export type ItemVendavel = { nome: string; tipo: "produto" | "servico"; precoCentavos: number; comissaoCentavos: number };
export type SugestaoVenda = ItemVendavel & { quantidade: number };

/**
 * Sugere o que vender (produto ou serviço extra) pra fechar uma falta de COMISSÃO (não de preço
 * cheio), usando só preços e percentuais de comissão já cadastrados — nunca valor fixo. É
 * orientativo: não contabiliza nada, só mostra caminhos possíveis. Prioriza os itens de maior
 * comissão por unidade (menos unidades pra vender).
 */
export function gerarSugestoesVenda(faltaCentavos: number, itens: ItemVendavel[], limite = 3): SugestaoVenda[] {
  if (faltaCentavos <= 0) return [];
  return itens
    .filter((i) => i.comissaoCentavos > 0)
    .sort((a, b) => b.comissaoCentavos - a.comissaoCentavos)
    .slice(0, limite)
    .map((i) => ({ ...i, quantidade: Math.ceil(faltaCentavos / i.comissaoCentavos) }));
}
