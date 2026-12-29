import type { ReactNode } from "react";

export function CartaoVidro({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={`anim-entrada cartao-painel relative overflow-hidden rounded-2xl p-5 border border-black/5 dark:border-white/10 bg-white dark:bg-white/[0.04] dark:backdrop-blur-xl shadow-sm dark:shadow-[0_8px_30px_rgba(0,0,0,0.45)] ${className}`}
    >
      {children}
    </div>
  );
}
