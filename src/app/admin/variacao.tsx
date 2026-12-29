export function Variacao({
  atual,
  anterior,
  claro,
  pilula,
  comparativo = "vs. período anterior",
}: {
  atual: number;
  anterior: number;
  claro?: boolean;
  pilula?: boolean;
  comparativo?: string;
}) {
  if (anterior === 0) {
    if (atual === 0) return null;
    if (pilula) {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-white/25 text-white text-xs font-bold px-2 py-0.5 backdrop-blur-sm">
          novo
        </span>
      );
    }
    return <span className={`text-xs font-medium ${claro ? "text-white/90" : "text-green-600"}`}>novo</span>;
  }

  const percentual = ((atual - anterior) / Math.abs(anterior)) * 100;
  const positivo = percentual >= 0;

  if (pilula) {
    return (
      <span className="inline-flex flex-col items-end">
        <span
          className={`inline-flex items-center gap-1 rounded-full text-xs font-bold px-2 py-0.5 backdrop-blur-sm ${
            positivo ? "bg-green-500/90 text-white" : "bg-red-500/90 text-white"
          }`}
        >
          {positivo ? "▲" : "▼"} {Math.abs(percentual).toFixed(0)}%
        </span>
        <span className="text-[10px] text-white/70 mt-1">{comparativo}</span>
      </span>
    );
  }

  const corClaro = "text-white/90";
  const corEscuro = positivo ? "text-green-600" : "text-red-600";

  return (
    <span className={`text-xs font-medium ${claro ? corClaro : corEscuro}`}>
      {positivo ? "▲" : "▼"} {Math.abs(percentual).toFixed(0)}% {comparativo}
    </span>
  );
}
