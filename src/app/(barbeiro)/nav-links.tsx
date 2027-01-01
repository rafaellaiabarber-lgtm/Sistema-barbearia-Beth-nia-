export type BarbeiroNavLink = { href: string; label: string; icone: string };

// Ordem de chegada (padrão): "Início" abre a fila de espera (chamar próximo cliente).
// Agendamento: não tem cliente esperando numa fila, então "Início" vira um painel do dia
// (resumo de agendamentos, faturamento, comissão e meta) e a Agenda ganha item próprio —
// a Fila continua no menu (níveis de meta, bônus etc. também vivem lá), só não é mais a entrada.
export function barbeiroNavLinks(modoOperacao: "ORDEM_CHEGADA" | "AGENDAMENTO"): BarbeiroNavLink[] {
  const agendamento = modoOperacao === "AGENDAMENTO";

  return [
    agendamento
      ? { href: "/inicio", label: "Início", icone: "inicio" }
      : { href: "/fila", label: "Início", icone: "inicio" },
    { href: "/minha-agenda", label: "Minha Agenda", icone: "agenda" },
    ...(agendamento ? [{ href: "/fila", label: "Fila", icone: "inicio" }] : []),
    { href: "/minhas-metas", label: "Minhas Metas", icone: "metas" },
    { href: "/minhas-vendas", label: "Minhas Vendas", icone: "vendas" },
    { href: "/meu-desempenho", label: "Meu Desempenho", icone: "desempenho" },
    { href: "/meus-horarios-bloqueados", label: "Bloquear agenda", icone: "agenda" },
    { href: "/indicacoes", label: "Indicações", icone: "indicacoes" },
    { href: "/ranking", label: "Ranking", icone: "ranking" },
    { href: "/planos", label: "Planos", icone: "planos" },
    { href: "/despesas", label: "Minhas despesas", icone: "despesas" },
    { href: "/treinamento", label: "Treinamento", icone: "treinamento" },
    { href: "/configuracoes", label: "Configurações", icone: "configuracoes" },
  ];
}
