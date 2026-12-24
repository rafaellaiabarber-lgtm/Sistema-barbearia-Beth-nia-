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
        className="rounded-lg border border-neutral-300 dark:border-neutral-600 px-3 py-1.5 text-sm hover:bg-neutral-50 dark:hover:bg-neutral-800"
      >
        ← Anterior
      </Link>
      <Link
        href={`${basePath}?data=${hojeISO}`}
        className={`rounded-lg border px-3 py-1.5 text-sm ${
          dataISO === hojeISO
            ? "border-orange-600 bg-orange-50 dark:bg-orange-950 text-orange-600 dark:text-orange-400 font-semibold"
            : "border-neutral-300 dark:border-neutral-600 hover:bg-neutral-50 dark:hover:bg-neutral-800"
        }`}
      >
        Hoje
      </Link>
      <Link
        href={`${basePath}?data=${proximo}`}
        className="rounded-lg border border-neutral-300 dark:border-neutral-600 px-3 py-1.5 text-sm hover:bg-neutral-50 dark:hover:bg-neutral-800"
      >
        Próximo →
      </Link>
      <form method="get" action={basePath} className="flex items-center gap-2">
        <input
          type="date"
          name="data"
          defaultValue={dataISO}
          className="rounded-lg border border-neutral-300 dark:border-neutral-600 px-3 py-1.5 text-sm bg-white dark:bg-neutral-900"
        />
        <button
          type="submit"
          className="rounded-lg bg-orange-600 hover:bg-orange-700 text-white font-semibold px-3 py-1.5 text-sm"
        >
          Ir
        </button>
      </form>
    </div>
  );
}
