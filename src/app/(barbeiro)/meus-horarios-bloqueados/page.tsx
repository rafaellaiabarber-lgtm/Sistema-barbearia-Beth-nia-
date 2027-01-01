import { redirect } from "next/navigation";
import { CalendarOff } from "lucide-react";
import { requireSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { TituloSecao } from "../../admin/ui/section-heading";
import { NovoBloqueioForm } from "./novo-bloqueio-form";
import { BloqueioRow } from "./bloqueio-row";

export default async function MeusHorariosBloqueadosPage() {
  const session = await requireSession(["ADMIN", "BARBEIRO"]);

  // Bloquear agenda agora é um controle só do dono da barbearia — o colaborador não tem mais
  // acesso a essa tela (o item já nem aparece mais no menu dele).
  if (session.role === "BARBEIRO") {
    const barbearia = await prisma.barbearia.findUnique({ where: { id: session.barbeariaId }, select: { modoOperacao: true } });
    redirect(barbearia?.modoOperacao === "AGENDAMENTO" ? "/inicio" : "/fila");
  }

  if (!session.barbeiroId) {
    return (
      <div className="p-4 md:p-8">
        <TituloSecao icon={CalendarOff} titulo="Bloquear agenda" brilho />
        <p className="text-neutral-500 dark:text-neutral-400">Essa área é só para o perfil de barbeiro.</p>
      </div>
    );
  }

  const bloqueios = await prisma.bloqueioAgenda.findMany({
    where: { barbeiroId: session.barbeiroId, barbeariaId: session.barbeariaId, fim: { gte: new Date() } },
    orderBy: { inicio: "asc" },
  });

  return (
    <div className="p-4 md:p-8">
      <TituloSecao
        icon={CalendarOff}
        titulo="Bloquear agenda"
        subtitulo="Marque um período em que você não vai atender — um horário específico, o almoço, um dia inteiro ou uma folga de vários dias. Esses horários somem da lista de horários livres de quem for marcar pelo link de agendamento."
        brilho
      />

      <NovoBloqueioForm />

      <div className="space-y-2">
        {bloqueios.map((b) => (
          <BloqueioRow key={b.id} id={b.id} inicio={b.inicio} fim={b.fim} motivo={b.motivo} />
        ))}
        {bloqueios.length === 0 && <p className="text-neutral-400 dark:text-neutral-500">Nenhum bloqueio futuro.</p>}
      </div>
    </div>
  );
}
