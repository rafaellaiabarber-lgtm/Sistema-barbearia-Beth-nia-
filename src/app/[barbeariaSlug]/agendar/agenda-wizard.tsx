"use client";

import { useActionState, useEffect, useState } from "react";
import { Zap, Scissors, Check, CalendarPlus, Bell, PartyPopper, MapPin } from "lucide-react";
import { buscarSlotsTodosBarbeiros, criarAgendamento, type AgendarState, type SlotsBarbeiro } from "@/lib/actions/agenda";
import { enviarConfirmacaoAgendamentoPush } from "@/lib/actions/push";
import { formatarReais, aplicarMascaraTelefone } from "@/lib/format";
import { consultarClubeCliente, type InfoAssinaturaCliente } from "@/lib/actions/marketing";
import { gradienteCorApp } from "./estilo-cor-app";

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
  limiteDiasAgendamento?: number | null;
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
  limiteDiasAgendamento,
}: AgendaWizardProps) {
  // Pergunta o telefone já no começo (antes de escolher o barbeiro) sempre que ele ainda não veio
  // pronto por fora (ex. o ClubGate, quando o clube tá ativo, já pergunta antes de montar o wizard)
  // — é assim que dá pra saber se o cliente tem algum barbeiro bloqueado ANTES de mostrar a lista.
  const mostrarEtapaTelefone = !telefoneInicial;
  const [etapa, setEtapa] = useState<"telefone" | "servico" | "data" | "dados">(
    mostrarEtapaTelefone ? "telefone" : "servico"
  );
  const [servicoIds, setServicoIds] = useState<string[]>([]);
  const [barbeiroId, setBarbeiroId] = useState<string | null>(null);
  // Já começa em "sem preferência" pra que os horários apareçam embaixo assim que o dia é
  // escolhido, sem precisar primeiro escolher um barbeiro específico.
  const [semPreferencia, setSemPreferencia] = useState(true);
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
  const dias = proximosDias(limiteDiasAgendamento ?? 14);

  type Etapa = "telefone" | "servico" | "data" | "dados";
  const todasEtapas: Etapa[] = mostrarEtapaTelefone
    ? ["telefone", "servico", "data", "dados"]
    : ["servico", "data", "dados"];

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
  // cada um marcando de qual barbeiro é) quando o cliente não tem preferência.
  const slotsParaExibir: { horario: string; barbeiroId: string }[] = semPreferencia
    ? slotsPorBarbeiroPermitidos
        .flatMap((x) => x.slots.map((horario) => ({ horario, barbeiroId: x.barbeiroId })))
        .sort((a, b) => a.horario.localeCompare(b.horario))
    : (slotsPorBarbeiroPermitidos.find((x) => x.barbeiroId === barbeiroId)?.slots ?? []).map((horario) => ({
        horario,
        barbeiroId: barbeiroId ?? "",
      }));

  if (estado.sucesso) {
    const dataHoraAgendada = slotSelecionado ? new Date(slotSelecionado) : null;
    return (
      <div className="w-full max-w-sm text-center">
        <div
          className="relative overflow-hidden rounded-2xl p-6 border border-white/20"
          style={{
            backgroundImage:
              "linear-gradient(150deg, color-mix(in srgb, var(--cor-app) 100%, white 22%) 0%, var(--cor-app) 55%, color-mix(in srgb, var(--cor-app) 100%, black 25%) 100%)",
            boxShadow:
              "0 1px 0 0 rgba(255,255,255,0.4) inset, 0 24px 45px -16px color-mix(in srgb, var(--cor-app) 70%, transparent)",
          }}
        >
          <div className="absolute -right-8 -top-10 w-36 h-36 rounded-full bg-white/25 blur-3xl pointer-events-none" />
          <div className="absolute -left-8 -bottom-10 w-28 h-28 rounded-full bg-black/20 blur-2xl pointer-events-none" />
          <PartyPopper className="relative w-9 h-9 text-[var(--cor-app-texto)] mx-auto mb-2" />
          <p className="text-[var(--cor-app-texto)] font-bold text-xl mb-3">Agendamento realizado com sucesso!</p>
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
            {barbeariaEndereco && (
              <p className="text-[var(--cor-app-texto)]/70 text-xs flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 shrink-0" /> {barbeariaEndereco}
              </p>
            )}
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
            className="w-full mt-4 flex items-center justify-center gap-2 rounded-xl bg-neutral-900 border border-neutral-700 hover:border-neutral-500 text-white font-semibold px-4 py-3 transition-all active:scale-[0.98]"
          >
            <CalendarPlus className="w-4 h-4" /> Adicionar ao calendário
          </button>
        )}

        {vapidPublicKey && estado.atendimentoId && (
          <div className="mt-4">
            {statusNotificacao === "idle" && (
              <button
                type="button"
                onClick={ativarNotificacao}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-neutral-900 border border-neutral-700 hover:border-neutral-500 text-white font-semibold px-4 py-3 transition-all active:scale-[0.98]"
              >
                <Bell className="w-4 h-4" /> Avisar desse agendamento no navegador
              </button>
            )}
            {statusNotificacao === "pedindo" && <p className="text-neutral-400 text-sm">Pedindo permissão...</p>}
            {statusNotificacao === "ativada" && (
              <p className="text-[var(--cor-app)] text-sm font-medium flex items-center justify-center gap-1.5">
                <Bell className="w-4 h-4" /> Notificação enviada!
              </p>
            )}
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
      <h1 className="text-white text-2xl font-extrabold tracking-tight mb-6">{barbeariaNome}</h1>

      <div className="flex items-center gap-1.5 mb-6">
        {todasEtapas.map((e, i) => (
          <div
            key={e}
            className={`h-1.5 rounded-full transition-colors duration-300 ${
              i <= todasEtapas.indexOf(etapa) ? "bg-[var(--cor-app)]" : "bg-neutral-800"
            } w-8`}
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
              className="w-full rounded-xl bg-neutral-900 border border-neutral-700 text-white placeholder:text-neutral-500 px-4 py-3 text-center transition-colors focus:border-[var(--cor-app)] focus:outline-none"
            />
            <button
              type="submit"
              disabled={telefoneGateVerificando}
              style={gradienteCorApp()}
              className="w-full rounded-xl hover:brightness-110 disabled:opacity-60 text-[var(--cor-app-texto)] font-bold py-3 transition-all active:scale-[0.97]"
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
                        className={`w-full flex items-center justify-between rounded-xl border px-4 py-3 text-left transition-all active:scale-[0.98] ${
                          selecionado
                            ? "bg-[var(--cor-app)]/10 border-[var(--cor-app)] text-white shadow-sm shadow-[var(--cor-app)]/10"
                            : "bg-neutral-900 border-neutral-700 hover:border-neutral-500 text-white"
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <span
                            className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                              selecionado ? "bg-[var(--cor-app)] border-[var(--cor-app)] text-[var(--cor-app-texto)]" : "border-neutral-600"
                            }`}
                          >
                            {selecionado && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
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
              style={gradienteCorApp()}
              className="w-full rounded-xl hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed text-[var(--cor-app-texto)] font-bold py-3 mt-3 transition-all active:scale-[0.97]"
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
          <div className="flex gap-2 overflow-x-auto pb-2 mb-4 -mx-1 px-1">
            {dias.map((d) => (
              <button
                key={d.chave}
                onClick={() => setDiaSelecionado(d.chave)}
                style={diaSelecionado === d.chave ? gradienteCorApp() : undefined}
                className={`shrink-0 rounded-lg px-3 py-2 text-xs font-medium whitespace-nowrap transition-all active:scale-[0.96] ${
                  diaSelecionado === d.chave
                    ? "text-[var(--cor-app-texto)]"
                    : "bg-neutral-900 border border-neutral-700 hover:border-neutral-500 text-white"
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>

          <p className="text-white font-semibold mb-2">Com quem?</p>
          <div className="flex gap-3 overflow-x-auto pb-2 mb-4 -mx-1 px-1">
            <button
              onClick={() => {
                setSemPreferencia(true);
                setBarbeiroId(null);
                setSlotSelecionado(null);
              }}
              style={semPreferencia ? gradienteCorApp() : undefined}
              className={`shrink-0 w-24 flex flex-col items-center gap-1.5 rounded-xl px-2 py-3 transition-all active:scale-[0.97] ${
                semPreferencia
                  ? "text-[var(--cor-app-texto)]"
                  : "bg-neutral-900 border border-neutral-700 hover:border-neutral-500 text-white"
              }`}
            >
              <span className="w-20 h-20 rounded-lg bg-neutral-800 flex items-center justify-center shrink-0">
                <Zap className="w-8 h-8" />
              </span>
              <span className="text-xs font-medium text-center leading-tight">Sem preferência</span>
            </button>
            {barbeirosDisponiveis.map((b) => (
              <button
                key={b.id}
                onClick={() => {
                  setSemPreferencia(false);
                  setBarbeiroId(b.id);
                  setSlotSelecionado(null);
                }}
                style={!semPreferencia && barbeiroId === b.id ? gradienteCorApp() : undefined}
                className={`shrink-0 w-24 flex flex-col items-center gap-1.5 rounded-xl px-2 py-3 transition-all active:scale-[0.97] ${
                  !semPreferencia && barbeiroId === b.id
                    ? "text-[var(--cor-app-texto)]"
                    : "bg-neutral-900 border border-neutral-700 hover:border-neutral-500 text-white"
                }`}
              >
                {b.fotoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={b.fotoUrl} alt={b.nome} className="w-20 h-20 rounded-lg object-cover shrink-0" />
                ) : (
                  <span className="w-20 h-20 rounded-lg bg-neutral-800 flex items-center justify-center shrink-0">
                    <Scissors className="w-8 h-8" />
                  </span>
                )}
                <span className="text-xs font-medium text-center leading-tight">{b.nome}</span>
              </button>
            ))}
          </div>

          <p className="text-white font-semibold mb-2">Horário</p>
          {carregandoSlots ? (
            <p className="text-neutral-400 text-sm py-6">Verificando disponibilidade...</p>
          ) : slotsParaExibir.length === 0 ? (
            <p className="text-neutral-400 text-sm py-6">Sem horários livres — tenta outro dia ou barbeiro.</p>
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
                    className="rounded-lg bg-neutral-900 border border-neutral-700 hover:border-neutral-500 text-white text-sm py-2 px-1 transition-all active:scale-[0.96]"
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
          <button onClick={() => setEtapa("servico")} className="text-neutral-400 text-sm mt-2">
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

          <div className="bg-neutral-900 border border-neutral-700 rounded-xl p-4 text-left text-sm text-neutral-300 mb-1 space-y-1.5 shadow-lg shadow-black/30">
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
            className="w-full rounded-xl bg-neutral-900 border border-neutral-700 text-white placeholder:text-neutral-500 px-4 py-3 text-center transition-colors focus:border-[var(--cor-app)] focus:outline-none"
          />
          <input
            name="telefone"
            required
            value={telefoneForm}
            onChange={(e) => setTelefoneForm(aplicarMascaraTelefone(e.target.value))}
            inputMode="numeric"
            placeholder="Seu telefone (WhatsApp)"
            className="w-full rounded-xl bg-neutral-900 border border-neutral-700 text-white placeholder:text-neutral-500 px-4 py-3 text-center transition-colors focus:border-[var(--cor-app)] focus:outline-none"
          />
          {estado.erro && <p className="text-red-400 text-sm">{estado.erro}</p>}
          <p className="text-neutral-400 text-xs">Confira seus dados antes de confirmar.</p>
          <button
            type="submit"
            disabled={pendente}
            style={gradienteCorApp()}
            className="w-full rounded-xl hover:brightness-110 disabled:opacity-60 text-[var(--cor-app-texto)] font-bold text-lg py-4 transition-all active:scale-[0.98]"
          >
            {pendente ? "Confirmando..." : "Confirmar agendamento"}
          </button>
          <button type="button" onClick={() => setEtapa("data")} className="text-neutral-400 text-sm">
            ← Voltar
          </button>
        </form>
      )}
    </div>
  );
}
