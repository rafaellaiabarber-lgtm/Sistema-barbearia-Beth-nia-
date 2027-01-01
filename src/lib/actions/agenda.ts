"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { setCurrentBarbearia } from "@/lib/tenant-context";
import { barbeariaEstaAtiva } from "@/lib/barbearia-status";
import { normalizarTelefone } from "@/lib/format";
import { slotsDisponiveisNoDia } from "@/lib/agenda";
import { meiaNoiteBrasilia, inicioDoDiaBrasilia, fimDoDiaBrasilia, diaDaSemanaBrasilia, formatarDataISOBrasilia } from "@/lib/fuso";
import { criarNotificacaoBarbeiro } from "@/lib/notificacoes";
import type { JornadaDia } from "@/lib/jornada";

// Cliente com assinatura cancelada, ou negativada manualmente pelo admin (cobrança automática
// que falhou de verdade), não consegue marcar horário sozinho pelo link público — precisa
// resolver a assinatura com a barbearia antes. Só vale pro autoagendamento: o admin ainda pode
// lançar manualmente pra esse cliente se quiser.
async function assinaturaBloqueiaAutoagendamento(barbeariaId: string, clienteId: string): Promise<string | null> {
  const assinatura = await prisma.assinatura.findFirst({
    where: { barbeariaId, clienteId },
    orderBy: { criadoEm: "desc" },
  });
  if (!assinatura) return null;

  if (assinatura.status === "CANCELADA") {
    return "Sua assinatura está cancelada — fale com a barbearia antes de marcar um novo horário.";
  }

  if (assinatura.situacaoAcesso === "BLOQUEADO") {
    return "Seu agendamento está bloqueado pela barbearia — fale com a barbearia antes de marcar um novo horário.";
  }
  if (assinatura.situacaoAcesso === "SUSPENSO") {
    return "Sua assinatura está com o pagamento atrasado — fale com a barbearia antes de marcar um novo horário.";
  }

  return null;
}

// Impede o cliente avulso de empilhar vários agendamentos de uma vez (pelo link público): só
// libera marcar um novo depois que o agendamento pendente anterior for concluído, e só depois de
// passar intervaloMinimoAgendamentoDias desde essa conclusão. Configurado em Barbearia (ver
// agenda-configuracoes). Só vale pro autoagendamento — o admin ainda pode lançar manualmente.
async function intervaloBloqueiaAutoagendamento(
  barbeariaId: string,
  clienteId: string,
  intervaloMinimoAgendamentoDias: number
): Promise<string | null> {
  const pendente = await prisma.atendimento.findFirst({
    where: {
      barbeariaId,
      clienteId,
      status: { in: ["AGUARDANDO", "EM_ATENDIMENTO"] },
      horarioAgendado: { not: null },
    },
  });
  if (pendente) {
    return "Você já tem um agendamento marcado — espere ele acontecer antes de marcar outro, ou fale com a barbearia.";
  }

  const ultimoConcluido = await prisma.atendimento.findFirst({
    where: { barbeariaId, clienteId, status: "CONCLUIDO", concluidoEm: { not: null } },
    orderBy: { concluidoEm: "desc" },
  });
  if (ultimoConcluido?.concluidoEm) {
    const liberadoEm = ultimoConcluido.concluidoEm.getTime() + intervaloMinimoAgendamentoDias * 24 * 60 * 60 * 1000;
    if (Date.now() < liberadoEm) {
      return `Só é possível marcar um novo agendamento ${intervaloMinimoAgendamentoDias} dia(s) depois do seu último atendimento.`;
    }
  }

  return null;
}

function parseDataLocal(dataISO: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dataISO)) return null;
  const [ano, mes, dia] = dataISO.split("-").map(Number);
  return meiaNoiteBrasilia(ano, mes, dia);
}

export type SlotsState = {
  erro?: string;
  slots?: string[]; // ISO strings
  duracaoMinutos?: number;
};

