import Link from "next/link";
import { RotateCcw } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { TituloSecao } from "../ui/section-heading";
import { ClienteInativoRow } from "../gerente-virtual/cliente-inativo-row";

const PRESETS = [20, 30, 40, 60];

export const dynamic = "force-dynamic";

export default async function TaxaRetornoPage({
  searchParams,
}: {
  searchParams: Promise<{ dias?: string }>;
}) {
  const session = await requireSession(["ADMIN"]);
  const { dias: diasParam } = await searchParams;
  const dias = Math.max(1, Number.parseInt(diasParam ?? "30", 10) || 30);

  const agora = new Date();
  const limite = new Date(agora);
  limite.setDate(limite.getDate() - dias);

  const clientesComAtendimento = await prisma.cliente.findMany({
    where: { barbeariaId: session.barbeariaId, atendimentos: { some: { status: "CONCLUIDO" } } },
    include: { atendimentos: { where: { status: "CONCLUIDO" }, select: { concluidoEm: true } } },
  });

  function diasDesde(data: Date) {
    return Math.floor((agora.getTime() - data.getTime()) / (1000 * 60 * 60 * 24));
  }

  const clientesSemRetorno = clientesComAtendimento
    .map((c) => {
      const ultimaVisita = c.atendimentos.reduce<Date | null>((max, a) => {
        if (!a.concluidoEm) return max;
        return !max || a.concluidoEm > max ? a.concluidoEm : max;
      }, null);
      return { id: c.id, nome: c.nome, telefone: c.telefone, ultimaVisita, qtdVisitas: c.atendimentos.length };
    })
    .filter((c) => c.telefone && c.ultimaVisita && c.ultimaVisita < limite)
    .sort((a, b) => (a.ultimaVisita && b.ultimaVisita ? a.ultimaVisita.getTime() - b.ultimaVisita.getTime() : 0));

  return (
    <div>
      <TituloSecao
        icon={RotateCcw}
        titulo="Taxa"
        destaque="de Retorno"
        subtitulo="Clientes que já cortaram com a gente antes, mas não voltam há um tempo. Escolha o intervalo e já aparece quem entrar em contato — com o link pronto pra chamar no WhatsApp."
        brilho
      />

      <div className="flex flex-wrap items-center gap-2 mb-6">
        {PRESETS.map((p) => (
          <Link
            key={p}
            href={`/admin/taxa-retorno?dias=${p}`}
            style={dias === p ? { backgroundImage: "linear-gradient(to right, var(--dourado), var(--dourado-claro))" } : undefined}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium border ${
              dias === p
                ? "border-transparent text-[var(--dourado-contraste)]"
                : "bg-white dark:bg-black/30 border-neutral-300 dark:border-white/10 text-neutral-600 dark:text-neutral-300 hover:border-[var(--dourado)]/60"
            }`}
          >
            {p} dias
          </Link>
        ))}

        <form method="get" className="flex items-center gap-2 ml-2">
          <label className="text-neutral-500 dark:text-neutral-400 text-sm">Outro:</label>
          <input
            type="number"
            name="dias"
            defaultValue={PRESETS.includes(dias) ? "" : dias}
            min={1}
            placeholder="dias"
            className="w-20 rounded-lg border border-neutral-300 dark:border-white/10 focus:outline-none focus:ring-2 focus:ring-[var(--dourado)]/40 focus:border-[var(--dourado)]/60 bg-white dark:bg-black/30 px-2 py-1.5 text-sm"
          />
          <button
            type="submit"
            style={{ backgroundImage: "linear-gradient(to right, var(--dourado), var(--dourado-claro))" }}
            className="rounded-lg text-[var(--dourado-contraste)] text-sm font-medium px-3 py-1.5"
          >
            Filtrar
          </button>
        </form>
      </div>

      <h2 className="text-lg font-semibold mb-3">
        Sem voltar há mais de {dias} dias ({clientesSemRetorno.length})
      </h2>
      <div className="space-y-2">
        {clientesSemRetorno.map((c) => (
          <ClienteInativoRow
            key={c.id}
            nome={c.nome}
            telefone={c.telefone!}
            diasSemVoltar={diasDesde(c.ultimaVisita!)}
            qtdVisitas={c.qtdVisitas}
          />
        ))}
        {clientesSemRetorno.length === 0 && (
          <p className="text-neutral-400 dark:text-neutral-500 cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-4 shadow-sm">
            Nenhum cliente sem voltar há mais de {dias} dias — ótimo sinal!
          </p>
        )}
      </div>
    </div>
  );
}
