"use client";

import { useState } from "react";
import { formatarReais } from "@/lib/format";

type Ponto = { label: string; valor: number };
type Periodo = 7 | 30 | 365;

function numeroAgradavel(valor: number) {
  if (valor <= 0) return 1;
  const grandeza = 10 ** Math.floor(Math.log10(valor));
  const passo = valor / grandeza;
  const passoArredondado = passo <= 1 ? 1 : passo <= 2 ? 2 : passo <= 5 ? 5 : 10;
  return passoArredondado * grandeza;
}

function formatarEixo(centavos: number) {
  const reais = centavos / 100;
  if (reais >= 1000) return `${Math.round(reais / 1000)}k`;
  return `${Math.round(reais)}`;
}

const OPCOES_PERIODO: { valor: Periodo; label: string }[] = [
  { valor: 7, label: "7 dias" },
  { valor: 30, label: "30 dias" },
  { valor: 365, label: "12 meses" },
];

export function GraficoFaturamento({ dados30, dadosMensais }: { dados30: Ponto[]; dadosMensais: Ponto[] }) {
  const [periodo, setPeriodo] = useState<Periodo>(7);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  const dados = periodo === 365 ? dadosMensais : periodo === 30 ? dados30 : dados30.slice(-7);
  const maxReal = Math.max(...dados.map((d) => d.valor), 1);
  const max = numeroAgradavel(maxReal);
  const altura = 220;
  const indiceAtivo = hoverIndex ?? dados.length - 1;
  const ativo = dados[indiceAtivo];
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => max * f);

  function pontoY(valor: number) {
    return altura - (valor / max) * (altura - 10) - 4;
  }

  const coordenadas = dados.map((d, i) => ({
    x: dados.length > 1 ? 4 + (i / (dados.length - 1)) * 92 : 50,
    y: pontoY(d.valor),
    ...d,
  }));

  const linha = coordenadas.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ");
  const area = `${linha} L 100 ${altura} L 0 ${altura} Z`;

  return (
    <div>
      <div className="flex items-center justify-end mb-2">
        <div className="inline-flex rounded-full bg-neutral-100 dark:bg-white/[0.06] border border-neutral-200 dark:border-white/10 p-1 text-xs font-semibold shadow-sm dark:shadow-[0_4px_14px_-6px_rgba(0,0,0,0.5)]">
          {OPCOES_PERIODO.map((op) => (
            <button
              key={op.valor}
              type="button"
              onClick={() => {
                setPeriodo(op.valor);
                setHoverIndex(null);
              }}
              className={`rounded-full px-3 py-1 transition-colors ${
                periodo === op.valor
                  ? "text-[var(--dourado-contraste)] shadow-sm font-bold"
                  : "text-neutral-500 dark:text-neutral-300 hover:text-neutral-700 dark:hover:text-white"
              }`}
              style={periodo === op.valor ? { backgroundImage: "linear-gradient(to right, var(--dourado), var(--dourado-claro))" } : undefined}
            >
              {op.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex gap-2">
        <div className="flex flex-col justify-between text-right text-[11px] text-neutral-500 dark:text-neutral-300 shrink-0" style={{ height: altura }}>
          {[...ticks].reverse().map((t, i) => (
            <span key={i}>{formatarEixo(t)}</span>
          ))}
        </div>

        <div className="relative flex-1" style={{ height: altura }}>
          <div className="absolute inset-0 flex flex-col justify-between pointer-events-none">
            {[...ticks].reverse().map((_, i) => (
              <div key={i} className="border-t border-neutral-200/70 dark:border-white/[0.06]" />
            ))}
          </div>

          {ativo &&
            (() => {
              const x = coordenadas[indiceAtivo].x;
              // perto das bordas, desloca a caixa do tooltip pra não cortar no card (a seta continua no ponto certo)
              const boxShift = x > 85 ? "-92%" : x < 15 ? "-8%" : "-50%";
              return (
                <div
                  className="absolute -translate-y-full z-10 pointer-events-none transition-all duration-150"
                  style={{ left: `${x}%`, top: coordenadas[indiceAtivo].y - 10 }}
                >
                  <div style={{ transform: `translateX(${boxShift})` }}>
                    <div
                      className="rounded-lg text-[var(--dourado-contraste)] text-xs font-bold px-3 py-1.5 shadow-[0_10px_25px_-6px_rgba(255,185,40,0.55)] border border-white/30 whitespace-nowrap w-fit"
                      style={{ backgroundImage: "linear-gradient(135deg, var(--dourado-claro), var(--dourado))" }}
                    >
                      {formatarReais(ativo.valor)}
                    </div>
                  </div>
                  <div
                    className="absolute left-1/2 -translate-x-1/2 w-2.5 h-2.5 rotate-45 border-r border-b border-white/30"
                    style={{ backgroundImage: "linear-gradient(135deg, var(--dourado-claro), var(--dourado))" }}
                  />
                </div>
              );
            })()}

          <svg viewBox={`0 0 100 ${altura}`} preserveAspectRatio="none" className="w-full h-full overflow-visible">
            <defs>
              <linearGradient id="linhaFaturamento" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="var(--dourado-claro)" />
                <stop offset="55%" stopColor="var(--dourado)" />
                <stop offset="100%" stopColor="var(--dourado)" />
              </linearGradient>
              <linearGradient id="areaFaturamento" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--dourado-claro)" stopOpacity="0.55" />
                <stop offset="55%" stopColor="var(--dourado)" stopOpacity="0.16" />
                <stop offset="100%" stopColor="var(--dourado)" stopOpacity="0" />
              </linearGradient>
              <filter id="brilhoLinha" x="-50%" y="-50%" width="200%" height="200%">
                <feGaussianBlur stdDeviation="1.8" result="blurFino" />
                <feMerge>
                  <feMergeNode in="blurFino" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>
            <path d={area} fill="url(#areaFaturamento)" stroke="none" />
            <path
              d={linha}
              fill="none"
              stroke="url(#linhaFaturamento)"
              strokeWidth={3.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              filter="url(#brilhoLinha)"
              vectorEffect="non-scaling-stroke"
            />
            {indiceAtivo >= 0 && (
              <line
                x1={coordenadas[indiceAtivo].x}
                y1={0}
                x2={coordenadas[indiceAtivo].x}
                y2={altura}
                stroke="var(--dourado-claro)"
                strokeOpacity={0.3}
                strokeDasharray="3 3"
                vectorEffect="non-scaling-stroke"
              />
            )}
          </svg>

          {coordenadas.map((p, i) => (
            <div
              key={i}
              className="absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer"
              style={{ left: `${p.x}%`, top: p.y, width: 16, height: 16 }}
              onMouseEnter={() => setHoverIndex(i)}
              onMouseLeave={() => setHoverIndex(null)}
            >
              {i === coordenadas.length - 1 && (
                <span
                  className="absolute inset-0 m-auto w-2.5 h-2.5 rounded-full animate-ping opacity-60"
                  style={{ backgroundColor: "var(--dourado-claro)" }}
                />
              )}
              <span
                className="absolute inset-0 m-auto rounded-full ring-2 ring-white/80 dark:ring-neutral-950"
                style={{
                  width: i === indiceAtivo ? 13 : 10,
                  height: i === indiceAtivo ? 13 : 10,
                  backgroundImage: "linear-gradient(135deg, var(--dourado-claro), var(--dourado))",
                  boxShadow:
                    i === indiceAtivo
                      ? "0 0 20px 4px color-mix(in srgb, var(--dourado) 80%, transparent)"
                      : "0 0 12px 1px color-mix(in srgb, var(--dourado) 65%, transparent)",
                }}
              />
            </div>
          ))}
        </div>
      </div>

      <div className="relative mt-2 pl-8 h-4">
        {(() => {
          // no mobile, com muitos pontos (ex.: 30 dias) as datas ficam ilegíveis — mostra só algumas, igualmente espaçadas.
          // com poucos pontos (7 dias, 12 meses) todas as labels já cabem, então mantém todas.
          const passo = coordenadas.length > 10 ? Math.ceil(coordenadas.length / 6) : 1;
          return coordenadas.map((p, i) => {
            const mostrarNoMobile = i % passo === 0 || i === coordenadas.length - 1;
            return (
              <div
                key={i}
                className={`absolute top-0 -translate-x-1/2 text-center text-[11px] whitespace-nowrap text-neutral-500 dark:text-neutral-300 ${
                  mostrarNoMobile ? "" : "hidden sm:block"
                }`}
                style={{ left: `${p.x}%`, fontWeight: i === indiceAtivo ? 700 : 400 }}
              >
                {p.label}
              </div>
            );
          });
        })()}
      </div>
    </div>
  );
}
