import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

export function TituloSecao({
  icon: Icon,
  titulo,
  destaque,
  subtitulo,
  acao,
}: {
  icon?: LucideIcon;
  titulo: string;
  destaque?: string;
  subtitulo?: string;
  acao?: ReactNode;
}) {
  return (
    <div className="relative overflow-hidden rounded-2xl mb-6">
      <div className="hidden dark:block absolute -z-10 -top-20 -right-10 w-[28rem] h-40 rotate-[-10deg] bg-gradient-to-r from-transparent via-amber-400/25 to-transparent blur-2xl pointer-events-none" />
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="flex items-center gap-2 text-2xl md:text-3xl font-extrabold tracking-tight text-neutral-900 dark:text-white">
            {Icon && <Icon className="w-6 h-6 text-orange-500 dark:text-orange-400 shrink-0" />}
            <span>
              {titulo}
              {destaque && <span className="text-orange-600 dark:text-orange-400"> {destaque}</span>}
            </span>
          </h1>
          {subtitulo && <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">{subtitulo}</p>}
        </div>
        {acao}
      </div>
    </div>
  );
}
