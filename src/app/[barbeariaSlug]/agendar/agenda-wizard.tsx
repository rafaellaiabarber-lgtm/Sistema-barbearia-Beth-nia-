"use client";

import { useActionState, useEffect, useState } from "react";
import { buscarSlotsTodosBarbeiros, criarAgendamento, type AgendarState, type SlotsBarbeiro } from "@/lib/actions/agenda";
import { enviarConfirmacaoAgendamentoPush } from "@/lib/actions/push";
import { formatarReais, aplicarMascaraTelefone } from "@/lib/format";
import { consultarClubeCliente, type InfoAssinaturaCliente } from "@/lib/actions/marketing";

function escaparTextoIcs(valor: string) {
  return valor.replace(/\\/g, "\\\\").replace(/,/g, "\\,").replace(/;/g, "\\;").replace(/\n/g, "\\n");
}

function baixarConviteCalendario({
  titulo,
  inicio,
  duracaoMinutos,
  local,
}: {
  titulo: string;
  inicio: Date;
  duracaoMinutos: number;
  local?: string | null;
}) {
  const fim = new Date(inicio.getTime() + duracaoMinutos * 60000);
  const paraIcsUtc = (d: Date) => d.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  const linhas = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "BEGIN:VEVENT",
    `DTSTART:${paraIcsUtc(inicio)}`,
    `DTEND:${paraIcsUtc(fim)}`,
    `SUMMARY:${escaparTextoIcs(titulo)}`,
    local ? `LOCATION:${escaparTextoIcs(local)}` : null,
    "END:VEVENT",
    "END:VCALENDAR",
  ].filter((l): l is string => l !== null);

  const blob = new Blob([linhas.join("\r\n")], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "agendamento.ics";
  link.click();
  URL.revokeObjectURL(url);
}

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  return Uint8Array.from([...rawData].map((c) => c.charCodeAt(0)));
}

type StatusNotificacao = "idle" | "pedindo" | "ativada" | "negada" | "erro";

type Barbeiro = { id: string; nome: string; fotoUrl: string | null };
type GrupoServico = "TRADICIONAL" | "ADICIONAL" | "CLUBE";
type Servico = {
  id: string;
  nome: string;
  duracaoMinutos: number;
  precoCentavos: number;
  ocultarValorCliente: boolean;
  grupo: GrupoServico;
};

const GRUPOS_SERVICO: { chave: GrupoServico; titulo: string }[] = [
  { chave: "TRADICIONAL", titulo: "Serviços tradicionais" },
  { chave: "ADICIONAL", titulo: "Serviços adicionais" },
  { chave: "CLUBE", titulo: "Serviços para assinantes" },
];

const estadoInicial: AgendarState = {};

function proximosDias(qtd: number) {
  const dias: { chave: string; label: string }[] = [];
  const hoje = new Date();
  for (let i = 0; i < qtd; i++) {
    const data = new Date(hoje);
    data.setDate(data.getDate() + i);
    const chave = `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, "0")}-${String(data.getDate()).padStart(2, "0")}`;
    const label =
      i === 0
        ? "Hoje"
        : i === 1
          ? "Amanhã"
          : data.toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" });
    dias.push({ chave, label });
  }
  return dias;
}

export type AgendaWizardProps = {
  barbeariaSlug: string;
  barbeariaNome: string;
  barbeariaEndereco?: string | null;
  logoUrl?: string | null;
  barbeiros: Barbeiro[];
  servicos: Servico[];
  vapidPublicKey: string | null;
  telefoneInicial?: string;
  nomeInicial?: string | null;
  assinaturaInfo?: InfoAssinaturaCliente | null;
};