export async function buscarSlotsDisponiveis(
  barbeariaSlug: string,
  barbeiroId: string,
  servicoIds: string[],
  dataISO: string
): Promise<SlotsState> {
  const barbearia = await prisma.barbearia.findUnique({ where: { slug: barbeariaSlug } });
  if (!barbearia || !(await barbeariaEstaAtiva(barbearia))) return { erro: "Barbearia não encontrada." };
  setCurrentBarbearia(barbearia.id);

  const data = parseDataLocal(dataISO);
  if (!data) return { erro: "Data inválida." };

  const [barbeiro, servicosEscolhidos] = await Promise.all([
    prisma.barbeiro.findFirst({
      where: { id: barbeiroId, ativo: true, barbeariaId: barbearia.id },
      include: { jornadas: true },
    }),
    prisma.servico.findMany({ where: { id: { in: servicoIds }, ativo: true, barbeariaId: barbearia.id }, orderBy: { nome: "asc" } }),
  ]);
  if (!barbeiro) return { erro: "Barbeiro inválido." };
  if (servicosEscolhidos.length === 0) return { erro: "Serviço inválido." };
  const duracaoTotalMinutos = servicosEscolhidos.reduce((s, servico) => s + servico.duracaoMinutos, 0);

  const fimDoDia = fimDoDiaBrasilia(data);

  const agendamentosNoDia = await prisma.atendimento.findMany({
    where: {
      barbeariaId: barbearia.id,
      barbeiroId: barbeiro.id,
      horarioAgendado: { gte: data, lte: fimDoDia },
      status: { in: ["AGUARDANDO", "EM_ATENDIMENTO"] },
    },
    include: { servicoAgendado: true },
  });

  const ocupados = agendamentosNoDia
    .filter((a) => a.horarioAgendado)
    .map((a) => {
      const duracao = a.duracaoMinutos ?? a.servicoAgendado?.duracaoMinutos ?? 30;
      const inicio = a.horarioAgendado!;
      const fim = new Date(inicio.getTime() + duracao * 60000);
      return { inicio, fim };
    });

  const bloqueiosNoDia = await prisma.bloqueioAgenda.findMany({
    where: { barbeariaId: barbearia.id, barbeiroId: barbeiro.id, inicio: { lte: fimDoDia }, fim: { gte: data } },
  });
  for (const b of bloqueiosNoDia) ocupados.push({ inicio: b.inicio, fim: b.fim });

  const jornadaDoDia: JornadaDia | undefined = barbeiro.jornadas.find((j) => j.diaSemana === diaDaSemanaBrasilia(data));

  const slots = slotsDisponiveisNoDia({
    jornadaDoDia,
    duracaoMinutos: duracaoTotalMinutos,
    ocupados,
    data,
    agora: new Date(),
  });

  return { slots: slots.map((s) => s.toISOString()), duracaoMinutos: duracaoTotalMinutos };
}

export type SlotsBarbeiro = { barbeiroId: string; slots: string[] };
export type SlotsTodosBarbeirosState = { erro?: string; porBarbeiro?: SlotsBarbeiro[]; duracaoMinutos?: number };

