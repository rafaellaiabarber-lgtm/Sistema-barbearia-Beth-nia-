import { prisma } from "@/lib/prisma";
import { requireBarbeariaBySlug } from "@/lib/tenant";
import { AutoRefresh } from "../../(barbeiro)/fila/auto-refresh";

export const dynamic = "force-dynamic";

export default async function FilaStatusPage({ params }: { params: Promise<{ barbeariaSlug: string }> }) {
  const { barbeariaSlug } = await params;
  const barbearia = await requireBarbeariaBySlug(barbeariaSlug);

  const [aguardando, emAtendimento] = await Promise.all([
    // horarioAgendado: null — não conta quem marcou horário pela Agenda, só quem está
    // fisicamente esperando na fila de ordem de chegada (igual à tela interna de Fila).
    prisma.atendimento.count({
      where: { barbeariaId: barbearia.id, status: "AGUARDANDO", horarioAgendado: null },
    }),
    prisma.atendimento.count({ where: { barbeariaId: barbearia.id, status: "EM_ATENDIMENTO" } }),
  ]);

  return (
    <div className="min-h-screen bg-black flex items-center justify-center p-4">
      <AutoRefresh intervaloMs={15000} />
      <div className="w-full max-w-sm text-center">
        <p className="text-neutral-400 text-sm mb-1">{barbearia.nome}</p>
        <h1 className="text-white text-2xl font-bold mb-8">Fila agora</h1>

        <div className="bg-neutral-900 border border-neutral-700 rounded-3xl p-8 mb-4">
          <p className="text-7xl font-black text-orange-400 mb-2">{aguardando}</p>
          <p className="text-neutral-300 text-lg">{aguardando === 1 ? "pessoa esperando" : "pessoas esperando"}</p>
        </div>

        <div className="bg-neutral-900 border border-neutral-700 rounded-2xl p-5">
          <p className="text-3xl font-bold text-lime-400 mb-1">{emAtendimento}</p>
          <p className="text-neutral-400 text-sm">
            {emAtendimento === 1 ? "sendo atendida agora" : "sendo atendidas agora"}
          </p>
        </div>

        <p className="text-neutral-500 text-xs mt-8">Atualiza sozinho — não precisa recarregar a página.</p>
      </div>
    </div>
  );
}
