export type Periodo = "hoje" | "dia" | "semana" | "mes" | "personalizado";

export type IntervaloPersonalizado = { dataInicio?: string; dataFim?: string };

const PERIODOS_VALIDOS: Periodo[] = ["hoje", "dia", "semana", "mes", "personalizado"];

/** Valida um valor de período vindo da URL, caindo no padrão se for inválido ou ausente. */
export function validarPeriodo(valor: string | undefined, padrao: Periodo): Periodo {
  return (PERIODOS_VALIDOS as string[]).includes(valor ?? "") ? (valor as Periodo) : padrao;
}

export function calcularIntervalo(
  periodo: Periodo,
  agora: Date = new Date(),
  personalizado?: IntervaloPersonalizado
) {
  if (periodo === "dia" && personalizado?.dataInicio) {
    const inicio = new Date(`${personalizado.dataInicio}T00:00:00`);
    const fim = new Date(`${personalizado.dataInicio}T23:59:59.999`);
    return { inicio, fim };
  }

  if (periodo === "personalizado" && personalizado?.dataInicio) {
    const inicio = new Date(`${personalizado.dataInicio}T00:00:00`);
    const fim = personalizado.dataFim ? new Date(`${personalizado.dataFim}T23:59:59.999`) : agora;
    return { inicio, fim };
  }

  const inicio = new Date(agora);
  inicio.setHours(0, 0, 0, 0);

  if (periodo === "semana") {
    const diaSemana = inicio.getDay();
    inicio.setDate(inicio.getDate() - diaSemana);
  } else if (periodo === "mes") {
    inicio.setDate(1);
  }

  return { inicio, fim: agora };
}

/** Em qual semana do mês (0 a 4) uma data cai — usado pra agrupar evolução mensal em barras semanais. */
export function semanaDoMes(data: Date): number {
  return Math.min(Math.floor((data.getDate() - 1) / 7), 4);
}

/**
 * Conta dias úteis (segunda a sábado, só domingo fica de fora) num intervalo de calendário,
 * inclusive. Usado pra dividir a meta mensal em diária/semanal supondo que o barbeiro vai dar
 * todos os dias úteis — não lê a jornada cadastrada de cada um, pra não depender desse cadastro
 * estar completo/correto.
 */
export function contarDiasUteis(inicio: Date, fim: Date): number {
  let total = 0;
  const cursor = new Date(inicio);
  cursor.setHours(0, 0, 0, 0);
  const limite = new Date(fim);
  limite.setHours(0, 0, 0, 0);
  while (cursor <= limite) {
    if (cursor.getDay() !== 0) total++; // 0 = domingo
    cursor.setDate(cursor.getDate() + 1);
  }
  return total;
}

export function estaPausadoHoje(pausadoEm: Date | null, agora: Date = new Date()): boolean {
  if (!pausadoEm) return false;
  return pausadoEm.getTime() >= calcularIntervalo("hoje", agora).inicio.getTime();
}

// Mês anterior com o mesmo "dia do mês", sem estourar pro mês seguinte quando o mês anterior
// tem menos dias (ex: 31/dez - 1 mês não pode virar 01/jan; cai pra 30/nov, o último dia válido).
function subtrairUmMes(d: Date): Date {
  const ano = d.getFullYear();
  const mes = d.getMonth();
  const anoAlvo = mes === 0 ? ano - 1 : ano;
  const mesAlvo = mes === 0 ? 11 : mes - 1;
  const ultimoDiaMesAlvo = new Date(anoAlvo, mesAlvo + 1, 0).getDate();
  const novo = new Date(d);
  novo.setFullYear(anoAlvo, mesAlvo, Math.min(d.getDate(), ultimoDiaMesAlvo));
  return novo;
}

export function intervaloAnterior(periodo: "hoje" | "semana" | "mes", inicio: Date, fim: Date) {
  function deslocar(d: Date) {
    if (periodo === "mes") return subtrairUmMes(d);
    const novo = new Date(d);
    if (periodo === "hoje") novo.setDate(novo.getDate() - 1);
    else novo.setDate(novo.getDate() - 7);
    return novo;
  }
  return { inicio: deslocar(inicio), fim: deslocar(fim) };
}

function pad(n: number) {
  return String(n).padStart(2, "0");
}

export function chavePeriodo(periodo: "hoje" | "semana" | "mes", agora: Date = new Date()): string {
  const { inicio } = calcularIntervalo(periodo, agora);
  return `${inicio.getFullYear()}-${pad(inicio.getMonth() + 1)}-${pad(inicio.getDate())}`;
}
