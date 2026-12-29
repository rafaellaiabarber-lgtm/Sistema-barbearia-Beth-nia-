export function EvolucaoSemanal({ valores, titulo, descricao }: { valores: number[]; titulo: string; descricao: string }) {
  const max = Math.max(...valores, 1);
  return (
    <div className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-5 shadow-sm">
      <p className="text-sm font-semibold text-neutral-700 dark:text-neutral-200 mb-3">{titulo}</p>
      <div className="flex items-end gap-2 h-24">
        {valores.map((v, i) => (
          <div key={i} className="flex-1 flex flex-col items-center gap-1">
            <div
              className="w-full bg-orange-400 dark:[background-image:linear-gradient(to_top,var(--dourado),var(--dourado-claro))] rounded-t"
              style={{ height: `${Math.max((v / max) * 100, v > 0 ? 8 : 2)}%` }}
            />
            <p className="text-neutral-400 dark:text-neutral-500 text-xs">S{i + 1}</p>
          </div>
        ))}
      </div>
      <p className="text-neutral-400 dark:text-neutral-500 text-xs mt-3">{descricao}</p>
    </div>
  );
}