// Igual a buscarSlotsDisponiveis, mas pra TODOS os barbeiros ativos de uma vez só (3 consultas no
// banco, não uma por barbeiro) — usado na etapa "sem preferência" do agendamento público, pra
// filtrar quem tem horário livre naquele dia e pra juntar os horários de todo mundo numa lista só.
export async function buscarSlotsTodosBarbeiros(
  barbeariaSlug: string,
  servicoIds: string[],
  dataISO: string
): Promise<SlotsTodosBarbeirosState> {
  const barbearia = await prisma.barbearia.findUnique({ where: { slug: barbeariaSlug } });
  if (!barbearia || !(await barbeariaEstaAtiva(barbearia))) return { erro: "Barbearia não encontrada." };
  setCurrentBarbearia(barbearia.id);

  const data = parseDataLocal(dataISO);
  if (!data) return { erro: "Data inválida." };

  const [barbeiros, servicosEscolhidos] = await Promise.all([
    prisma.barbeiro.findMany({
      where: { ativo: true, barbeariaId: barbearia.id },
      include: { jornadas: true },
      orderBy: { nome: "asc" },
    }),
    prisma.servico.findMany({ where: { id: { in: servicoIds }, ativo: true, barbeariaId: barbearia.id }, orderBy: { nome: "asc" } }),
  ]);
  if (servicosEscolhidos.length === 0) return { erro: "Serviço inválido." };
  const duracaoTotalMinutos = servicosEscolhidos.reduce((s, servico) => s + servico.duracaoMinutos, 0);

  const fimDoDia = fimDoDiaBrasilia(data);

  const [agendamentosNoDia, bloqueiosNoDia] = await Promise.all([
    prisma.atendimento.findMany({
      where: {
        barbeariaId: barbearia.id,
        horarioAgendado: { gte: data, lte: fimDoDia },
        status: { in: ["AGUARDANDO", "EM_ATENDIMENTO"] },
      },
      include: { servicoAgendado: true },
    }),
    prisma.bloqueioAgenda.findMany({
      where: { barbeariaId: barbearia.id, inicio: { lte: fimDoDia }, fim: { gte: data } },
    }),
  ]);

  const diaSemana = diaDaSemanaBrasilia(data);
  const porBarbeiro: SlotsBarbeiro[] = [];
  for (const barbeiro of barbeiros) {
    const ocupados = agendamentosNoDia
      .filter((a) => a.barbeiroId === barbeiro.id && a.horarioAgendado)
      .map((a) => {
        const duracao = a.duracaoMinutos ?? a.servicoAgendado?.duracaoMinutos ?? 30;
        const inicio = a.horarioAgendado!;
        const fim = new Date(inicio.getTime() + duracao * 60000);
        return { inicio, fim };
      });
    for (const b of bloqueiosNoDia.filter((bl) => bl.barbeiroId === barbeiro.id)) {
      ocupados.push({ inicio: b.inicio, fim: b.fim });
    }
    const jornadaDoDia: JornadaDia | undefined = barbeiro.jornadas.find((j) => j.diaSemana === diaSemana);
    const slots = slotsDisponiveisNoDia({
      jornadaDoDia,
      duracaoMinutos: duracaoTotalMinutos,
      ocupados,
      data,
      agora: new Date(),
    });
    if (slots.length > 0) {
      porBarbeiro.push({ barbeiroId: barbeiro.id, slots: slots.map((s) => s.toISOString()) });
    }
  }

  return { porBarbeiro, duracaoMinutos: duracaoTotalMinutos };
}

export type AgendarState = { erro?: string; sucesso?: boolean; atendimentoId?: string };

