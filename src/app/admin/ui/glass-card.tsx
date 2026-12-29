import type { ReactNode } from "react";

export function CartaoVidro({
  children,
  className = "",
  tintColor,
}: {
  children: ReactNode;
  className?: string;
  tintColor?: string;
}) {
  return (
    <div
      className={`anim-entrada cartao-painel relative overflow-hidden rounded-2xl p-3 sm:p-4 border bg-white dark:bg-black/25 shadow-sm dark:shadow-[0_1px_0_0_rgba(255,255,255,0.06)_inset,0_20px_40px_-12px_rgba(0,0,0,0.55)] transition-shadow duration-300 ${
        tintColor ? "border-black/5" : "border-black/5 dark:border-white/[0.08]"
      } ${className}`}
      style={
        tintColor
          ? ({ "--tint": tintColor, borderColor: `color-mix(in srgb, ${tintColor} 35%, transparent)` } as React.CSSProperties)
          : undefined
      }
    >
      {/* reflexo concentrado numa região do cartão (canto onde fica o ícone), não espalhado por tudo */}
      <div
        className="hidden dark:block absolute inset-0 pointer-events-none"
        style={
          tintColor
            ? {
                backgroundImage: `radial-gradient(ellipse 70% 60% at 12% 8%, color-mix(in srgb, ${tintColor} 38%, transparent) 0%, color-mix(in srgb, ${tintColor} 14%, transparent) 38%, transparent 62%)`,
              }
            : {
                backgroundImage:
                  "linear-gradient(to bottom, rgba(255,255,255,0.07), rgba(255,255,255,0.02))",
              }
        }
      />
      {tintColor && (
        <div
          className="hidden dark:block absolute top-0 left-6 w-24 h-32 pointer-events-none opacity-70"
          style={{
            backgroundImage: `linear-gradient(to bottom, color-mix(in srgb, ${tintColor} 45%, transparent), transparent)`,
            filter: "blur(10px)",
          }}
        />
      )}
      <div
        className="hidden dark:block absolute inset-x-0 top-0 h-px pointer-events-none"
        style={{
          backgroundImage: tintColor
            ? `linear-gradient(to right, transparent, color-mix(in srgb, ${tintColor} 70%, white), transparent)`
            : "linear-gradient(to right, transparent, rgba(255,255,255,0.25), transparent)",
        }}
      />
      {tintColor && (
        <div
          className="hidden dark:block absolute -top-14 -left-10 w-40 h-40 rounded-full blur-2xl pointer-events-none opacity-40"
          style={{ backgroundColor: tintColor }}
        />
      )}
      <div className="relative">{children}</div>
    </div>
  );
}