export function AgendaWizard({
  barbeariaSlug,
  barbeariaNome,
  barbeariaEndereco,
  logoUrl,
  barbeiros,
  servicos,
  vapidPublicKey,
  telefoneInicial,
  nomeInicial,
  assinaturaInfo,
}: AgendaWizardProps) {
  // Pergunta o telefone já no começo (antes de escolher o barbeiro) sempre que ele ainda não veio
  // pronto por fora (ex. o ClubGate, quando o clube tá ativo, já pergunta antes de montar o wizard)
  // — é assim que dá pra saber se o cliente tem algum barbeiro bloqueado ANTES de mostrar a lista.
  const mostrarEtapaTelefone = !telefoneInicial;
  const [etapa, setEtapa] = useState<"telefone" | "servico" | "data" | "barbeiro" | "horario" | "dados">(
    mostrarEtapaTelefone ? "telefone" : "servico"
  );
  const [servicoIds, setServicoIds] = useState<string[]>([]);
  const [barbeiroId, setBarbeiroId] = useState<string | null>(null);
  const [semPreferencia, setSemPreferencia] = useState(false);
  const [diaSelecionado, setDiaSelecionado] = useState(proximosDias(1)[0].chave);
  const [slotsPorBarbeiro, setSlotsPorBarbeiro] = useState<SlotsBarbeiro[]>([]);
  const [carregandoSlots, setCarregandoSlots] = useState(false);
  const [slotSelecionado, setSlotSelecionado] = useState<string | null>(null);
  const [nomeForm, setNomeForm] = useState(nomeInicial ?? "");
  const [telefoneForm, setTelefoneForm] = useState(telefoneInicial ?? "");
  const [infoCliente, setInfoCliente] = useState<InfoAssinaturaCliente | null>(assinaturaInfo ?? null);
  const [telefoneGateValor, setTelefoneGateValor] = useState("");
  const [telefoneGateErro, setTelefoneGateErro] = useState<string | null>(null);
  const [telefoneGateVerificando, setTelefoneGateVerificando] = useState(false);
  const barbeiroIdsBloqueados = infoCliente?.barbeiroIdsBloqueados ?? [];

  async function continuarComTelefoneWizard(e: React.FormEvent) {
    e.preventDefault();
    if (!telefoneGateValor.trim()) {
      setTelefoneGateErro("Informe seu telefone.");
      return;
    }
    setTelefoneGateErro(null);
    setTelefoneGateVerificando(true);
    try {
      const info = await consultarClubeCliente(barbeariaSlug, telefoneGateValor);
      setInfoCliente(info);
      setTelefoneForm(telefoneGateValor);
      if (info.nome) setNomeForm(info.nome);
      setEtapa("servico");
    } finally {
      setTelefoneGateVerificando(false);
    }
  }

  const acaoAgendar = criarAgendamento;
  const [estado, formAction, pendente] = useActionState(acaoAgendar, estadoInicial);
  const [statusNotificacao, setStatusNotificacao] = useState<StatusNotificacao>("idle");

  async function ativarNotificacao() {
    if (!vapidPublicKey || !estado.atendimentoId || !("serviceWorker" in navigator) || !("PushManager" in window)) {
      setStatusNotificacao("erro");
      return;
    }
    setStatusNotificacao("pedindo");
    try {
      const permissao = await Notification.requestPermission();
      if (permissao !== "granted") {
        setStatusNotificacao("negada");
        return;
      }
      const registro = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const subscription = await registro.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
      });
      const json = subscription.toJSON();
      if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) throw new Error("Inscrição incompleta");
      const resultado = await enviarConfirmacaoAgendamentoPush(estado.atendimentoId, {
        endpoint: json.endpoint,
        keys: { p256dh: json.keys.p256dh, auth: json.keys.auth },
      });
      setStatusNotificacao(resultado.sucesso ? "ativada" : "erro");
    } catch {
      setStatusNotificacao("erro");
    }
  }

  const servicosSelecionados = servicos.filter((s) => servicoIds.includes(s.id));
  // Serviço com "ocultar valor pro cliente" entra como R$ 0,00 na conta mostrada aqui — pra
  // equipe o preço real continua intacto no cadastro do serviço e na conclusão do atendimento.
  const precoTotalCentavos = servicosSelecionados.reduce((s, srv) => s + (srv.ocultarValorCliente ? 0 : srv.precoCentavos), 0);
  const duracaoTotalMinutos = servicosSelecionados.reduce((s, srv) => s + srv.duracaoMinutos, 0);
  const nomesServicosSelecionados = servicosSelecionados.map((s) => s.nome).join(" + ");
  const barbeiro = barbeiros.find((b) => b.id === barbeiroId) ?? null;
  const dias = proximosDias(14);

  type Etapa = "telefone" | "servico" | "data" | "barbeiro" | "horario" | "dados";
  const todasEtapas: Etapa[] = mostrarEtapaTelefone
    ? ["telefone", "servico", "data", "barbeiro", "horario", "dados"]
    : ["servico", "data", "barbeiro", "horario", "dados"];

  function alternarServico(id: string) {
    setServicoIds((atual) => (atual.includes(id) ? atual.filter((s) => s !== id) : [...atual, id]));
  }

  const chaveServicosSelecionados = servicoIds.join(",");

  // Busca, de uma vez, o horário livre de TODOS os barbeiros naquele dia — usado tanto pra filtrar
  // quem aparece na etapa "Com quem?" quanto pra montar a lista de horários (do barbeiro escolhido,
  // ou juntando todo mundo quando o cliente marca "Sem preferência").
  useEffect(() => {
    if (etapa !== "data" || servicoIds.length === 0) return;
    let cancelado = false;
    // Indicador de carregamento precisa ligar antes da busca assíncrona.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCarregandoSlots(true);
    buscarSlotsTodosBarbeiros(barbeariaSlug, servicoIds, diaSelecionado).then((res) => {
      if (cancelado) return;
      setSlotsPorBarbeiro(res.porBarbeiro ?? []);
      setCarregandoSlots(false);
    });
    return () => {
      cancelado = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [etapa, diaSelecionado, barbeariaSlug, chaveServicosSelecionados]);

  // Nunca mostra pro cliente um barbeiro com quem ele está impedido de agendar sozinho — some da
  // lista (e dos horários "sem preferência") como se nem existisse, sem precisar explicar o motivo.
  const slotsPorBarbeiroPermitidos = slotsPorBarbeiro.filter((x) => !barbeiroIdsBloqueados.includes(x.barbeiroId));
  const barbeirosDisponiveis = barbeiros.filter(
    (b) => !barbeiroIdsBloqueados.includes(b.id) && slotsPorBarbeiroPermitidos.some((x) => x.barbeiroId === b.id)
  );

  // Lista de horários da etapa "Quando?": do barbeiro escolhido, ou de todo mundo (ordenados,
  // cada um marcando de qual barbeiro é, limitado aos primeiros) quando o cliente não tem
  // preferência — junta tudo daria uma lista enorme, então mostra só as primeiras opções.
  const LIMITE_SLOTS_SEM_PREFERENCIA = 12;
  const slotsParaExibir: { horario: string; barbeiroId: string }[] = semPreferencia
    ? slotsPorBarbeiroPermitidos
        .flatMap((x) => x.slots.map((horario) => ({ horario, barbeiroId: x.barbeiroId })))
        .sort((a, b) => a.horario.localeCompare(b.horario))
        .slice(0, LIMITE_SLOTS_SEM_PREFERENCIA)
    : (slotsPorBarbeiroPermitidos.find((x) => x.barbeiroId === barbeiroId)?.slots ?? []).map((horario) => ({
        horario,
        barbeiroId: barbeiroId ?? "",
      }));

  if (estado.sucesso) {
    const dataHoraAgendada = slotSelecionado ? new Date(slotSelecionado) : null;
    return (
      <div className="w-full max-w-sm text-center">
        <div className="bg-[var(--cor-app)] rounded-2xl p-6">
          <p className="text-[var(--cor-app-texto)] font-bold text-xl mb-3">Agendamento realizado com sucesso! 🎉</p>
          <div className="bg-[var(--cor-app-texto)]/10 rounded-xl p-3 text-left space-y-1 mb-3">
            <p className="text-[var(--cor-app-texto)] text-sm">
              <span className="font-semibold">Profissional:</span> {barbeiro?.nome}
            </p>
            <p className="text-[var(--cor-app-texto)] text-sm">
              <span className="font-semibold">Serviço:</span> {nomesServicosSelecionados}
            </p>
            {dataHoraAgendada && (
              <p className="text-[var(--cor-app-texto)] font-bold text-base">
                {dataHoraAgendada.toLocaleString("pt-BR", {
                  weekday: "long",
                  day: "2-digit",
                  month: "2-digit",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </p>
            )}
            {barbeariaEndereco && <p className="text-[var(--cor-app-texto)]/70 text-xs">📍 {barbeariaEndereco}</p>}
          </div>
          <p className="text-[var(--cor-app-texto)]/70 text-xs">Chegue uns minutinhos antes do horário. Até lá!</p>
        </div>

        {dataHoraAgendada && (
          <button
            type="button"
            onClick={() =>
              baixarConviteCalendario({
                titulo: `${nomesServicosSelecionados} — ${barbeariaNome}`,
                inicio: dataHoraAgendada,
                duracaoMinutos: duracaoTotalMinutos || 30,
                local: barbeariaEndereco,
              })
            }
            className="w-full mt-4 rounded-xl bg-neutral-900 border border-neutral-700 hover:border-[var(--cor-app)] text-white font-semibold px-4 py-3"
          >
            📅 Adicionar ao calendário
          </button>
        )}

        {vapidPublicKey && estado.atendimentoId && (
          <div className="mt-4">
            {statusNotificacao === "idle" && (
              <button
                type="button"
                onClick={ativarNotificacao}
                className="w-full rounded-xl bg-neutral-900 border border-neutral-700 hover:border-[var(--cor-app)] text-white font-semibold px-4 py-3"
              >
                🔔 Avisar desse agendamento no navegador
              </button>
            )}
            {statusNotificacao === "pedindo" && <p className="text-neutral-400 text-sm">Pedindo permissão...</p>}
            {statusNotificacao === "ativada" && <p className="text-[var(--cor-app)] text-sm font-medium">Notificação enviada! 🔔</p>}
            {statusNotificacao === "negada" && (
              <p className="text-neutral-400 text-xs">
                Notificação bloqueada pelo navegador — pode ativar depois nas configurações do site, se quiser.
              </p>
            )}
            {statusNotificacao === "erro" && (
              <p className="text-neutral-400 text-xs">Não deu pra ativar a notificação nesse navegador.</p>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="w-full max-w-sm flex flex-col items-center text-center">
      {logoUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logoUrl} alt={barbeariaNome} className="h-16 object-contain mb-2" />
      )}
      <p className="text-neutral-400 text-sm mb-1">Agendar horário em</p>
      <h1 className="text-white text-2xl font-bold mb-6">{barbeariaNome}</h1>

      <div className="flex items-center gap-1.5 mb-6">
        {todasEtapas.map((e, i) => (
          <div
            key={e}
            className={`h-1.5 rounded-full ${i <= todasEtapas.indexOf(etapa) ? "bg-[var(--cor-app)]" : "bg-neutral-700"} w-8`}
          />
        ))}
      </div>

      {etapa === "telefone" && (
        <div className="w-full">
          <p className="text-white font-semibold mb-2">Qual é o seu telefone?</p>
          <form onSubmit={continuarComTelefoneWizard} className="space-y-3">
            <input
              value={telefoneGateValor}
              onChange={(e) => setTelefoneGateValor(aplicarMascaraTelefone(e.target.value))}
              inputMode="numeric"
              placeholder="Seu telefone (WhatsApp)"
              className="w-full rounded-xl bg-neutral-900 border border-neutral-700 text-white placeholder:text-neutral-500 px-4 py-3 text-center"
            />
            <button
              type="submit"
              disabled={telefoneGateVerificando}
              className="w-full rounded-xl bg-[var(--cor-app)] hover:brightness-110 disabled:opacity-60 text-[var(--cor-app-texto)] font-bold py-3"
            >
              {telefoneGateVerificando ? "Verificando..." : "Continuar"}
            </button>
            {telefoneGateErro && <p className="text-red-400 text-sm">{telefoneGateErro}</p>}
          </form>
        </div>
      )}

      {etapa === "servico" && (
        <div className="w-full space-y-2">
          <p className="text-white font-semibold mb-2">Qual serviço? (pode escolher mais de um)</p>
          {GRUPOS_SERVICO.map(({ chave, titulo }) => {
            const servicosDoGrupo = servicos.filter((s) => s.grupo === chave);
            if (servicosDoGrupo.length === 0) return null;
            const mostrarResumoAssinatura =
              chave === "CLUBE" && assinaturaInfo?.assinaturaAtiva && assinaturaInfo.planoNome;
            return (
              <div key={chave} className="w-full mb-3">
                <p className="text-neutral-500 text-xs font-semibold uppercase tracking-wide mb-1.5 text-left">
                  {titulo}
                </p>
                {mostrarResumoAssinatura && (
                  <p className="text-[var(--cor-app)] text-xs mb-1.5 text-left">
                    Você é assinante do plano {assinaturaInfo!.planoNome}
                    {assinaturaInfo!.cotaMensal !== null &&
                      ` — já usou ${assinaturaInfo!.usadoNoMes} de ${assinaturaInfo!.cotaMensal} serviço(s) inclusos esse mês`}
                    {!assinaturaInfo!.planoCobertoHoje && ` (seu plano cobre ${assinaturaInfo!.planoDiasTexto})`}.
                  </p>
                )}
                <div className="space-y-2">
                  {servicosDoGrupo.map((s) => {
                    const selecionado = servicoIds.includes(s.id);
                    const incluso =
                      !!assinaturaInfo?.assinaturaAtiva && assinaturaInfo.servicosInclusosIds.includes(s.id);
                    return (
                      <button
                        key={s.id}
                        onClick={() => alternarServico(s.id)}
                        className={`w-full flex items-center justify-between rounded-xl border px-4 py-3 text-left ${
                          selecionado
                            ? "bg-[var(--cor-app)]/10 border-[var(--cor-app)] text-white"
                            : "bg-neutral-900 border-neutral-700 hover:border-[var(--cor-app)] text-white"
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <span
                            className={`w-5 h-5 rounded-md border flex items-center justify-center text-xs shrink-0 ${
                              selecionado ? "bg-[var(--cor-app)] border-[var(--cor-app)] text-[var(--cor-app-texto)]" : "border-neutral-600"
                            }`}
                          >
                            {selecionado && "✓"}
                          </span>
                          {s.nome}
                        </span>
                        {incluso ? (
                          <span className="text-[var(--cor-app)] text-xs font-semibold bg-[var(--cor-app)]/10 px-2 py-1 rounded">
                            Incluso no seu plano
                          </span>
                        ) : (
                          <span className="text-neutral-400 text-sm">
                            {formatarReais(s.ocultarValorCliente ? 0 : s.precoCentavos)}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
          {servicos.length === 0 && <p className="text-neutral-400 text-sm">Nenhum serviço disponível no momento.</p>}
          {servicos.length > 0 && (
            <button
              type="button"
              onClick={() => setEtapa("data")}
              disabled={servicoIds.length === 0}
              className="w-full rounded-xl bg-[var(--cor-app)] hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed text-[var(--cor-app-texto)] font-bold py-3 mt-3"
            >
              {servicoIds.length === 0
                ? "Escolha pelo menos 1 serviço"
                : `Continuar (${formatarReais(precoTotalCentavos)})`}
            </button>
          )}
        </div>
      )}

      {etapa === "data" && (
        <div className="w-full">
          <p className="text-white font-semibold mb-2">Qual dia?</p>
          <div className="flex gap-2 overflow-x-auto pb-2 mb-3 -mx-1 px-1">
            {dias.map((d) => (
              <button
                key={d.chave}
                onClick={() => setDiaSelecionado(d.chave)}
                className={`shrink-0 rounded-lg px-3 py-2 text-xs font-medium whitespace-nowrap ${
                  diaSelecionado === d.chave ? "bg-[var(--cor-app)] text-[var(--cor-app-texto)]" : "bg-neutral-900 border border-neutral-700 text-white"
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setEtapa("barbeiro")}
            disabled={carregandoSlots}
            className="w-full rounded-xl bg-[var(--cor-app)] hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed text-[var(--cor-app-texto)] font-bold py-3 mt-3"
          >
            {carregandoSlots ? "Verificando disponibilidade..." : "Continuar"}
          </button>
          <button onClick={() => setEtapa("servico")} className="text-neutral-400 text-sm mt-2">
            ← Voltar
          </button>
        </div>
      )}

      {etapa === "barbeiro" && (
        <div className="w-full space-y-2">
          <p className="text-white font-semibold mb-2">Com quem?</p>
          <button
            onClick={() => {
              setSemPreferencia(true);
              setBarbeiroId(null);
              setSlotSelecionado(null);
              setEtapa("horario");
            }}
            className="w-full flex items-center gap-3 rounded-xl bg-neutral-900 border border-[var(--cor-app)] text-white px-4 py-3 text-left"
          >
            <span className="w-16 h-16 rounded-full bg-[var(--cor-app)]/10 flex items-center justify-center text-2xl shrink-0">
              ⚡
            </span>
            <span>
              <span className="block font-semibold">Não tenho preferência</span>
              <span className="block text-neutral-400 text-xs">Pego o primeiro horário livre entre os barbeiros</span>
            </span>
          </button>
          {barbeirosDisponiveis.map((b) => (
            <button
              key={b.id}
              onClick={() => {
                setSemPreferencia(false);
                setBarbeiroId(b.id);
                setSlotSelecionado(null);
                setEtapa("horario");
              }}
              className="w-full flex items-center gap-3 rounded-xl bg-neutral-900 border border-neutral-700 hover:border-[var(--cor-app)] text-white px-4 py-3 text-left"
            >
              {b.fotoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={b.fotoUrl} alt={b.nome} className="w-16 h-16 rounded-full object-cover shrink-0" />
              ) : (
                <span className="w-16 h-16 rounded-full bg-neutral-800 flex items-center justify-center text-2xl shrink-0">
                  💈
                </span>
              )}
              {b.nome}
            </button>
          ))}
          {barbeirosDisponiveis.length === 0 && (
            <p className="text-neutral-400 text-sm py-3">
              Nenhum barbeiro com horário livre nesse dia — tenta outro dia.
            </p>
          )}
          <button onClick={() => setEtapa("data")} className="text-neutral-400 text-sm mt-2">
            ← Voltar
          </button>
        </div>
      )}

      {etapa === "horario" && (
        <div className="w-full">
          <p className="text-white font-semibold mb-2">Quando?</p>
          {semPreferencia && slotsParaExibir.length > 0 && (
            <p className="text-neutral-400 text-xs mb-2">Primeiros horários livres entre os barbeiros:</p>
          )}
          {slotsParaExibir.length === 0 ? (
            <p className="text-neutral-400 text-sm py-6">Sem horários livres — volte e tenta outro dia ou barbeiro.</p>
          ) : (
            <div className={`grid gap-2 mb-3 ${semPreferencia ? "grid-cols-2" : "grid-cols-3"}`}>
              {slotsParaExibir.map(({ horario, barbeiroId: idDoSlot }) => {
                const hora = new Date(horario).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
                const nomeBarbeiroDoSlot = barbeiros.find((b) => b.id === idDoSlot)?.nome;
                return (
                  <button
                    key={`${idDoSlot}-${horario}`}
                    onClick={() => {
                      setBarbeiroId(idDoSlot);
                      setSlotSelecionado(horario);
                      setEtapa("dados");
                    }}
                    className="rounded-lg bg-neutral-900 border border-neutral-700 hover:border-[var(--cor-app)] text-white text-sm py-2 px-1"
                  >
                    {hora}
                    {semPreferencia && nomeBarbeiroDoSlot && (
                      <span className="block text-neutral-400 text-xs">{nomeBarbeiroDoSlot}</span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
          <button onClick={() => setEtapa("barbeiro")} className="text-neutral-400 text-sm">
            ← Voltar
          </button>
        </div>
      )}

      {etapa === "dados" && (
        <form action={formAction} className="w-full space-y-3">
          <input type="hidden" name="barbeariaSlug" value={barbeariaSlug} />
          <input type="hidden" name="barbeiroId" value={barbeiroId ?? ""} />
          {servicoIds.map((id) => (
            <input key={id} type="hidden" name="servicoIds" value={id} />
          ))}
          <input type="hidden" name="horario" value={slotSelecionado ?? ""} />

          <div className="bg-neutral-900 border border-neutral-700 rounded-xl p-4 text-left text-sm text-neutral-300 mb-1 space-y-1.5">
            {slotSelecionado && (
              <p className="text-[var(--cor-app)] font-bold text-base mb-1">
                {new Date(slotSelecionado).toLocaleString("pt-BR", {
                  weekday: "long",
                  day: "2-digit",
                  month: "2-digit",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </p>
            )}
            <p>
              <span className="text-neutral-500">Serviço:</span> {nomesServicosSelecionados}
            </p>
            <p>
              <span className="text-neutral-500">Valor total:</span> {formatarReais(precoTotalCentavos)}
            </p>
            <p>
              <span className="text-neutral-500">Profissional:</span> {barbeiro?.nome}
            </p>
            <p>
              <span className="text-neutral-500">Nome:</span> {nomeForm || "—"}
            </p>
            <p>
              <span className="text-neutral-500">Telefone:</span> {telefoneForm || "—"}
            </p>
          </div>

          <input
            name="nome"
            required
            value={nomeForm}
            onChange={(e) => setNomeForm(e.target.value)}
            placeholder="Seu nome"
            className="w-full rounded-xl bg-neutral-900 border border-neutral-700 text-white placeholder:text-neutral-500 px-4 py-3 text-center"
          />
          <input
            name="telefone"
            required
            value={telefoneForm}
            onChange={(e) => setTelefoneForm(aplicarMascaraTelefone(e.target.value))}
            inputMode="numeric"
            placeholder="Seu telefone (WhatsApp)"
            className="w-full rounded-xl bg-neutral-900 border border-neutral-700 text-white placeholder:text-neutral-500 px-4 py-3 text-center"
          />
          {estado.erro && <p className="text-red-400 text-sm">{estado.erro}</p>}
          <p className="text-neutral-400 text-xs">Confira seus dados antes de confirmar.</p>
          <button
            type="submit"
            disabled={pendente}
            className="w-full rounded-xl bg-[var(--cor-app)] hover:brightness-110 disabled:opacity-60 text-[var(--cor-app-texto)] font-bold text-lg py-4"
          >
            {pendente ? "Confirmando..." : "Confirmar agendamento"}
          </button>
          <button type="button" onClick={() => setEtapa("horario")} className="text-neutral-400 text-sm">
            ← Voltar
          </button>
        </form>
      )}
    </div>
  );
}
