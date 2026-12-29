"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { buscarSlotsDisponiveis, criarAgendamentoAdmin, type AgendarState } from "@/lib/actions/agenda";
import { buscarClientesPorNome, type SugestaoCliente } from "@/lib/actions/atendimentos";
import { buscarNomePorTelefone } from "@/lib/actions/fila";
import { formatarReais } from "@/lib/format";

type Barbeiro = { id: string; nome: string };
type Servico = { id: string; nome: string; duracaoMinutos: number; precoCentavos: number };

const estadoInicial: AgendarState = {};

function NovoAgendamentoFormInner({
  barbeariaSlug,
  barbeiros,
  servicos,
  dataInicial,
  aoFechar,
  aoAgendarDeNovo,
}: {
  barbeariaSlug: string;
  barbeiros: Barbeiro[];
  servicos: Servico[];
  dataInicial: string;
  aoFechar: () => void;
  aoAgendarDeNovo: () => void;
}) {
  const [barbeiroId, setBarbeiroId] = useState(barbeiros[0]?.id ?? "");
  const [servicoId, setServicoId] = useState(servicos[0]?.id ?? "");
  const [data, setData] = useState(dataInicial);
  const [slots, setSlots] = useState<string[]>([]);
  const [carregandoSlots, setCarregandoSlots] = useState(false);
  const [slotSelecionado, setSlotSelecionado] = useState<string | null>(null);
  const [estado, formAction, pendente] = useActionState(criarAgendamentoAdmin, estadoInicial);

  const [nome, setNome] = useState("");
  const [telefone, setTelefone] = useState("");
  const [buscandoNome, setBuscandoNome] = useState(false);
  const [clienteEncontrado, setClienteEncontrado] = useState(false);
  const [sugestoes, setSugestoes] = useState<SugestaoCliente[]>([]);
  const [sugestoesAbertas, setSugestoesAbertas] = useState(false);
  const ignorarBuscaTelefoneRef = useRef(false);

  const telefoneValido = telefone.replace(/\D/g, "").length >= 10;

  useEffect(() => {
    if (ignorarBuscaTelefoneRef.current) {
      ignorarBuscaTelefoneRef.current = false;
      return;
    }

    const digitos = telefone.replace(/\D/g, "");
    if (digitos.length < 10) return;

    let cancelado = false;
    // Busca assíncrona por telefone — o indicador de carregamento precisa ligar antes do fetch.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBuscandoNome(true);
    const timer = setTimeout(async () => {
      const nomeExistente = await buscarNomePorTelefone(digitos);
      if (cancelado) return;
      setBuscandoNome(false);
      if (nomeExistente) {
        setClienteEncontrado(true);
        setNome(nomeExistente);
      } else {
        setClienteEncontrado(false);
      }
    }, 400);

    return () => {
      cancelado = true;
      clearTimeout(timer);
      setBuscandoNome(false);
    };
  }, [telefone]);

  const termoNome = nome.trim();
  const buscaSugestoesAtiva = sugestoesAbertas && termoNome.length >= 2;

  useEffect(() => {
    if (!buscaSugestoesAtiva) return;

    let cancelado = false;
    const timer = setTimeout(async () => {
      const resultado = await buscarClientesPorNome(termoNome);
      if (!cancelado) setSugestoes(resultado);
    }, 300);

    return () => {
      cancelado = true;
      clearTimeout(timer);
    };
  }, [termoNome, buscaSugestoesAtiva]);

  function selecionarSugestao(cliente: SugestaoCliente) {
    ignorarBuscaTelefoneRef.current = true;
    setNome(cliente.nome);
    setTelefone(cliente.telefone);
    setClienteEncontrado(true);
    setSugestoes([]);
    setSugestoesAbertas(false);
  }

  useEffect(() => {
    if (!barbeiroId || !servicoId || !data) return;
    let cancelado = false;
    // Busca assíncrona de horários — o indicador de carregamento precisa ligar antes do fetch.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCarregandoSlots(true);
    setSlotSelecionado(null);
    buscarSlotsDisponiveis(barbeariaSlug, barbeiroId, [servicoId], data).then((res) => {
      if (cancelado) return;
      setSlots(res.slots ?? []);
      setCarregandoSlots(false);
    });
    return () => {
      cancelado = true;
    };
  }, [barbeariaSlug, barbeiroId, servicoId, data]);

  const barbeiro = barbeiros.find((b) => b.id === barbeiroId) ?? null;
  const servico = servicos.find((s) => s.id === servicoId) ?? null;

  if (estado.sucesso) {
    return (
      <div className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-[var(--verde-esmeralda)]/30 rounded-2xl p-4 shadow-sm mb-4">
        <p className="text-green-600 dark:text-[var(--verde-esmeralda)] font-semibold mb-1">Agendado! ✓</p>
        <p className="text-neutral-600 dark:text-neutral-300 text-sm mb-3">
          {servico?.nome} com {barbeiro?.nome} —{" "}
          {slotSelecionado &&
            new Date(slotSelecionado).toLocaleString("pt-BR", {
              weekday: "short",
              day: "2-digit",
              month: "2-digit",
              hour: "2-digit",
              minute: "2-digit",
            })}
        </p>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={aoAgendarDeNovo}
            style={{ backgroundImage: "linear-gradient(to right, var(--dourado), var(--dourado-claro))" }}
            className="rounded-lg text-[var(--dourado-contraste)] font-semibold text-sm px-3 py-1.5"
          >
            + Marcar outro
          </button>
          <button type="button" onClick={aoFechar} className="text-neutral-400 dark:text-neutral-500 text-sm hover:underline">
            Fechar
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      action={formAction}
      className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-4 shadow-sm mb-4"
    >
      <div className="flex items-center justify-between mb-3">
        <p className="font-semibold text-neutral-800 dark:text-neutral-100">Novo agendamento</p>
        <button type="button" onClick={aoFechar} className="text-neutral-400 dark:text-neutral-500 text-sm hover:underline">
          Cancelar
        </button>
      </div>

      <input type="hidden" name="barbeiroId" value={barbeiroId} />
      <input type="hidden" name="servicoId" value={servicoId} />
      <input type="hidden" name="horario" value={slotSelecionado ?? ""} />

      <div className="flex flex-wrap gap-3 mb-3">
        <div>
          <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Barbeiro</label>
          <select
            value={barbeiroId}
            onChange={(e) => setBarbeiroId(e.target.value)}
            className="rounded-lg border border-neutral-300 dark:border-white/10 px-3 py-2 text-sm bg-white dark:bg-black/30 focus:outline-none focus:ring-2 focus:ring-[var(--dourado)]/40 focus:border-[var(--dourado)]/60"
          >
            {barbeiros.map((b) => (
              <option key={b.id} value={b.id}>
                {b.nome}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Serviço</label>
          <select
            value={servicoId}
            onChange={(e) => setServicoId(e.target.value)}
            className="rounded-lg border border-neutral-300 dark:border-white/10 px-3 py-2 text-sm bg-white dark:bg-black/30 focus:outline-none focus:ring-2 focus:ring-[var(--dourado)]/40 focus:border-[var(--dourado)]/60"
          >
            {servicos.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nome} · {formatarReais(s.precoCentavos)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Data</label>
          <input
            type="date"
            value={data}
            onChange={(e) => setData(e.target.value)}
            className="rounded-lg border border-neutral-300 dark:border-white/10 px-3 py-2 text-sm bg-white dark:bg-black/30 focus:outline-none focus:ring-2 focus:ring-[var(--dourado)]/40 focus:border-[var(--dourado)]/60"
          />
        </div>
      </div>

      <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Horário</label>
      {carregandoSlots ? (
        <p className="text-neutral-400 dark:text-neutral-500 text-sm mb-3">Buscando horários...</p>
      ) : slots.length === 0 ? (
        <p className="text-neutral-400 dark:text-neutral-500 text-sm mb-3">Sem horários livres nesse dia pra esse barbeiro/serviço.</p>
      ) : (
        <div className="flex flex-wrap gap-1.5 mb-3">
          {slots.map((s) => {
            const hora = new Date(s).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
            return (
              <button
                key={s}
                type="button"
                onClick={() => setSlotSelecionado(s)}
                style={slotSelecionado === s ? { backgroundImage: "linear-gradient(to right, var(--dourado), var(--dourado-claro))" } : undefined}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium border ${
                  slotSelecionado === s
                    ? "border-transparent text-[var(--dourado-contraste)]"
                    : "bg-white dark:bg-black/25 border-neutral-300 dark:border-white/10 text-neutral-700 dark:text-neutral-200 hover:border-orange-400 dark:hover:border-[var(--dourado)]/50"
                }`}
              >
                {hora}
              </button>
            );
          })}
        </div>
      )}

      <div className="flex flex-wrap gap-3 mb-1">
        <div>
          <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Telefone</label>
          <input
            name="telefone"
            required
            placeholder="11999999999"
            value={telefone}
            onChange={(e) => setTelefone(e.target.value)}
            className="rounded-lg border border-neutral-300 dark:border-white/10 px-3 py-2 text-sm bg-white dark:bg-black/30 focus:outline-none focus:ring-2 focus:ring-[var(--dourado)]/40 focus:border-[var(--dourado)]/60"
          />
        </div>
        <div className="relative">
          <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Nome do cliente</label>
          <input
            name="nome"
            required
            placeholder={buscandoNome ? "Verificando..." : "Nome"}
            value={nome}
            autoComplete="off"
            onChange={(e) => {
              setNome(e.target.value);
              setSugestoesAbertas(true);
            }}
            onFocus={() => setSugestoesAbertas(true)}
            onBlur={() => setTimeout(() => setSugestoesAbertas(false), 150)}
            className="rounded-lg border border-neutral-300 dark:border-white/10 px-3 py-2 text-sm bg-white dark:bg-black/30 focus:outline-none focus:ring-2 focus:ring-[var(--dourado)]/40 focus:border-[var(--dourado)]/60"
          />
          {buscaSugestoesAtiva && sugestoes.length > 0 && (
            <div className="absolute z-10 mt-1 w-56 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-white/10 rounded-lg shadow-lg dark:shadow-black/50 overflow-hidden">
              {sugestoes.map((s) => (
                <button
                  type="button"
                  key={s.telefone}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => selecionarSugestao(s)}
                  className="block w-full text-left px-3 py-2 text-sm hover:bg-orange-50 dark:hover:bg-white/[0.06]"
                >
                  <span className="block text-neutral-900 dark:text-white font-medium">{s.nome}</span>
                  <span className="block text-neutral-400 dark:text-neutral-500 text-xs">{s.telefone}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {clienteEncontrado && telefoneValido && (
        <p className="text-orange-600 dark:text-orange-400 text-xs mb-3">Cliente já cadastrado — nome preenchido automaticamente.</p>
      )}

      {estado.erro && <p className="text-red-600 text-sm mb-3">{estado.erro}</p>}

      <button
        type="submit"
        disabled={pendente || !slotSelecionado}
        style={{ backgroundImage: "linear-gradient(to right, var(--dourado), var(--dourado-claro))" }}
        className="rounded-lg disabled:opacity-60 text-[var(--dourado-contraste)] font-semibold px-4 py-2 text-sm"
      >
        {pendente ? "Agendando..." : "Confirmar agendamento"}
      </button>
    </form>
  );
}

export function NovoAgendamentoForm({
  barbeariaSlug,
  barbeiros,
  servicos,
  dataInicial,
}: {
  barbeariaSlug: string;
  barbeiros: Barbeiro[];
  servicos: Servico[];
  dataInicial: string;
}) {
  const [aberto, setAberto] = useState(false);
  const [formKey, setFormKey] = useState(0);

  if (!aberto) {
    return (
      <button
        type="button"
        onClick={() => setAberto(true)}
        disabled={barbeiros.length === 0 || servicos.length === 0}
        style={{ backgroundImage: "linear-gradient(to right, var(--dourado), var(--dourado-claro))" }}
        className="rounded-lg disabled:opacity-60 text-[var(--dourado-contraste)] font-semibold text-sm px-3 py-1.5 mb-4"
      >
        + Novo agendamento
      </button>
    );
  }

  return (
    <NovoAgendamentoFormInner
      key={formKey}
      barbeariaSlug={barbeariaSlug}
      barbeiros={barbeiros}
      servicos={servicos}
      dataInicial={dataInicial}
      aoFechar={() => setAberto(false)}
      aoAgendarDeNovo={() => setFormKey((k) => k + 1)}
    />
  );
}
