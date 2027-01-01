export type BarbeiroNavLink = { href: string; label: string; icone: string };

// Ordem de chegada (padrão): "Início" abre a fila de espera (chamar próximo cliente) — perfil
// intacto pra quem trabalha assim, nada muda.
// Agendamento: é outro perfil inteiro, sem fila de espera — "Início" vira um painel do dia
// (resumo de agendamentos, faturamento, comissão e meta), a Agenda ganha item próprio, e a Fila
// nem aparece no menu (as metas por nível/bonificação que viviam lá passam a aparecer dentro de
// Minhas Metas, pra não perder essa parte).
export function barbeiroNavLinks(modoOperacao: "ORDEM_CHEGADA" | "AGENDAMENTO"): BarbeiroNavLink[] {
  const agendamento = modoOperacao === "AGENDAMENTO";

  return [
    agendamento
      ? { href: "/inicio", label: "Início", icone: "inicio" }
      : { href: "/fila", label: "Início", icone: "inicio" },
    { href: "/minha-agenda", label: "Minha Agenda", icone: "agenda" },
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
