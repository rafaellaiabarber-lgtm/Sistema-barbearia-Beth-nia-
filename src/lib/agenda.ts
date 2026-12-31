import type { JornadaDia } from "./jornada";

function minutosDoHorario(hora: string): number {
  const [h, m] = hora.split(":").map(Number);
  return h * 60 + (m || 0);
}

// `data` precisa ser a meia-noite em Brasília desse dia, como instante exato (ver lib/fuso.ts) —
// soma direto em cima dela, sem usar setHours (que reinterpretaria no fuso do processo, não
// necessariamente Brasília).
function horarioNoDia(data: Date, hora: string): Date {
  return new Date(data.getTime() + minutosDoHorario(hora) * 60_000);
}

/**
 * Lista os horários de início disponíveis num dia, pra um barbeiro com uma jornada e um serviço
 * de uma certa duração, descontando almoço e horários já ocupados por outros agendamentos.
 */
export function slotsDisponiveisNoDia({
  jornadaDoDia,
  duracaoMinutos,
  ocupados,
  data,
  agora,
}: {
  jornadaDoDia: JornadaDia | undefined;
  duracaoMinutos: number;
  ocupados: { inicio: Date; fim: Date }[];
  data: Date;
  agora: Date;
}): Date[] {
  if (!jornadaDoDia || duracaoMinutos <= 0) return [];

  const inicioJornada = horarioNoDia(data, jornadaDoDia.horaInicio);
  const fimJornada = horarioNoDia(data, jornadaDoDia.horaFim);
  const almocoInicio = jornadaDoDia.almocoInicio ? horarioNoDia(data, jornadaDoDia.almocoInicio) : null;
  const almocoFim = jornadaDoDia.almocoFim ? horarioNoDia(data, jornadaDoDia.almocoFim) : null;

  const slots: Date[] = [];
  const cursor = new Date(inicioJornada);
  const duracaoMs = duracaoMinutos * 60000;

  while (cursor.getTime() + duracaoMs <= fimJornada.getTime()) {
    const fimSlot = new Date(cursor.getTime() + duracaoMs);

    const jaPassou = cursor < agora;
    const bateComAlmoco = !!almocoInicio && !!almocoFim && cursor < almocoFim && fimSlot > almocoInicio;
    const bateComOcupado = ocupados.some((o) => cursor < o.fim && fimSlot > o.inicio);

    if (!jaPassou && !bateComAlmoco && !bateComOcupado) {
      slots.push(new Date(cursor));
    }
    cursor.setMinutes(cursor.getMinutes() + duracaoMinutos);
  }

  return slots;
}

/**
 * Nome a mostrar pra um agendamento que pode ter vários serviços escolhidos (servicosAgendadosIds).
 * Cai pro nome do serviço único antigo (servicoAgendadoNome) quando a lista está vazia — atendimentos
 * criados antes desse campo existir.
 */
export function nomeServicosAgendados(
  servicosAgendadosIds: string[],
  nomesPorServicoId: Map<string, string>,
  servicoAgendadoNome: string | undefined
): string {
  if (servicosAgendadosIds.length === 0) return servicoAgendadoNome ?? "Serviço";
  const nomes = servicosAgendadosIds.map((id) => nomesPorServicoId.get(id)).filter((n): n is string => !!n);
  return nomes.length > 0 ? nomes.join(" + ") : (servicoAgendadoNome ?? "Serviço");
}

/**
 * Valor estimado de um agendamento ainda não concluído (soma o preço de tabela dos serviços
 * escolhidos) — só pra mostrar na Agenda antes do atendimento acontecer de verdade. O valor que
 * conta pra faturamento/comissão continua vindo de AtendimentoServico, criado só na conclusão.
 */
export function precoServicosAgendados(
  servicosAgendadosIds: string[],
  precoPorServicoId: Map<string, number>,
  servicoAgendadoPrecoCentavos: number | undefined
): number {
  if (servicosAgendadosIds.length === 0) return servicoAgendadoPrecoCentavos ?? 0;
  const precos = servicosAgendadosIds.map((id) => precoPorServicoId.get(id)).filter((p): p is number => p !== undefined);
  return precos.length > 0 ? precos.reduce((s, p) => s + p, 0) : (servicoAgendadoPrecoCentavos ?? 0);
}
