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
  const idBase = `${tamanho}-${espessura}-${cor.replace(/[^a-zA-Z0-9]/g, "")}`;

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0 transition-transform duration-300 hover:scale-105"
      style={{ width: tamanho, height: tamanho }}
    >
      <svg width={tamanho} height={tamanho} className="-rotate-90 overflow-visible">
        <defs>
          <filter id={`brilho-anel-${idBase}`} x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <linearGradient id={`gradiente-anel-${idBase}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={cor} stopOpacity="0.65" />
            <stop offset="100%" stopColor={cor} />
          </linearGradient>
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
          stroke={`url(#gradiente-anel-${idBase})`}
          strokeWidth={espessura}
          strokeDasharray={circunferencia}
          strokeDashoffset={offset}
          strokeLinecap="round"
          filter={`url(#brilho-anel-${idBase})`}
          style={{ transition: "stroke-dashoffset 0.8s cubic-bezier(0.22, 1, 0.36, 1)" }}
        />
      </svg>
      <span className="absolute text-sm font-extrabold tabular-nums text-neutral-700 dark:text-white">{Math.round(p)}%</span>
    </div>
  );
}
