import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

export function CartaoEstatistica({
  icon: Icon,
  label,
  valor,
  gradienteDe,
  gradienteVia,
  gradienteAte,
  extra,
  className = "",
}: {
  icon: LucideIcon;
  label: string;
  valor: ReactNode;
  gradienteDe: string;
  gradienteVia?: string;
  gradienteAte: string;
  extra?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`anim-entrada relative overflow-hidden rounded-2xl p-5 text-white shadow-lg transition-transform duration-200 hover:-translate-y-1 ${className}`}
      style={{
        backgroundImage: `linear-gradient(135deg, ${gradienteDe}, ${gradienteVia ?? gradienteDe}, ${gradienteAte})`,
      }}
    >
      <div className="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/15 to-transparent pointer-events-none" />
      <div className="absolute -right-10 -top-10 w-32 h-32 rounded-full bg-white/10 blur-2xl pointer-events-none" />

      <div className="relative flex items-center gap-2 mb-3">
        <Icon className="w-5 h-5 text-white/90 shrink-0" />
        <span className="text-sm font-semibold text-white/90">{label}</span>
      </div>
      <div className="relative flex items-end justify-between gap-2">
        <p className="text-[26px] leading-none font-extrabold tracking-tight">{valor}</p>
        {extra}
      </div>
    </div>
  );
}
