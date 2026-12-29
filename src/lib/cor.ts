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

function hexParaHsl(hex: string): { h: number; s: number; l: number } {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h: number;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
  else if (max === g) h = ((b - r) / d + 2) * 60;
  else h = ((r - g) / d + 4) * 60;
  return { h, s, l };
}

function hslParaHex(h: number, s: number, l: number): string {
  s = Math.min(1, Math.max(0, s));
  l = Math.min(1, Math.max(0, l));
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const paraHex = (v: number) =>
    Math.round((v + m) * 255)
      .toString(16)
      .padStart(2, "0");
  return `#${paraHex(r)}${paraHex(g)}${paraHex(b)}`;
}

// Deltas de luminosidade (em pontos percentuais) de cada degrau da paleta laranja padrão do
// Tailwind em relação ao 600 — usados pra gerar uma rampa equivalente a partir de qualquer cor
// escolhida pela pessoa, mantendo o mesmo "formato" de claro/escuro que o sistema já usa.
const DEGRAUS_RAMPA = ["50", "100", "200", "300", "400", "500", "600", "700", "800", "900", "950"] as const;
const DELTAS_RAMPA: Record<(typeof DEGRAUS_RAMPA)[number], number> = {
  "50": 0.483,
  "100": 0.436,
  "200": 0.349,
  "300": 0.242,
  "400": 0.128,
  "500": 0.049,
  "600": 0,
  "700": -0.078,
  "800": -0.145,
  "900": -0.204,
  "950": -0.337,
};

// Gera a paleta inteira do tema (a rampa que alimenta as classes bg-orange-*/text-orange-* e as
// variáveis --dourado/--dourado-claro do visual "Dark Premium") a partir de uma única cor
// escolhida livremente — é o que permite trocar a cor de destaque do sistema pra qualquer tom,
// em vez de só os 3 presets fixos de antes.
export function gerarPaletaTema(corBase: string) {
  const base = hexParaHsl(corBase);
  const ramp: Record<(typeof DEGRAUS_RAMPA)[number], string> = {} as Record<
    (typeof DEGRAUS_RAMPA)[number],
    string
  >;
  for (const degrau of DEGRAUS_RAMPA) {
    const l = Math.min(0.98, Math.max(0.02, base.l + DELTAS_RAMPA[degrau]));
    ramp[degrau] = hslParaHex(base.h, base.s, l);
  }
  const dourado = corBase;
  const douradoClaro = hslParaHex(base.h, base.s, Math.min(0.95, base.l + 0.1));
  // Cor do texto/ícone que fica em cima do dourado (botões, menu ativo etc.) — preto ou branco,
  // o que der mais contraste com a cor escolhida, pra nunca ficar "letra invisível".
  const douradoContraste = corTextoContraste(dourado);
  return { ramp, dourado, douradoClaro, douradoContraste };
}
