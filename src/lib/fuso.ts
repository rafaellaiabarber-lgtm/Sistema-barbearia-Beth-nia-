// Cálculos de dia/hora em horário de Brasília (UTC-3, sem horário de verão desde 2019) feitos na
// marra, sem depender do fuso horário do processo (new Date().setHours/getDay variam conforme o
// TZ do ambiente onde o código roda — em produção isso já causou horários da agenda aparecerem
// 3h adiantados pro cliente). Essas funções sempre dão o resultado certo pra horário de Brasília,
// não importa em qual fuso o servidor está rodando.

const OFFSET_BRASILIA_MS = 3 * 60 * 60 * 1000;

// Meia-noite (00:00) de um dia em Brasília, como instante exato (pra usar como limite de consultas
// e como base pra somar minutos do dia, ex. horarioNoDia em lib/agenda.ts).
export function meiaNoiteBrasilia(ano: number, mes1Based: number, dia: number): Date {
  return new Date(Date.UTC(ano, mes1Based - 1, dia, 0, 0, 0, 0) + OFFSET_BRASILIA_MS);
}

// Meia-noite (00:00) em Brasília do dia em que esse instante cai.
export function inicioDoDiaBrasilia(instante: Date): Date {
  const local = new Date(instante.getTime() - OFFSET_BRASILIA_MS);
  return meiaNoiteBrasilia(local.getUTCFullYear(), local.getUTCMonth() + 1, local.getUTCDate());
}

// Último milissegundo (23:59:59.999) em Brasília do dia em que esse instante cai.
export function fimDoDiaBrasilia(instante: Date): Date {
  return new Date(inicioDoDiaBrasilia(instante).getTime() + 24 * 60 * 60 * 1000 - 1);
}

// Dia da semana (0=domingo) que esse instante representa em Brasília.
export function diaDaSemanaBrasilia(instante: Date): number {
  return new Date(instante.getTime() - OFFSET_BRASILIA_MS).getUTCDay();
}

// "YYYY-MM-DD" do dia que esse instante representa em Brasília — pra guardar/comparar na URL
// (?data=) sem depender do fuso do processo.
export function formatarDataISOBrasilia(instante: Date): string {
  const local = new Date(instante.getTime() - OFFSET_BRASILIA_MS);
  const ano = local.getUTCFullYear();
  const mes = String(local.getUTCMonth() + 1).padStart(2, "0");
  const dia = String(local.getUTCDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
}

// Minutos desde a meia-noite (em Brasília) do dia em que esse instante cai — pra checar "isso é
// 00:00" ou "isso é 23:59" sem depender do fuso de quem está rodando o código (servidor numa
// renderização, navegador do cliente na outra, cada um podendo achar que são horas diferentes
// pro mesmo instante).
export function minutosDoDiaBrasilia(instante: Date): number {
  const local = new Date(instante.getTime() - OFFSET_BRASILIA_MS);
  return local.getUTCHours() * 60 + local.getUTCMinutes();
}
