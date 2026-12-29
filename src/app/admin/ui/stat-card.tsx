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
      className={`anim-entrada relative overflow-hidden rounded-2xl p-5 text-white transition-transform duration-200 hover:-translate-y-1 border border-white/15 ${className}`}
      style={{
        backgroundImage: `linear-gradient(145deg, ${gradienteDe}, ${gradienteVia ?? gradienteDe} 55%, ${gradienteAte})`,
        boxShadow: `0 1px 0 0 rgba(255,255,255,0.35) inset, 0 -16px 32px -16px rgba(0,0,0,0.35) inset, 0 20px 45px -14px color-mix(in srgb, ${gradienteAte} 65%, transparent)`,
      }}
    >
      {/* brilho diagonal (reflexo de vidro) */}
      <div
        className="absolute -inset-y-6 -left-1/3 w-2/3 rotate-[-20deg] pointer-events-none"
        style={{ backgroundImage: "linear-gradient(90deg, transparent, rgba(255,255,255,0.16), transparent)" }}
      />
      <div className="absolute -right-10 -top-10 w-36 h-36 rounded-full bg-white/15 blur-3xl pointer-events-none" />
      <div className="absolute -left-8 -bottom-10 w-28 h-28 rounded-full bg-black/15 blur-2xl pointer-events-none" />

      <div className="relative flex items-center gap-2 mb-4">
        <Icon className="w-5 h-5 text-white drop-shadow-sm shrink-0" />
        <span className="text-sm font-semibold text-white/90 tracking-wide">{label}</span>
      </div>
      <div className="relative flex items-end justify-between gap-2">
        <p className="text-[30px] leading-none font-extrabold tracking-tight tabular-nums drop-shadow-sm">{valor}</p>
        {extra}
      </div>
    </div>
  );
}
