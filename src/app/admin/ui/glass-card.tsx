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
      className={`anim-entrada cartao-painel relative overflow-hidden rounded-2xl p-5 border border-black/5 dark:border-white/[0.08] bg-white dark:bg-transparent dark:bg-gradient-to-b dark:from-white/[0.07] dark:to-white/[0.02] dark:backdrop-blur-xl shadow-sm dark:shadow-[0_1px_0_0_rgba(255,255,255,0.06)_inset,0_20px_40px_-12px_rgba(0,0,0,0.55)] transition-shadow duration-300 ${className}`}
    >
      <div className="hidden dark:block absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent pointer-events-none" />
      {tintColor && (
        <div
          className="hidden dark:block absolute -top-16 -right-16 w-48 h-48 rounded-full blur-3xl pointer-events-none opacity-25"
          style={{ backgroundColor: tintColor }}
        />
      )}
      {children}
    </div>
  );
}
