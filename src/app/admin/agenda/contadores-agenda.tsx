export function ContadoresAgenda({
  contadores,
}: {
  contadores: {
    total: number;
    comClube: number;
    semClube: number;
    chegaram: number;
    faltaram: number;
    comandasAbertas: number;
  };
}) {
  const itens = [
    { label: "Agendamentos", valor: contadores.total, cor: "text-neutral-900 dark:text-white" },
    { label: "Com clube", valor: contadores.comClube, cor: "text-orange-600 dark:text-orange-400" },
    { label: "Sem clube", valor: contadores.semClube, cor: "text-neutral-900 dark:text-white" },
    { label: "Chegaram", valor: contadores.chegaram, cor: "text-green-600" },
    { label: "Faltaram", valor: contadores.faltaram, cor: contadores.faltaram > 0 ? "text-red-600" : "text-neutral-900 dark:text-white" },
    { label: "Comandas abertas", valor: contadores.comandasAbertas, cor: "text-purple-600 dark:text-purple-400" },
  ];

  return (
    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 mb-4">
      {itens.map((item) => (
        <div
          key={item.label}
          className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-3 shadow-sm"
        >
          <p className={`text-xl font-bold ${item.cor}`}>{item.valor}</p>
          <p className="text-neutral-500 dark:text-neutral-400 text-[11px] leading-tight">{item.label}</p>
        </div>
      ))}
    </div>
  );
}