async function criarAgendamentoValidado({
  barbeariaId,
  barbeiroId,
  servicoIds,
  horario,
  nome,
  telefone,
}: {
  barbeariaId: string;
  barbeiroId: string;
  servicoIds: string[];
  horario: Date;
  nome: string;
  telefone: string;
}): Promise<AgendarState> {
  const [barbeiro, servicosEscolhidos, cliente] = await Promise.all([
    prisma.barbeiro.findFirst({ where: { id: barbeiroId, ativo: true, barbeariaId }, include: { jornadas: true } }),
    prisma.servico.findMany({ where: { id: { in: servicoIds }, ativo: true, barbeariaId }, orderBy: { nome: "asc" } }),
    prisma.cliente.upsert({
      where: { barbeariaId_telefone: { barbeariaId, telefone } },
      update: { nome },
      create: { barbeariaId, nome, telefone },
    }),
  ]);
  if (!barbeiro) return { erro: "Barbeiro inválido." };
  if (servicosEscolhidos.length === 0) return { erro: "Serviço inválido." };
  const duracaoTotalMinutos = servicosEscolhidos.reduce((s, servico) => s + servico.duracaoMinutos, 0);

  // Reconfirma a disponibilidade no momento de salvar — outra pessoa pode ter marcado
  // esse mesmo horário entre a lista de horários ser vista e a confirmação.
  const inicioDoDia = inicioDoDiaBrasilia(horario);
  const fimDoDia = fimDoDiaBrasilia(horario);
  const agendamentosNoDia = await prisma.atendimento.findMany({
    where: {
      barbeariaId,
      barbeiroId: barbeiro.id,
      horarioAgendado: { gte: inicioDoDia, lte: fimDoDia },
      status: { in: ["AGUARDANDO", "EM_ATENDIMENTO"] },
    },
    include: { servicoAgendado: true },
  });
  const ocupados = agendamentosNoDia
    .filter((a) => a.horarioAgendado)
    .map((a) => {
      const duracao = a.duracaoMinutos ?? a.servicoAgendado?.duracaoMinutos ?? 30;
      const inicio = a.horarioAgendado!;
      return { inicio, fim: new Date(inicio.getTime() + duracao * 60000) };
    });
  const bloqueiosNoDia = await prisma.bloqueioAgenda.findMany({
    where: { barbeariaId, barbeiroId: barbeiro.id, inicio: { lte: fimDoDia }, fim: { gte: inicioDoDia } },
  });
  for (const b of bloqueiosNoDia) ocupados.push({ inicio: b.inicio, fim: b.fim });

  const jornadaDoDia: JornadaDia | undefined = barbeiro.jornadas.find(
    (j) => j.diaSemana === diaDaSemanaBrasilia(horario)
  );
  const slotsValidos = slotsDisponiveisNoDia({
    jornadaDoDia,
    duracaoMinutos: duracaoTotalMinutos,
    ocupados,
    data: inicioDoDia,
    agora: new Date(),
  });
  const continuaDisponivel = slotsValidos.some((s) => s.getTime() === horario.getTime());
  if (!continuaDisponivel) {
    return { erro: "Esse horário acabou de ser ocupado — escolha outro, por favor." };
  }

  // servicoAgendadoId aponta só pro primeiro serviço escolhido (compatibilidade com telas que
  // ainda leem esse campo); servicosAgendadosIds guarda todos, pra mostrar certo na grade.
  const atendimento = await prisma.atendimento.create({
    data: {
      barbeariaId,
      clienteId: cliente.id,
      barbeiroId: barbeiro.id,
      servicoAgendadoId: servicosEscolhidos[0].id,
      servicosAgendadosIds: servicosEscolhidos.map((s) => s.id),
      duracaoMinutos: duracaoTotalMinutos,
      horarioAgendado: horario,
      status: "AGUARDANDO",
    },
  });

  const horarioLabel = horario.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });
  await criarNotificacaoBarbeiro(
    barbeariaId,
    barbeiro.id,
    `Novo agendamento: ${cliente.nome} às ${horarioLabel}`,
    `/minha-agenda?data=${formatarDataISOBrasilia(horario)}`
  );

  revalidatePath("/admin/agenda");
  return { sucesso: true, atendimentoId: atendimento.id };
}

