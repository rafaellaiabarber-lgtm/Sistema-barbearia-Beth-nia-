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
  // Cor do texto/ícone — branco por padrão (sempre contrasta bem com as cores fixas do sistema:
  // dourado, vermelho, azul, verde, roxo). Só precisa mudar quando o cartão usa a cor de destaque
  // escolhida livremente pela pessoa (var(--dourado)) — passe "var(--dourado-contraste)" nesse caso.
  corTexto = "#ffffff",
}: {
  icon: LucideIcon;
  label: string;
  valor: ReactNode;
  gradienteDe: string;
  gradienteVia?: string;
  gradienteAte: string;
  extra?: ReactNode;
  className?: string;
  corTexto?: string;
}) {
  return (
    <div className={`relative ${className}`}>
      {/* halo — nuvem de luz da cor do cartão, mais contida e definida (sem exagerar no desfoque) */}
      <div
        className="hidden dark:block absolute -inset-x-3 -inset-y-4 rounded-[2rem] blur-2xl pointer-events-none opacity-[0.4]"
        style={{ backgroundColor: gradienteAte }}
      />
      <div
        className="hidden dark:block absolute left-1/2 -translate-x-1/2 bottom-0 translate-y-1/2 w-[85%] h-10 rounded-full blur-xl pointer-events-none opacity-75"
        style={{ backgroundColor: gradienteAte }}
      />
      <div
        className="anim-entrada group relative z-10 overflow-hidden rounded-2xl p-4 sm:p-5 transition-all duration-300 hover:-translate-y-1 hover:brightness-[1.06] border border-white/35"
        style={{
          color: corTexto,
          backgroundImage: `linear-gradient(150deg, color-mix(in srgb, ${gradienteDe} 100%, white 22%) 0%, ${gradienteDe} 20%, ${
            gradienteVia ?? gradienteDe
          } 52%, ${gradienteAte} 80%, color-mix(in srgb, ${gradienteAte} 100%, black 35%) 100%)`,
          boxShadow: `0 0 0 1px color-mix(in srgb, ${gradienteDe} 60%, white 25%) inset, 0 0 0 1.5px color-mix(in srgb, ${gradienteAte} 55%, black 25%), 0 1px 0 0 rgba(255,255,255,0.5) inset, 1px 0 0 0 rgba(255,255,255,0.16) inset, 0 -22px 40px -18px rgba(0,0,0,0.45) inset, 0 24px 55px -12px color-mix(in srgb, ${gradienteAte} 80%, transparent), 0 -8px 40px -14px color-mix(in srgb, ${gradienteDe} 60%, transparent)`,
        }}
      >
        {/* reflexo concentrado — ponto de luz no canto superior, mais forte que o resto do cartão */}
        <div
          className="absolute -right-10 -top-14 w-48 h-48 rounded-full bg-white/30 blur-3xl pointer-events-none transition-opacity duration-300 group-hover:opacity-90"
        />
        <div className="absolute -left-10 -bottom-12 w-32 h-32 rounded-full bg-black/25 blur-2xl pointer-events-none" />

        {/* reflexo fino na borda superior — camada nítida (contorno do vidro) + camada suave (brilho) */}
        <div className="absolute top-0 left-[6%] right-[6%] h-px bg-white/60 pointer-events-none" />
        <div className="absolute top-0 left-[8%] right-[8%] h-5 rounded-b-full bg-white/30 blur-sm pointer-events-none" />

        {/* brilho diagonal (reflexo de vidro) — desliza suave no hover */}
        <div
          className="absolute -inset-y-8 -left-2/3 w-2/3 rotate-[-20deg] pointer-events-none transition-transform duration-700 ease-out group-hover:translate-x-[220%]"
          style={{ backgroundImage: "linear-gradient(90deg, transparent, rgba(255,255,255,0.28), transparent)" }}
        />

        <div className="relative flex items-center gap-2 mb-3 sm:mb-4">
          <span className="inline-flex items-center justify-center w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-white/15 ring-1 ring-white/20">
            <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" style={{ color: corTexto }} />
          </span>
          <span className="text-xs sm:text-[13px] font-medium" style={{ color: corTexto, opacity: 0.85 }}>
            {label}
          </span>
        </div>
        <div className="relative flex items-center justify-between gap-2">
          <p
            className="text-[23px] sm:text-[28px] leading-none font-extrabold tracking-tight tabular-nums"
            style={{ textShadow: `0 1px 0 rgba(0,0,0,0.2)` }}
          >
            {valor}
          </p>
          {extra}
        </div>
      </div>
    </div>
  );
}
