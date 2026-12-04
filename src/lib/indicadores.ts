export const LIMIAR_ABAIXO_MEDIA = 0.7; // abaixo de 70% da média da equipe já vira alerta

export function media(valores: number[]): number {
  if (valores.length === 0) return 0;
  return valores.reduce((s, v) => s + v, 0) / valores.length;
}

export function classeComparativo(valor: number, mediaEquipe: number): string {
  if (mediaEquipe <= 0) return "text-neutral-500 dark:text-neutral-400";
  if (valor >= mediaEquipe) return "text-green-600 dark:text-green-400";
  if (valor >= mediaEquipe * LIMIAR_ABAIXO_MEDIA) return "text-amber-600 dark:text-amber-400";
  return "text-red-600 dark:text-red-400";
}