export async function criarAgendamento(_prevState: AgendarState, formData: FormData): Promise<AgendarState> {
  const barbeariaSlug = String(formData.get("barbeariaSlug") ?? "").trim();
  const barbeiroId = String(formData.get("barbeiroId") ?? "").trim();
  const servicoIds = formData.getAll("servicoIds").map(String).filter(Boolean);
  const horarioIso = String(formData.get("horario") ?? "").trim();
  const nome = String(formData.get("nome") ?? "").trim();
  const telefone = normalizarTelefone(String(formData.get("telefone") ?? ""));

  if (!nome) return { erro: "Informe seu nome." };
  if (!telefone) return { erro: "Informe seu telefone." };
  if (servicoIds.length === 0) return { erro: "Escolha ao menos um serviço." };
  if (!horarioIso) return { erro: "Escolha um horário." };
  const horario = new Date(horarioIso);
  if (Number.isNaN(horario.getTime())) return { erro: "Horário inválido." };
  if (horario.getTime() < Date.now() - 60000) return { erro: "Esse horário já passou — escolha outro." };

  const barbearia = await prisma.barbearia.findUnique({ where: { slug: barbeariaSlug } });
  if (!barbearia || !(await barbeariaEstaAtiva(barbearia))) return { erro: "Barbearia não encontrada." };
  setCurrentBarbearia(barbearia.id);

  // Defesa em profundidade do limite de dias mostrado no "Qual dia?" do wizard — rejeita aqui
  // também, caso alguém monte a requisição direto pulando a tela.
  const limiteDias = barbearia.limiteDiasAgendamento ?? 14;
  const fimJanela = new Date(fimDoDiaBrasilia(new Date()).getTime() + (limiteDias - 1) * 24 * 60 * 60 * 1000);
  if (horario.getTime() > fimJanela.getTime()) {
    return { erro: `Só é possível agendar com até ${limiteDias} dia(s) de antecedência — escolha uma data mais próxima.` };
  }

  const clienteExistente = await prisma.cliente.findUnique({
    where: { barbeariaId_telefone: { barbeariaId: barbearia.id, telefone } },
  });
  if (clienteExistente) {
    const motivoBloqueio = await assinaturaBloqueiaAutoagendamento(barbearia.id, clienteExistente.id);
    if (motivoBloqueio) return { erro: motivoBloqueio };

    if (clienteExistente.bloqueadoAutoagendamentoAte && clienteExistente.bloqueadoAutoagendamentoAte > new Date()) {
      return {
        erro: "Não é possível agendar sozinho no momento (cancelamento recente) — fale com a barbearia pra marcar.",
      };
    }

    const bloqueadoComEsseBarbeiro = await prisma.clienteBarbeiroBloqueado.findUnique({
      where: { clienteId_barbeiroId: { clienteId: clienteExistente.id, barbeiroId } },
    });
    if (bloqueadoComEsseBarbeiro) {
      return { erro: "Não é possível agendar com esse profissional — escolha outro, por favor." };
    }

    if (barbearia.intervaloMinimoAgendamentoDias !== null) {
      const motivoIntervalo = await intervaloBloqueiaAutoagendamento(
        barbearia.id,
        clienteExistente.id,
        barbearia.intervaloMinimoAgendamentoDias
      );
      if (motivoIntervalo) return { erro: motivoIntervalo };
    }
  }

  return criarAgendamentoValidado({ barbeariaId: barbearia.id, barbeiroId, servicoIds, horario, nome, telefone });
}

export async function criarAgendamentoAdmin(_prevState: AgendarState, formData: FormData): Promise<AgendarState> {
  const session = await requireSession(["ADMIN"]);

  const barbeiroId = String(formData.get("barbeiroId") ?? "").trim();
  const servicoId = String(formData.get("servicoId") ?? "").trim();
  const horarioIso = String(formData.get("horario") ?? "").trim();
  const nome = String(formData.get("nome") ?? "").trim();
  const telefone = normalizarTelefone(String(formData.get("telefone") ?? ""));

  if (!barbeiroId) return { erro: "Escolha o barbeiro." };
  if (!servicoId) return { erro: "Escolha o serviço." };
  if (!nome) return { erro: "Informe o nome do cliente." };
  if (!telefone) return { erro: "Informe o telefone do cliente." };
  if (!horarioIso) return { erro: "Escolha um horário." };
  const horario = new Date(horarioIso);
  if (Number.isNaN(horario.getTime())) return { erro: "Horário inválido." };
  if (horario.getTime() < Date.now() - 60000) return { erro: "Esse horário já passou — escolha outro." };

  return criarAgendamentoValidado({ barbeariaId: session.barbeariaId, barbeiroId, servicoIds: [servicoId], horario, nome, telefone });
}

export async function iniciarAgendamento(atendimentoId: string) {
  const session = await requireSession(["ADMIN", "BARBEIRO"]);

  const atendimento = await prisma.atendimento.findFirst({
    where: { id: atendimentoId, barbeariaId: session.barbeariaId, status: "AGUARDANDO", horarioAgendado: { not: null } },
  });
  if (!atendimento || !atendimento.barbeiroId) return;
  // Um barbeiro só inicia o próprio agendamento — o admin pode iniciar o de qualquer um.
  if (session.role === "BARBEIRO" && atendimento.barbeiroId !== session.barbeiroId) return;

  const emAndamento = await prisma.atendimento.findFirst({
    where: { barbeiroId: atendimento.barbeiroId, status: "EM_ATENDIMENTO", barbeariaId: session.barbeariaId },
  });
  if (emAndamento) return;

  await prisma.atendimento.update({
    where: { id: atendimentoId },
    data: { status: "EM_ATENDIMENTO", chamadoEm: new Date() },
  });

  revalidatePath("/admin/agenda");
  revalidatePath("/minha-agenda");
  revalidatePath("/fila");
}

