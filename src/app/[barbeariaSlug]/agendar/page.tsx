import { prisma } from "@/lib/prisma";
import { requireBarbeariaBySlug } from "@/lib/tenant";
import { estaPausadoHoje } from "@/lib/periodo";
import { AgendaWizard } from "./agenda-wizard";

export const dynamic = "force-dynamic";

export default async function AgendarPage({ params }: { params: Promise<{ barbeariaSlug: string }> }) {
  const { barbeariaSlug } = await params;
  const barbearia = await requireBarbeariaBySlug(barbeariaSlug);

  // Não filtra por trabalhaHoje aqui — ao contrário do totem (só pra quem atende agora), o
  // cliente escolhe o barbeiro ANTES de escolher a data, podendo marcar pra um dia futuro em
  // que ele trabalhe (ex. um barbeiro só de fim de semana continua agendável numa quarta-feira).
  // A disponibilidade por dia já é calculada certo pelos horários livres de cada data.
  const [todosBarbeiros, servicos] = await Promise.all([
    prisma.barbeiro.findMany({ where: { ativo: true, barbeariaId: barbearia.id }, orderBy: { nome: "asc" } }),
    prisma.servico.findMany({ where: { ativo: true, barbeariaId: barbearia.id }, orderBy: { nome: "asc" } }),
  ]);
  const barbeiros = todosBarbeiros.filter((b) => !estaPausadoHoje(b.pausadoEm));

  return (
    <div className="min-h-screen bg-black flex items-center justify-center p-4">
      <AgendaWizard
        barbeariaSlug={barbearia.slug}
        barbeariaNome={barbearia.nome}
        barbeiros={barbeiros.map((b) => ({ id: b.id, nome: b.nome }))}
        servicos={servicos.map((s) => ({ id: s.id, nome: s.nome, duracaoMinutos: s.duracaoMinutos, precoCentavos: s.precoCentavos }))}
        vapidPublicKey={process.env.VAPID_PUBLIC_KEY ?? null}
      />
    </div>
  );
}
