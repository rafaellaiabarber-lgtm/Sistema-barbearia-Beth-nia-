import Link from "next/link";

function somarDias(dataISO: string, dias: number): string {
  const [ano, mes, dia] = dataISO.split("-").map(Number);
  const data = new Date();
  data.setFullYear(ano, mes - 1, dia + dias);
  data.setHours(0, 0, 0, 0);
  const anoR = data.getFullYear();
  const mesR = String(data.getMonth() + 1).padStart(2, "0");
  const diaR = String(data.getDate()).padStart(2, "0");
  return `${anoR}-${mesR}-${diaR}`;
}

export function DateNav({
  dataISO,
  hojeISO,
  basePath = "/admin/agenda",
}: {
  dataISO: string;
  hojeISO: string;
  basePath?: string;
}) {
  const anterior = somarDias(dataISO, -1);
  const proximo = somarDias(dataISO, 1);

  return (
    <div className="flex flex-wrap items-center gap-2 mb-4">
      <Link
        href={`${basePath}?data=${anterior}`}
        className="rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-black/25 px-3 py-1.5 text-sm hover:bg-neutral-50 dark:hover:bg-white/[0.06] transition-colors"
      >
        ← Anterior
      </Link>
      <Link
        href={`${basePath}?data=${hojeISO}`}
        style={dataISO === hojeISO ? { backgroundImage: "linear-gradient(to right, var(--dourado), var(--dourado-claro))" } : undefined}
        className={`rounded-lg border px-3 py-1.5 text-sm transition-colors ${
          dataISO === hojeISO
            ? "border-transparent text-[var(--dourado-contraste)] font-semibold shadow-[0_6px_16px_-6px_rgba(255,185,40,0.5)]"
            : "border-neutral-300 dark:border-white/10 bg-white dark:bg-black/25 hover:bg-neutral-50 dark:hover:bg-white/[0.06]"
        }`}
      >
        Hoje
      </Link>
      <Link
        href={`${basePath}?data=${proximo}`}
        className="rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-black/25 px-3 py-1.5 text-sm hover:bg-neutral-50 dark:hover:bg-white/[0.06] transition-colors"
      >
        Próximo →
      </Link>
      <form method="get" action={basePath} className="flex items-center gap-2">
        <input
          type="date"
          name="data"
          defaultValue={dataISO}
          className="rounded-lg border border-neutral-300 dark:border-white/10 px-3 py-1.5 text-sm bg-white dark:bg-black/30 focus:outline-none focus:ring-2 focus:ring-[var(--dourado)]/40 focus:border-[var(--dourado)]/60"
        />
        <button
          type="submit"
          style={{ backgroundImage: "linear-gradient(to right, var(--dourado), var(--dourado-claro))" }}
          className="rounded-lg text-[var(--dourado-contraste)] font-semibold px-3 py-1.5 text-sm"
        >
          Ir
        </button>
      </form>
    </div>
  );
}
