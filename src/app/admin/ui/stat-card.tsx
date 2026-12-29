import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

export function CartaoEstatistica({
  icon: Icon,
  label,
  valor,
  gradienteDe,
  gradienteAte,
  extra,
  className = "",
}: {
  icon: LucideIcon;
  label: string;
  valor: ReactNode;
  gradienteDe: string;
  gradienteAte: string;
  extra?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`anim-entrada relative overflow-hidden rounded-2xl p-5 text-white shadow-lg transition-transform duration-200 hover:-translate-y-1 ${className}`}
      style={{ backgroundImage: `linear-gradient(135deg, ${gradienteDe}, ${gradienteAte})` }}
    >
      <div className="absolute -right-8 -top-8 w-32 h-32 rounded-full bg-white/15 blur-2xl pointer-events-none" />
      <div className="absolute -left-10 bottom-0 w-24 h-24 rounded-full bg-black/10 blur-2xl pointer-events-none" />
      <div className="relative flex items-start justify-between mb-4">
        <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-white/20 backdrop-blur-sm">
          <Icon className="w-5 h-5" />
        </span>
        {extra}
      </div>
      <p className="relative text-white/80 text-sm mb-1">{label}</p>
      <p className="relative text-3xl font-extrabold tracking-tight">{valor}</p>
    </div>
  );
}
