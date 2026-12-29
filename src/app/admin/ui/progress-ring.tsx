export function AnelProgresso({
  percentual,
  cor,
  tamanho = 64,
  espessura = 6,
}: {
  percentual: number;
  cor: string;
  tamanho?: number;
  espessura?: number;
}) {
  const p = Math.max(0, Math.min(100, percentual));
  const raio = (tamanho - espessura) / 2;
  const circunferencia = 2 * Math.PI * raio;
  const offset = circunferencia - (p / 100) * circunferencia;

  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: tamanho, height: tamanho }}>
      <svg width={tamanho} height={tamanho} className="-rotate-90 overflow-visible">
        <defs>
          <filter id={`brilho-anel-${tamanho}-${espessura}`} x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <circle
          cx={tamanho / 2}
          cy={tamanho / 2}
          r={raio}
          fill="none"
          stroke="currentColor"
          strokeOpacity={0.08}
          strokeWidth={espessura}
        />
        <circle
          cx={tamanho / 2}
          cy={tamanho / 2}
          r={raio}
          fill="none"
          stroke={cor}
          strokeWidth={espessura}
          strokeDasharray={circunferencia}
          strokeDashoffset={offset}
          strokeLinecap="round"
          filter={`url(#brilho-anel-${tamanho}-${espessura})`}
          style={{ transition: "stroke-dashoffset 0.6s ease" }}
        />
      </svg>
      <span className="absolute text-sm font-extrabold tabular-nums text-neutral-700 dark:text-white">{Math.round(p)}%</span>
    </div>
  );
}
