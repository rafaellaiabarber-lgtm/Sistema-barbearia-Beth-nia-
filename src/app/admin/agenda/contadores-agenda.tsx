import { CartaoVidro } from "../ui/glass-card";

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
    { label: "Agendamentos", valor: contadores.total, cor: "var(--dourado)", tint: "var(--dourado)" },
    { label: "Com clube", valor: contadores.comClube, cor: "var(--roxo-premium)", tint: "var(--roxo-premium)" },
    { label: "Sem clube", valor: contadores.semClube, cor: "var(--azul-eletrico)", tint: "var(--azul-eletrico)" },
    { label: "Chegaram", valor: contadores.chegaram, cor: "var(--verde-esmeralda)", tint: "var(--verde-esmeralda)" },
    {
      label: "Faltaram",
      valor: contadores.faltaram,
      cor: contadores.faltaram > 0 ? "var(--vermelho-premium)" : undefined,
      tint: contadores.faltaram > 0 ? "var(--vermelho-premium)" : undefined,
    },
    { label: "Comandas abertas", valor: contadores.comandasAbertas, cor: "var(--roxo-premium)", tint: "var(--roxo-premium)" },
  ];

  return (
    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 mb-4">
      {itens.map((item) => (
        <CartaoVidro key={item.label} tintColor={item.tint}>
          <p
            className={`text-xl font-bold ${item.cor ? "" : "text-neutral-900 dark:text-white"}`}
            style={item.cor ? { color: item.cor } : undefined}
          >
            {item.valor}
          </p>
          <p className="text-neutral-500 dark:text-neutral-400 text-[11px] leading-tight">{item.label}</p>
        </CartaoVidro>
      ))}
    </div>
  );
}
