import Link from "next/link";

export function AssinaturasTabs({
  aba,
  contagens,
}: {
  aba: "ativas" | "inadimplentes" | "canceladas";
  contagens: { ativas: number; inadimplentes: number; canceladas: number };
}) {
  const abas = [
    { chave: "ativas" as const, label: "Ativas", href: "/admin/assinaturas", contagem: contagens.ativas },
    {
      chave: "inadimplentes" as const,
      label: "Inadimplentes",
      href: "/admin/assinaturas/inadimplentes",
      contagem: contagens.inadimplentes,
    },
    {
      chave: "canceladas" as const,
      label: "Canceladas",
      href: "/admin/assinaturas/canceladas",
      contagem: contagens.canceladas,
    },
  ];

  return (
    <div className="flex gap-1 mb-6 border-b border-black/5 dark:border-white/10 overflow-x-auto">
      {abas.map((item) => (
        <Link
          key={item.chave}
          href={item.href}
          className={`shrink-0 px-4 py-2 text-sm font-medium border-b-2 -mb-px whitespace-nowrap ${
            aba === item.chave
              ? "border-orange-600 dark:border-[var(--dourado)] text-orange-600 dark:text-[var(--dourado)]"
              : "border-transparent text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200"
          }`}
        >
          {item.label} ({item.contagem})
        </Link>
      ))}
    </div>
  );
}
