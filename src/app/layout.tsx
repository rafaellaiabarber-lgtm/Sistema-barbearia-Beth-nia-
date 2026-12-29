import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./globals.css";

const geist = Geist({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Barbearia Bethânia",
  description: "Sistema de fila, clientes e financeiro da Barbearia Bethânia",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${geist.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script
          // Roda antes da hidratação pra evitar o "flash" da tela clara. Escuro é o padrão agora;
          // só fica claro se a pessoa escolheu isso explicitamente antes (salvo em localStorage).
          dangerouslySetInnerHTML={{
            __html: `try {
              var tema = localStorage.getItem('tema');
              if (tema !== 'claro') {
                document.documentElement.classList.add('dark');
              }
              if (localStorage.getItem('valoresOcultos') === 'sim') {
                document.documentElement.classList.add('ocultar-valores');
              }
              var corHex = localStorage.getItem('corTemaHex');
              if (!corHex) {
                var corTemaAntigo = localStorage.getItem('corTema');
                if (corTemaAntigo === 'azul') corHex = '#2563eb';
                else if (corTemaAntigo === 'roxo') corHex = '#7c3aed';
              }
              if (corHex && /^#[0-9a-fA-F]{6}$/.test(corHex)) {
                var r = parseInt(corHex.slice(1, 3), 16) / 255;
                var g = parseInt(corHex.slice(3, 5), 16) / 255;
                var b = parseInt(corHex.slice(5, 7), 16) / 255;
                var max = Math.max(r, g, b), min = Math.min(r, g, b);
                var l = (max + min) / 2, h = 0, s = 0;
                if (max !== min) {
                  var d = max - min;
                  s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
                  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
                  else if (max === g) h = ((b - r) / d + 2) * 60;
                  else h = ((r - g) / d + 4) * 60;
                }
                var paraHex = function (v) {
                  return Math.round(v * 255).toString(16).padStart(2, '0');
                };
                var hslParaHex = function (hh, ss, ll) {
                  ss = Math.min(1, Math.max(0, ss));
                  ll = Math.min(1, Math.max(0, ll));
                  var c = (1 - Math.abs(2 * ll - 1)) * ss;
                  var x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
                  var m = ll - c / 2, rr = 0, gg = 0, bb = 0;
                  if (hh < 60) { rr = c; gg = x; bb = 0; }
                  else if (hh < 120) { rr = x; gg = c; bb = 0; }
                  else if (hh < 180) { rr = 0; gg = c; bb = x; }
                  else if (hh < 240) { rr = 0; gg = x; bb = c; }
                  else if (hh < 300) { rr = x; gg = 0; bb = c; }
                  else { rr = c; gg = 0; bb = x; }
                  return '#' + paraHex(rr + m) + paraHex(gg + m) + paraHex(bb + m);
                };
                var deltas = { '50': 0.483, '100': 0.436, '200': 0.349, '300': 0.242, '400': 0.128, '500': 0.049, '600': 0, '700': -0.078, '800': -0.145, '900': -0.204, '950': -0.337 };
                var raiz = document.documentElement.style;
                for (var degrau in deltas) {
                  var ll2 = Math.min(0.98, Math.max(0.02, l + deltas[degrau]));
                  raiz.setProperty('--color-orange-' + degrau, hslParaHex(h, s, ll2));
                }
                raiz.setProperty('--dourado', corHex);
                raiz.setProperty('--dourado-claro', hslParaHex(h, s, Math.min(0.95, l + 0.1)));
                var rr2 = parseInt(corHex.slice(1, 3), 16), gg2 = parseInt(corHex.slice(3, 5), 16), bb2 = parseInt(corHex.slice(5, 7), 16);
                var luminancia = (0.299 * rr2 + 0.587 * gg2 + 0.114 * bb2) / 255;
                raiz.setProperty('--dourado-contraste', luminancia > 0.6 ? '#000000' : '#ffffff');
              }
            } catch (e) {}`,
          }}
        />
      </head>
      <body
        className="min-h-full flex flex-col font-sans bg-neutral-50 text-neutral-900 dark:bg-neutral-950 dark:text-neutral-100"
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}
