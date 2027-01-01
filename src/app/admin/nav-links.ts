export type NavLink = { href: string; label: string; icone: string; separado?: boolean };
export type NavGrupo = { titulo: string | null; icone: string; links: NavLink[] };

// "Fila" é a tela de chamar próximo cliente, de ordem de chegada — no modo Agendamento não tem
// fila de espera pra gerenciar, então esse item nem aparece (igual já acontece no menu do
// barbeiro). No modo Ordem de chegada continua exatamente como sempre foi.
export function gruposNav(modoOperacao: "ORDEM_CHEGADA" | "AGENDAMENTO" = "ORDEM_CHEGADA"): NavGrupo[] {
  const agendamento = modoOperacao === "AGENDAMENTO";

  return [
  {
    titulo: "Operação",
    icone: "dashboard",
    links: [
      { href: "/admin", label: "Visão geral", icone: "dashboard" },
      { href: "/admin/indicadores", label: "Indicadores", icone: "indicadores" },
      ...(agendamento ? [] : [{ href: "/fila", label: "Fila", icone: "atendimentos" }]),
      { href: "/admin/agenda", label: "Agenda da barbearia", icone: "agenda" },
      { href: "/admin/agenda-configuracoes", label: "Configurações do agendamento", icone: "configuracoes" },
      { href: "/admin/clientes", label: "Clientes", icone: "clientes" },
      { href: "/admin/barbeiros", label: "Barbeiros", icone: "barbeiros" },
      { href: "/admin/servicos", label: "Serviços", icone: "servicos" },
      { href: "/admin/produtos", label: "Produtos", icone: "produtos" },
    ],
  },
  {
    titulo: "Vendas e relacionamento",
    icone: "vendas",
    links: [
      { href: "/admin/assinaturas", label: "Assinaturas", icone: "assinaturas" },
      { href: "/admin/integracoes/asaas", label: "Integração Asaas", icone: "configuracoes" },
      { href: "/admin/planos", label: "Planos", icone: "planos" },
      { href: "/admin/simulador-assinatura", label: "Simulador de Assinatura", icone: "simuladorAssinatura" },
      { href: "/admin/raio-x-assinatura", label: "Raio-X da Assinatura", icone: "assinaturas" },
      { href: "/indicacoes", label: "Indicações", icone: "indicacoes" },
      { href: "/admin/campanhas", label: "Campanhas", icone: "campanhas" },
      { href: "/admin/roleta", label: "Roleta de Prêmios", icone: "roleta" },
      { href: "/admin/taxa-retorno", label: "Taxa de Retorno", icone: "taxaRetorno" },
      { href: "/admin/pedir-avaliacao", label: "Pedir Avaliação", icone: "pedirAvaliacao" },
    ],
  },
  {
    titulo: "Marketing",
    icone: "marketing",
    links: [{ href: "/admin/marketing", label: "Página do Clube", icone: "marketing" }],
  },
  {
    titulo: "Equipe",
    icone: "barbeiros",
    links: [
      { href: "/admin/barbeiros", label: "Barbeiros", icone: "barbeiros" },
      { href: "/ranking", label: "Ranking", icone: "ranking" },
      { href: "/admin/metas", label: "Metas", icone: "metas" },
      { href: "/admin/comissoes", label: "Comissões", icone: "comissoes" },
      { href: "/admin/rateio-assinatura", label: "Distribuição das assinaturas", icone: "rateio" },
      { href: "/admin/treinamento", label: "Treinamentos", icone: "treinamento" },
      { href: "/admin/feedback", label: "Feedback", icone: "feedback" },
    ],
  },
  {
    titulo: "Financeiro",
    icone: "caixa",
    links: [
      { href: "/admin/caixa", label: "Caixa", icone: "caixa" },
      { href: "/admin/contas", label: "Contas a pagar/receber", icone: "contas" },
      { href: "/admin/comandas", label: "Comandas", icone: "comandas" },
      { href: "/admin/comissoes", label: "Comissões", icone: "comissoes" },
      { href: "/admin/metas", label: "Metas", icone: "metas" },
      { href: "/admin/precificacao", label: "Precificação", icone: "precificacao" },
    ],
  },
  {
    titulo: "Relatórios",
    icone: "financeiro",
    links: [
      { href: "/admin/financeiro", label: "Financeiro", icone: "financeiro" },
      { href: "/admin/fluxo-caixa", label: "Fluxo de caixa", icone: "fluxoCaixa" },
      { href: "/admin/dre", label: "DRE", icone: "dre" },
      { href: "/admin/eficiencia", label: "Eficiência", icone: "eficiencia" },
      { href: "/admin/comparativo", label: "Comparativo", icone: "comparativo" },
    ],
  },
  {
    titulo: "Inteligência",
    icone: "gerenteVirtual",
    links: [{ href: "/admin/gerente-virtual", label: "Gerente Virtual", icone: "gerenteVirtual" }],
  },
  {
    titulo: "Configurações",
    icone: "configuracoes",
    links: [
      { href: "/admin/totem", label: "Totem", icone: "totem" },
      { href: "/admin/configuracoes/app-cliente", label: "App do cliente", icone: "configuracoes" },
      { href: "/configuracoes", label: "Tema do sistema", icone: "configuracoes" },
    ],
  },
  ];
}

export function gruposNavFlat(modoOperacao: "ORDEM_CHEGADA" | "AGENDAMENTO" = "ORDEM_CHEGADA"): NavLink[] {
  return gruposNav(modoOperacao).flatMap((g) => g.links);
}
