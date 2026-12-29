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
      className={`anim-entrada relative overflow-hidden rounded-2xl p-6 text-white transition-transform duration-200 hover:-translate-y-1 border border-white/20 ${className}`}
      style={{
        backgroundImage: `linear-gradient(150deg, color-mix(in srgb, ${gradienteDe} 100%, white 18%) 0%, ${gradienteDe} 22%, ${
          gradienteVia ?? gradienteDe
        } 55%, ${gradienteAte} 82%, color-mix(in srgb, ${gradienteAte} 100%, black 30%) 100%)`,
        boxShadow: `0 1px 0 0 rgba(255,255,255,0.4) inset, 0 -22px 40px -18px rgba(0,0,0,0.45) inset, 0 24px 50px -14px color-mix(in srgb, ${gradienteAte} 70%, transparent)`,
      }}
    >
      {/* brilho diagonal (reflexo de vidro) */}
      <div
        className="absolute -inset-y-8 -left-1/3 w-2/3 rotate-[-20deg] pointer-events-none"
        style={{ backgroundImage: "linear-gradient(90deg, transparent, rgba(255,255,255,0.22), transparent)" }}
      />
      <div className="absolute -right-12 -top-12 w-40 h-40 rounded-full bg-white/20 blur-3xl pointer-events-none" />
      <div className="absolute -left-10 -bottom-12 w-32 h-32 rounded-full bg-black/20 blur-2xl pointer-events-none" />

      <div className="relative flex items-center gap-2.5 mb-6">
        <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-white/15 backdrop-blur-sm">
          <Icon className="w-4.5 h-4.5 text-white drop-shadow-sm shrink-0" />
        </span>
        <span className="text-sm font-semibold text-white/90 tracking-wide">{label}</span>
      </div>
      <div className="relative flex items-end justify-between gap-2">
        <p className="text-[36px] leading-none font-extrabold tracking-tight tabular-nums drop-shadow-sm">{valor}</p>
        {extra}
      </div>
    </div>
  );
}
