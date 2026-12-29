import { CalendarDays } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { TituloSecao } from "../../admin/ui/section-heading";
import { DateNav } from "../../admin/agenda/date-nav";
import { AgendaGrid, type Bloco, type ColunaBarbeiro } from "../../admin/agenda/agenda-grid";
import { nomeServicosAgendados } from "@/lib/agenda";
import { meiaNoiteBrasilia, inicioDoDiaBrasilia, fimDoDiaBrasilia, diaDaSemanaBrasilia, formatarDataISOBrasilia } from "@/lib/fuso";

export const dynamic = "force-dynamic";

function parseDataISO(valor: string | undefined): Date {
  if (valor && /^\d{4}-\d{2}-\d{2}$/.test(valor)) {
    const [ano, mes, dia] = valor.split("-").map(Number);
    return meiaNoiteBrasilia(ano, mes, dia);
  }
  return inicioDoDiaBrasilia(new Date());
}

function minutosDoHorario(hora: string): number {
  const [h, m] = hora.split(":").map(Number);
  return h * 60 + (m || 0);
}

// Minutos decorridos desde a meia-noite (em Brasília) do dia selecionado — ver mesma função em
// admin/agenda/page.tsx.
function minutosDaData(data: Date, inicioDoDia: Date): number {
  return Math.round((data.getTime() - inicioDoDia.getTime()) / 60000);
}

