import { formatarReais } from "@/lib/format";

export const LABEL_TIPO_META: Record<string, string> = {
  FATURAMENTO: "Comissão",
  ATENDIMENTOS: "Nº de atendimentos",
  TICKET_MEDIO: "Ticket médio",
  CLIENTES_NOVOS: "Clientes novos",
  VENDAS_PRODUTO: "Vendas de produto",
};

export const TIPOS_META_EM_CENTAVOS = new Set(["FATURAMENTO", "TICKET_MEDIO", "VENDAS_PRODUTO"]);

export function formatarValorMeta(tipo: string, valor: number) {
  if (TIPOS_META_EM_CENTAVOS.has(tipo)) return formatarReais(valor);
  return String(valor);
}

// Versão sem o prefixo "R$", pra pré-preencher inputs editáveis (que passam pelo
// mesmo parser usado no cadastro, `reaisParaCentavos`, que não entende "R$").
export function valorEditavelMeta(tipo: string, valor: number) {
  if (TIPOS_META_EM_CENTAVOS.has(tipo)) return (valor / 100).toFixed(2).replace(".", ",");
  return String(valor);
}

export type ProgressoBarbeiro = {
  faturamentoCentavos: number;
  comissaoCentavos: number;
  qtdAtendimentos: number;
  clientesNovos: number;
  vendasProdutoCentavos: number;
};

export function valorAtualPorTipo(tipo: string, progresso: ProgressoBarbeiro): number {
  switch (tipo) {
    case "FATURAMENTO":
      return progresso.comissaoCentavos;
    case "ATENDIMENTOS":
      return progresso.qtdAtendimentos;
    case "TICKET_MEDIO":
      return progresso.qtdAtendimentos > 0
        ? Math.round(progresso.faturamentoCentavos / progresso.qtdAtendimentos)
        : 0;
    case "CLIENTES_NOVOS":
      return progresso.clientesNovos;
    case "VENDAS_PRODUTO":
      return progresso.vendasProdutoCentavos;
    default:
      return 0;
  }
}

export type MetaFaturamentoProRata = {
  metaMensalCentavos: number;
  metaSemanalCentavos: number;
  metaDiariaCentavos: number;
};

/**
 * Divide a meta mensal de faturamento em diária e semanal, proporcional aos dias de trabalho
 * (não dias corridos) — um barbeiro que só trabalha sexta e sábado não pode ter a meta mensal
 * dividida por ~30, senão a meta diária sai artificialmente baixa.
 */
export function calcularMetaProRata(
  metaMensalCentavos: number,
  diasTrabalhoNoMes: number,
  diasTrabalhoPorSemana: number
): MetaFaturamentoProRata {
  const metaDiariaCentavos = diasTrabalhoNoMes > 0 ? Math.round(metaMensalCentavos / diasTrabalhoNoMes) : 0;
  return {
    metaMensalCentavos,
    metaSemanalCentavos: metaDiariaCentavos * diasTrabalhoPorSemana,
    metaDiariaCentavos,
  };
}

export type NivelComProgresso = {
  ordem: number;
  nome: string;
  valorAlvo: number;
  bonificacaoCentavos: number;
  atingido: boolean;
};

export function calcularNiveisAtingidos<T extends { ordem: number; valorAlvo: number }>(
  niveis: T[],
  valorAtual: number
): (T & { atingido: boolean })[] {
  return [...niveis]
    .sort((a, b) => a.ordem - b.ordem)
    .map((n) => ({ ...n, atingido: valorAtual >= n.valorAlvo }));
}

export function nivelAtual<T extends { atingido: boolean }>(niveis: T[]): T | null {
  const atingidos = niveis.filter((n) => n.atingido);
  return atingidos.length > 0 ? atingidos[atingidos.length - 1] : null;
}

export function proximoNivel<T extends { atingido: boolean }>(niveis: T[]): T | null {
  return niveis.find((n) => !n.atingido) ?? null;
}
