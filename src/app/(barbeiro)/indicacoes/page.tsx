import { UserPlus } from "lucide-react";
import { requireSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { calcularIntervalo } from "@/lib/periodo";
import { TituloSecao } from "../../admin/ui/section-heading";
import { NovaIndicacaoForm } from "./nova-indicacao-form";
import { IndicacaoRow } from "./indicacao-row";

export default async function IndicacoesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; barbeiroId?: string }>;
}) {
  const session = await requireSession(["ADMIN", "BARBEIRO"]);
  const souAdmin = session.role === "ADMIN";

  const { status, barbeiroId: barbeiroIdParam } = await searchParams;
  const statusFiltro = status === "contatadas" || status === "pendentes" ? status : "todas";

  const barbeiros = souAdmin
    ? await prisma.barbeiro.findMany({ where: { ativo: true, barbeariaId: session.barbeariaId }, orderBy: { nome: "asc" } })
    : [];

  const barbeiroFiltro = souAdmin ? barbeiroIdParam || undefined : (session.barbeiroId ?? "__nenhum__");

  const indicacoes = await prisma.indicacao.findMany({
    where: {
      barbeariaId: session.barbeariaId,
      barbeiroId: barbeiroFiltro,
      ...(statusFiltro === "contatadas" ? { contatada: true } : {}),
      ...(statusFiltro === "pendentes" ? { contatada: false } : {}),
    },
    include: { barbeiro: true },
    orderBy: { criadoEm: "desc" },
  });

  const semana = calcularIntervalo("semana", new Date());
  const totalPendentes = indicacoes.filter((i) => !i.contatada).length;
  const totalSemana = indicacoes.filter((i) => i.criadoEm >= semana.inicio && i.criadoEm <= semana.fim).length;

  return (
    <div className="p-4 md:p-8">
      <TituloSecao
        icon={UserPlus}
        titulo="Indicações"
        subtitulo="Contatos indicados por clientes — use pra preencher os horários vazios."
        brilho
      />

      <div className="grid grid-cols-2 gap-4 mb-6 max-w-md">
        <div className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-4 shadow-sm">
          <p className="text-2xl font-bold text-orange-600 dark:text-[var(--dourado)]">{totalPendentes}</p>
          <p className="text-neutral-500 dark:text-neutral-400 text-sm">Pendente(s)</p>
        </div>
        <div className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-4 shadow-sm">
          <p className="text-2xl font-bold text-neutral-700 dark:text-neutral-200">{totalSemana}</p>
          <p className="text-neutral-500 dark:text-neutral-400 text-sm">Indicações essa semana</p>
        </div>
      </div>

      <NovaIndicacaoForm barbeiros={barbeiros} souAdmin={souAdmin} />

      <form method="get" className="flex flex-wrap items-end gap-3 mb-6 cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-4 shadow-sm">
        <div>
          <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Status</label>
          <select
            name="status"
            defaultValue={statusFiltro}
            className="rounded-lg border border-neutral-300 dark:border-white/10 focus:outline-none focus:ring-2 focus:ring-[var(--dourado)]/40 focus:border-[var(--dourado)]/60 px-3 py-2 text-sm bg-white dark:bg-black/30"
          >
            <option value="todas">Todas</option>
            <option value="pendentes">Pendentes</option>
            <option value="contatadas">Já contatadas</option>
          </select>
        </div>
        {souAdmin && (
          <div>
            <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Barbeiro</label>
            <select
              name="barbeiroId"
              defaultValue={barbeiroIdParam ?? ""}
              className="rounded-lg border border-neutral-300 dark:border-white/10 focus:outline-none focus:ring-2 focus:ring-[var(--dourado)]/40 focus:border-[var(--dourado)]/60 px-3 py-2 text-sm bg-white dark:bg-black/30"
            >
              <option value="">Todos</option>
              {barbeiros.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.nome}
                </option>
              ))}
            </select>
          </div>
        )}
        <button
          type="submit"
          style={{ backgroundImage: "linear-gradient(to right, var(--dourado), var(--dourado-claro))" }}
          className="rounded-lg text-[var(--dourado-contraste)] font-semibold px-4 py-2 text-sm"
        >
          Filtrar
        </button>
      </form>

      <div className="space-y-2">
        {indicacoes.map((i) => (
          <IndicacaoRow
            key={i.id}
            id={i.id}
            nome={i.nome}
            telefone={i.telefone}
            contatada={i.contatada}
            convertida={i.convertida}
            barbeiroNome={souAdmin ? i.barbeiro.nome : null}
            criadoEm={i.criadoEm}
          />
        ))}
        {indicacoes.length === 0 && <p className="text-neutral-400 dark:text-neutral-500">Nenhuma indicação por aqui ainda.</p>}
      </div>
    </div>
  );
}