// Marca manualmente que o barbeiro (ou admin) confirmou com o cliente que ele vai comparecer —
// não existe confirmação automática do lado do cliente ainda, então isso é sempre um registro
// manual. Só informativo: não muda o status nem libera/ocupa nada na agenda.
export async function confirmarPresenca(atendimentoId: string) {
  const session = await requireSession(["ADMIN", "BARBEIRO"]);

  const atendimento = await prisma.atendimento.findFirst({
    where: { id: atendimentoId, barbeariaId: session.barbeariaId, status: "AGUARDANDO", horarioAgendado: { not: null } },
  });
  if (!atendimento) return;
  if (session.role === "BARBEIRO" && atendimento.barbeiroId !== session.barbeiroId) return;

  await prisma.atendimento.update({
    where: { id: atendimentoId },
    data: { confirmadoEm: new Date() },
  });

  revalidatePath("/admin/agenda");
  revalidatePath("/minha-agenda");
}

// Só apaga agendamentos que ainda não viraram atendimento de verdade (aguardando, já cancelado
// ou o cliente não compareceu) — em atendimento ou concluído tem histórico/comissão/faturamento
// ligados, então isso continua passando por "cancelar", nunca por apagar.
export async function apagarAgendamento(atendimentoId: string) {
  const session = await requireSession(["ADMIN"]);

  await prisma.atendimento.deleteMany({
    where: {
      id: atendimentoId,
      barbeariaId: session.barbeariaId,
      status: { in: ["AGUARDANDO", "CANCELADO", "NAO_COMPARECEU"] },
      horarioAgendado: { not: null },
    },
  });

  revalidatePath("/admin/agenda");
}

const DURACAO_MIN_MINUTOS = 15;
const DURACAO_MAX_MINUTOS = 480;

// Corrige a duração de UM agendamento específico na grade, sem mexer na duração padrão do
// serviço (que vale pra todo mundo). Não bloqueia por sobreposição — é uma correção manual do
// admin, que já vê o resultado na própria grade.
export async function alterarDuracaoAgendamento(atendimentoId: string, novaDuracaoMinutos: number) {
  const session = await requireSession(["ADMIN"]);
  if (!Number.isFinite(novaDuracaoMinutos)) return;
  const duracao = Math.min(DURACAO_MAX_MINUTOS, Math.max(DURACAO_MIN_MINUTOS, Math.round(novaDuracaoMinutos)));

  await prisma.atendimento.updateMany({
    where: {
      id: atendimentoId,
      barbeariaId: session.barbeariaId,
      status: { in: ["AGUARDANDO", "EM_ATENDIMENTO"] },
      horarioAgendado: { not: null },
    },
    data: { duracaoMinutos: duracao },
  });

  revalidatePath("/admin/agenda");
}

export type BloqueioState = { erro?: string; sucesso?: boolean };