export default async function MinhaAgendaPage({
  searchParams,
}: {
  searchParams: Promise<{ data?: string }>;
}) {
  const session = await requireSession(["ADMIN", "BARBEIRO"]);
  const { data: dataParam } = await searchParams;

  if (!session.barbeiroId) {
    return (
      <div className="p-4 md:p-8">
        <TituloSecao icon={CalendarDays} titulo="Minha Agenda" brilho />
        <p className="text-neutral-500 dark:text-neutral-400">Essa área é só para o perfil de barbeiro.</p>
      </div>
    );
  }

  const agora = new Date();
  const hojeISO = formatarDataISOBrasilia(agora);

  const diaSelecionado = parseDataISO(dataParam);
  const dataISO = formatarDataISOBrasilia(diaSelecionado);
  const diaSemana = diaDaSemanaBrasilia(diaSelecionado);
  const ehHoje = dataISO === hojeISO;

  const inicioDoDia = new Date(diaSelecionado);
  const fimDoDia = fimDoDiaBrasilia(diaSelecionado);

  const [barbeiro, atendimentos, bloqueios] = await Promise.all([
    prisma.barbeiro.findUnique({
      where: { id: session.barbeiroId },
      include: { jornadas: true },
    }),
    prisma.atendimento.findMany({
      where: {
        barbeariaId: session.barbeariaId,
        barbeiroId: session.barbeiroId,
        horarioAgendado: { gte: inicioDoDia, lte: fimDoDia },
      },
      include: { cliente: true, servicoAgendado: true },
      orderBy: { horarioAgendado: "asc" },
    }),
    prisma.bloqueioAgenda.findMany({
      where: {
        barbeariaId: session.barbeariaId,
        barbeiroId: session.barbeiroId,
        inicio: { lte: fimDoDia },
        fim: { gte: inicioDoDia },
      },
    }),
  ]);

  const idsServicosDoDia = [...new Set(atendimentos.flatMap((a) => a.servicosAgendadosIds))];
  const servicosDoDia =
    idsServicosDoDia.length > 0
      ? await prisma.servico.findMany({ where: { id: { in: idsServicosDoDia } }, select: { id: true, nome: true } })
      : [];
  const nomesPorServicoId = new Map(servicosDoDia.map((s) => [s.id, s.nome]));

  const jornadaHoje = barbeiro?.jornadas.find((j) => j.diaSemana === diaSemana);

  let colunas: ColunaBarbeiro[] = [];
  let globalStartMin = 0;
  let globalEndMin = 0;

  if (barbeiro && jornadaHoje) {
    const workStartMin = minutosDoHorario(jornadaHoje.horaInicio);
    const workEndMin = minutosDoHorario(jornadaHoje.horaFim);
    globalStartMin = Math.floor(workStartMin / 60) * 60;
    globalEndMin = Math.ceil(workEndMin / 60) * 60;

    const almocoInicio = jornadaHoje.almocoInicio ? minutosDoHorario(jornadaHoje.almocoInicio) : null;
    const almocoFim = jornadaHoje.almocoFim ? minutosDoHorario(jornadaHoje.almocoFim) : null;

    const blocos: Bloco[] = [];

    for (const a of atendimentos) {
      if (!a.horarioAgendado) continue;
      const inicioMin = minutosDaData(a.horarioAgendado, inicioDoDia) - globalStartMin;
      const duracao = a.duracaoMinutos ?? a.servicoAgendado?.duracaoMinutos ?? 30;
      blocos.push({
        tipo: "agendamento",
        id: a.id,
        topMin: inicioMin,
        durMin: duracao,
        horarioLabel: a.horarioAgendado.toLocaleTimeString("pt-BR", {
          hour: "2-digit",
          minute: "2-digit",
          timeZone: "America/Sao_Paulo",
        }),
        clienteNome: a.cliente.nome,
        clienteTelefone: a.cliente.telefone,
        servicoNome: nomeServicosAgendados(a.servicosAgendadosIds, nomesPorServicoId, a.servicoAgendado?.nome),
        status: a.status,
      });
    }

    let minutosBloqueio = 0;
    for (const bl of bloqueios) {
      const inicioClip = bl.inicio < inicioDoDia ? inicioDoDia : bl.inicio;
      const fimClip = bl.fim > fimDoDia ? fimDoDia : bl.fim;
      const topMin = minutosDaData(inicioClip, inicioDoDia) - globalStartMin;
      const durMin = (fimClip.getTime() - inicioClip.getTime()) / 60000;
      if (durMin <= 0) continue;
      minutosBloqueio += durMin;
      blocos.push({ tipo: "bloqueio", id: bl.id, topMin, durMin, motivo: bl.motivo });
    }

    const agendamentosValidos = atendimentos.filter((a) => a.status !== "CANCELADO");
    const minutosAlmoco = almocoInicio != null && almocoFim != null ? almocoFim - almocoInicio : 0;
    const minutosDisponiveis = Math.max(workEndMin - workStartMin - minutosAlmoco - minutosBloqueio, 1);
    const minutosOcupados = agendamentosValidos.reduce(
      (soma, a) => soma + (a.duracaoMinutos ?? a.servicoAgendado?.duracaoMinutos ?? 30),
      0
    );

    colunas = [
      {
        barbeiroId: barbeiro.id,
        nome: barbeiro.nome,
        trabalhaHoje: true,
        agendCount: agendamentosValidos.length,
        ocupacaoPercent: Math.min(100, Math.round((minutosOcupados / minutosDisponiveis) * 100)),
        almoco:
          almocoInicio != null && almocoFim != null
            ? { topMin: almocoInicio - globalStartMin, durMin: almocoFim - almocoInicio }
            : undefined,
        blocos,
      },
    ];
  }

  return (
    <div className="p-4 md:p-8">
      <TituloSecao
        icon={CalendarDays}
        titulo="Minha Agenda"
        subtitulo="Só pra consulta — os horários marcados com você nesse dia. Pra editar, cancelar ou remarcar, fale com o admin."
        brilho
      />

      <DateNav dataISO={dataISO} hojeISO={hojeISO} basePath="/minha-agenda" />

      {colunas.length > 0 ? (
        <AgendaGrid
          globalStartMin={globalStartMin}
          globalEndMin={globalEndMin}
          colunas={colunas}
          nowMin={ehHoje ? minutosDaData(agora, inicioDoDia) : null}
          readOnly
        />
      ) : (
        <p className="text-neutral-400 dark:text-neutral-500 mb-6">Você não tem horário cadastrado pra esse dia.</p>
      )}
    </div>
  );
}
