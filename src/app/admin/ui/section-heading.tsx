import type { ReactNode } from "react";

export function TituloSecao({
  titulo,
  destaque,
  subtitulo,
  acao,
}: {
  titulo: string;
  destaque?: string;
  subtitulo?: string;
  acao?: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4 mb-6 flex-wrap">
      <div>
        <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-neutral-900 dark:text-white">
          {titulo}
          {destaque && <span className="text-orange-600 dark:text-orange-400"> {destaque}</span>}
        </h1>
        {subtitulo && <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">{subtitulo}</p>}
      </div>
      {acao}
    </div>
  );
}