export async function criarBloqueioAgenda(_prevState: BloqueioState, formData: FormData): Promise<BloqueioState> {
  const session = await requireSession(["ADMIN", "BARBEIRO"]);

  const barbeiroIdForm = String(formData.get("barbeiroId") ?? "").trim();
  const barbeiroId = session.role === "BARBEIRO" ? session.barbeiroId : barbeiroIdForm || session.barbeiroId;
  if (!barbeiroId) return { erro: "Escolha o barbeiro." };
  if (session.role === "BARBEIRO" && barbeiroId !== session.barbeiroId) {
    return { erro: "Você só pode bloquear a sua própria agenda." };
  }

  const data = String(formData.get("data") ?? "").trim();
  const diaTodo = formData.get("diaTodo") === "on";
  const horaInicio = String(formData.get("horaInicio") ?? "").trim();
  const horaFim = String(formData.get("horaFim") ?? "").trim();
  const motivo = String(formData.get("motivo") ?? "").trim() || null;
  // Só vale pra "dia todo" — um intervalo de horário específico (ex.: almoço) não faz sentido
  // repetir em vários dias de uma vez, então nesse caso a data final é ignorada.
  const dataFimForm = String(formData.get("dataFim") ?? "").trim();
  const dataFim = diaTodo && /^\d{4}-\d{2}-\d{2}$/.test(dataFimForm) ? dataFimForm : data;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return { erro: "Escolha uma data." };
  if (!diaTodo && (!horaInicio || !horaFim)) {
    return { erro: "Informe o horário de início e fim, ou marque \"dia todo\"." };
  }

  const inicio = new Date(`${data}T${diaTodo ? "00:00" : horaInicio}:00`);
  const fim = new Date(`${dataFim}T${diaTodo ? "23:59" : horaFim}:59`);
  if (Number.isNaN(inicio.getTime()) || Number.isNaN(fim.getTime())) return { erro: "Horário inválido." };
  if (fim <= inicio) return { erro: "A data/horário de fim precisa ser depois do início." };

  const barbeiro = await prisma.barbeiro.findFirst({ where: { id: barbeiroId, barbeariaId: session.barbeariaId } });
  if (!barbeiro) return { erro: "Barbeiro inválido." };

  await prisma.bloqueioAgenda.create({
    data: { barbeariaId: session.barbeariaId, barbeiroId, inicio, fim, motivo },
  });

  revalidatePath("/meus-horarios-bloqueados");
  revalidatePath("/admin/agenda-configuracoes");
  return { sucesso: true };
}

// Atalho pra bloquear direto clicando num espaço vazio da grade da Agenda (admin ou barbeiro) —
// mesmo resultado de criarBloqueioAgenda, só que recebe minutos-desde-meia-noite (como a grade
// já calcula pra posicionar os blocos) em vez de campos de formulário de data/hora.
export async function criarBloqueioRapido(input: {
  barbeiroId: string;
  dataISO: string;
  inicioMin: number;
  duracaoMin: number;
  motivo: string | null;
}): Promise<BloqueioState> {
  const session = await requireSession(["ADMIN", "BARBEIRO"]);
  if (session.role === "BARBEIRO" && input.barbeiroId !== session.barbeiroId) {
    return { erro: "Você só pode bloquear a sua própria agenda." };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.dataISO)) return { erro: "Data inválida." };
  if (!Number.isFinite(input.inicioMin) || !Number.isFinite(input.duracaoMin) || input.duracaoMin <= 0) {
    return { erro: "Horário inválido." };
  }

  const barbeiro = await prisma.barbeiro.findFirst({ where: { id: input.barbeiroId, barbeariaId: session.barbeariaId } });
  if (!barbeiro) return { erro: "Barbeiro inválido." };

  const [ano, mes, dia] = input.dataISO.split("-").map(Number);
  const inicio = new Date(meiaNoiteBrasilia(ano, mes, dia).getTime() + input.inicioMin * 60000);
  const fim = new Date(inicio.getTime() + input.duracaoMin * 60000);

  await prisma.bloqueioAgenda.create({
    data: { barbeariaId: session.barbeariaId, barbeiroId: input.barbeiroId, inicio, fim, motivo: input.motivo },
  });

  revalidatePath("/admin/agenda");
  revalidatePath("/minha-agenda");
  revalidatePath("/meus-horarios-bloqueados");
  revalidatePath("/admin/agenda-configuracoes");
  return { sucesso: true };
}

export async function excluirBloqueioAgenda(id: string) {
  const session = await requireSession(["ADMIN", "BARBEIRO"]);

  await prisma.bloqueioAgenda.deleteMany({
    where: {
      id,
      barbeariaId: session.barbeariaId,
      ...(session.role === "BARBEIRO" && session.barbeiroId ? { barbeiroId: session.barbeiroId } : {}),
    },
  });

  revalidatePath("/meus-horarios-bloqueados");
  revalidatePath("/admin/agenda-configuracoes");
  revalidatePath("/admin/agenda");
}
