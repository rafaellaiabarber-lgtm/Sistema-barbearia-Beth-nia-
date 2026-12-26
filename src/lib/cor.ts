const COR_PADRAO_APP = "#a3e635"; // mesmo verde-limão usado antes de existir personalização

export function corAppOuPadrao(cor: string | null | undefined) {
  return corHexValida(cor) ? cor! : COR_PADRAO_APP;
}

export function corHexValida(cor: string | null | undefined): cor is string {
  return !!cor && /^#[0-9a-fA-F]{6}$/.test(cor);
}

// Decide se o texto em cima dessa cor deve ser preto ou branco, pela luminância relativa
// (fórmula simples o bastante pra rodar tanto no servidor quanto no preview do formulário).
export function corTextoContraste(cor: string): "#000000" | "#ffffff" {
  const hex = corHexValida(cor) ? cor : COR_PADRAO_APP;
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const luminancia = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminancia > 0.6 ? "#000000" : "#ffffff";
}
