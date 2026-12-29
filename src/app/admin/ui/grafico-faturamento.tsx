"use client";

import { useState } from "react";
import { formatarReais } from "@/lib/format";

type Ponto = { label: string; valor: number };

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

export function GraficoFaturamento({ dados30 }: { dados30: Ponto[] }) {
  const [periodo, setPeriodo] = useState<7 | 30>(7);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  const dados = periodo === 7 ? dados30.slice(-7) : dados30;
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
          {([7, 30] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => {
                setPeriodo(p);
                setHoverIndex(null);
              }}
              className={`rounded-full px-3 py-1 transition-colors ${
                periodo === p
                  ? "bg-gradient-to-r from-amber-400 to-orange-600 text-white shadow-sm"
                  : "text-neutral-500 dark:text-neutral-400 hover:text-neutral-700 dark:hover:text-white"
              }`}
            >
              {p} dias
            </button>
          ))}
        </div>
      </div>

      <div className="flex gap-2">
        <div className="flex flex-col justify-between text-right text-[11px] text-neutral-500 dark:text-neutral-400 shrink-0" style={{ height: altura }}>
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

          {ativo && (
            <div
              className="absolute -translate-x-1/2 -translate-y-full z-10 pointer-events-none transition-all duration-150"
              style={{ left: `${coordenadas[indiceAtivo].x}%`, top: coordenadas[indiceAtivo].y - 10 }}
            >
              <div className="rounded-lg bg-gradient-to-br from-amber-400 to-orange-600 text-white text-xs font-bold px-3 py-1.5 shadow-[0_10px_25px_-6px_rgba(234,88,12,0.6)] border border-white/20 whitespace-nowrap">
                {formatarReais(ativo.valor)}
              </div>
            </div>
          )}

          <svg viewBox={`0 0 100 ${altura}`} preserveAspectRatio="none" className="w-full h-full overflow-visible">
            <defs>
              <linearGradient id="linhaFaturamento" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="var(--color-amber-300)" />
                <stop offset="55%" stopColor="var(--color-amber-500)" />
                <stop offset="100%" stopColor="var(--color-orange-600)" />
              </linearGradient>
              <linearGradient id="areaFaturamento" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--color-amber-400)" stopOpacity="0.55" />
                <stop offset="55%" stopColor="var(--color-orange-500)" stopOpacity="0.18" />
                <stop offset="100%" stopColor="var(--color-orange-500)" stopOpacity="0" />
              </linearGradient>
              <filter id="brilhoLinha" x="-50%" y="-50%" width="200%" height="200%">
                <feGaussianBlur stdDeviation="1.6" result="blurFino" />
                <feGaussianBlur stdDeviation="6" result="blurGrosso" />
                <feMerge>
                  <feMergeNode in="blurGrosso" />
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
                stroke="var(--color-orange-400)"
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
                <span className="absolute inset-0 m-auto w-2.5 h-2.5 rounded-full bg-orange-400 animate-ping opacity-60" />
              )}
              <span
                className="absolute inset-0 m-auto rounded-full ring-2 ring-white/80 dark:ring-neutral-950"
                style={{
                  width: i === indiceAtivo ? 11 : 8,
                  height: i === indiceAtivo ? 11 : 8,
                  backgroundColor: "var(--color-orange-500)",
                  boxShadow:
                    i === indiceAtivo
                      ? "0 0 12px 2px color-mix(in srgb, var(--color-orange-500) 70%, transparent)"
                      : "0 0 6px 0 color-mix(in srgb, var(--color-orange-500) 50%, transparent)",
                }}
              />
            </div>
          ))}
        </div>
      </div>

      <div className="flex mt-2 pl-8">
        {coordenadas.map((p, i) => (
          <div
            key={i}
            className="flex-1 text-center text-[11px] text-neutral-500 dark:text-neutral-400 truncate"
            style={{ fontWeight: i === indiceAtivo ? 700 : 400 }}
          >
            {p.label}
          </div>
        ))}
      </div>
    </div>
  );
}
