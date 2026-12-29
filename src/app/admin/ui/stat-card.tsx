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
    <div className={`relative ${className}`}>
      {/* halo — brilho da cor do cartão vazando pro fundo da página, embaixo */}
      <div
        className="hidden dark:block absolute left-1/2 -translate-x-1/2 bottom-0 translate-y-1/2 w-[85%] h-12 rounded-full blur-2xl pointer-events-none opacity-60"
        style={{ backgroundColor: gradienteAte }}
      />
      <div
        className="anim-entrada group relative z-10 overflow-hidden rounded-2xl p-6 text-white transition-all duration-300 hover:-translate-y-1 hover:brightness-[1.06] border border-white/20"
        style={{
          backgroundImage: `linear-gradient(150deg, color-mix(in srgb, ${gradienteDe} 100%, white 22%) 0%, ${gradienteDe} 20%, ${
            gradienteVia ?? gradienteDe
          } 52%, ${gradienteAte} 80%, color-mix(in srgb, ${gradienteAte} 100%, black 35%) 100%)`,
          boxShadow: `0 1px 0 0 rgba(255,255,255,0.4) inset, 1px 0 0 0 rgba(255,255,255,0.12) inset, 0 -22px 40px -18px rgba(0,0,0,0.45) inset, 0 24px 50px -14px color-mix(in srgb, ${gradienteAte} 75%, transparent)`,
        }}
      >
        {/* brilho diagonal (reflexo de vidro) — desliza suave no hover */}
        <div
          className="absolute -inset-y-8 -left-2/3 w-2/3 rotate-[-20deg] pointer-events-none transition-transform duration-700 ease-out group-hover:translate-x-[220%]"
          style={{ backgroundImage: "linear-gradient(90deg, transparent, rgba(255,255,255,0.25), transparent)" }}
        />
        <div className="absolute -right-12 -top-12 w-40 h-40 rounded-full bg-white/20 blur-3xl pointer-events-none transition-opacity duration-300 group-hover:opacity-80" />
        <div className="absolute -left-10 -bottom-12 w-32 h-32 rounded-full bg-black/20 blur-2xl pointer-events-none" />

        <div className="relative flex items-center gap-2.5 mb-6">
          <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-white/15 backdrop-blur-sm ring-1 ring-white/20">
            <Icon className="w-4.5 h-4.5 text-white drop-shadow-sm shrink-0" />
          </span>
          <span className="text-[13px] font-semibold text-white/85 uppercase tracking-wider">{label}</span>
        </div>
        <div className="relative flex items-end justify-between gap-2">
          <p
            className="text-[38px] leading-none font-extrabold tracking-tight tabular-nums"
            style={{ textShadow: `0 2px 20px color-mix(in srgb, ${gradienteAte} 65%, transparent), 0 1px 0 rgba(0,0,0,0.25)` }}
          >
            {valor}
          </p>
          {extra}
        </div>
      </div>
    </div>
  );
}
