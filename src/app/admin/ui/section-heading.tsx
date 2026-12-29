import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

export function TituloSecao({
  icon: Icon,
  titulo,
  destaque,
  subtitulo,
  acao,
  brilho = false,
}: {
  icon?: LucideIcon;
  titulo: string;
  destaque?: string;
  subtitulo?: string;
  acao?: ReactNode;
  brilho?: boolean;
}) {
  return (
    <div
      className={`relative mb-3 sm:mb-4 ${brilho ? "rounded-2xl px-3 py-3 -mx-3 sm:px-4 sm:py-4 sm:-mx-4" : "pb-2"}`}
    >
      {brilho && (
        <div
          className="hidden dark:block absolute inset-x-0 -top-4 -bottom-4 pointer-events-none dark:bg-[var(--bg-secundario)]/60 [mask-image:radial-gradient(ellipse_80%_75%_at_50%_50%,black_35%,transparent_100%)] [-webkit-mask-image:radial-gradient(ellipse_80%_75%_at_50%_50%,black_35%,transparent_100%)]"
        />
      )}
      {brilho && (
        <div
          className="hidden dark:block absolute top-0 right-0 w-full max-w-xl h-20 pointer-events-none [mask-image:radial-gradient(ellipse_70%_60%_at_80%_40%,black_30%,transparent_100%)] [-webkit-mask-image:radial-gradient(ellipse_70%_60%_at_80%_40%,black_30%,transparent_100%)]"
          style={{
            backgroundImage:
              "linear-gradient(100deg, transparent 0%, transparent 58%, rgba(255,185,40,0.22) 72%, rgba(255,212,90,0.5) 80%, rgba(255,185,40,0.22) 88%, transparent 100%)",
          }}
        />
      )}
      <div className="relative flex items-start justify-between gap-3 sm:gap-4 flex-wrap">
        <div>
          <h1 className="flex items-center gap-2 text-2xl md:text-3xl font-extrabold tracking-tight text-neutral-900 dark:text-white">
            {Icon && <Icon className="w-6 h-6 text-orange-500 dark:text-orange-400 shrink-0" />}
            <span>
              {titulo}
              {destaque && <span className="text-orange-600 dark:text-[var(--dourado)]"> {destaque}</span>}
            </span>
          </h1>
          {subtitulo && <p className="text-sm text-neutral-500 dark:text-neutral-300 mt-1">{subtitulo}</p>}
        </div>
        {acao}
      </div>
    </div>
  );
}
