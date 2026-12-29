"use client";

import { useActionState, useMemo, useState, useTransition } from "react";
import { Search, MessageCircle, Ban, AlertTriangle } from "lucide-react";
import { formatarReais, linkWhatsApp } from "@/lib/format";
import {
  criarCliente,
  bloquearClienteParaBarbeiro,
  desbloquearClienteParaBarbeiro,
  removerPenalidadeCliente,
  type ClienteState,
} from "@/lib/actions/clientes";
import { Valor } from "../../valor";

type Atendimento = {
  id: string;
  concluidoEm: Date | null;
  precoTotalCentavos: number;
  barbeiro: { nome: string } | null;
  servicos: { nomeSnapshot: string }[];
};

type ClienteComDados = {
  id: string;
  nome: string;
  telefone: string | null;
  atendimentos: Atendimento[];
  assinaturas: { plano: { nome: string } }[];
  barbeirosBloqueados: { barbeiroId: string }[];
  bloqueadoAutoagendamentoAte: Date | null;
};

type Barbeiro = { id: string; nome: string };

const CORES_TAG_PLANO = [
  "bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-300",
  "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300",
  "bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300",
  "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
  "bg-pink-100 text-pink-700 dark:bg-pink-950 dark:text-pink-300",
  "bg-cyan-100 text-cyan-700 dark:bg-cyan-950 dark:text-cyan-300",
];

function TagsPlanos({
  assinaturas,
  coresPorPlano,
}: {
  assinaturas: { plano: { nome: string } }[];
  coresPorPlano: Map<string, string>;
}) {
  if (assinaturas.length === 0) return null;
  return (
    <>
      {assinaturas.map((a, i) => (
        <span
          key={i}
          className={`rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ${
            coresPorPlano.get(a.plano.nome) ?? CORES_TAG_PLANO[0]
          }`}
        >
          {a.plano.nome}
        </span>
      ))}
    </>
  );
}

function PenalidadeCliente({ clienteId, ate }: { clienteId: string; ate: Date }) {
  const [pendente, startTransition] = useTransition();
  const [removida, setRemovida] = useState(false);
  if (removida) return null;

  return (
    <div className="flex items-center gap-2 text-sm text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950 border border-amber-200 dark:border-amber-800 rounded-lg px-3 py-1.5">
      <AlertTriangle className="w-4 h-4 shrink-0" />
      <span>
        Penalizado (cancelou em cima da hora/faltou) — não consegue agendar sozinho até{" "}
        {ate.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}.
      </span>
      <button
        type="button"
        disabled={pendente}
        onClick={() => startTransition(async () => { await removerPenalidadeCliente(clienteId); setRemovida(true); })}
        className="shrink-0 underline hover:no-underline disabled:opacity-60"
      >
        Remover penalidade
      </button>
    </div>
  );
}

function BloqueioBarbeiros({ clienteId, barbeiros, bloqueadosIniciais }: {
  clienteId: string;
  barbeiros: Barbeiro[];
  bloqueadosIniciais: string[];
}) {
  const [bloqueados, setBloqueados] = useState(new Set(bloqueadosIniciais));
  const [pendente, startTransition] = useTransition();
  const [aberto, setAberto] = useState(false);

  function alternar(barbeiroId: string) {
    const estaBloqueado = bloqueados.has(barbeiroId);
    setBloqueados((atual) => {
      const novo = new Set(atual);
      if (estaBloqueado) novo.delete(barbeiroId);
      else novo.add(barbeiroId);
      return novo;
    });
    startTransition(async () => {
      if (estaBloqueado) await desbloquearClienteParaBarbeiro(clienteId, barbeiroId);
      else await bloquearClienteParaBarbeiro(clienteId, barbeiroId);
    });
  }

  if (barbeiros.length === 0) return null;

  if (!aberto) {
    return (
      <button
        type="button"
        onClick={() => setAberto(true)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 text-sm font-medium px-3 py-1.5"
      >
        <Ban className="w-4 h-4" />
        {bloqueados.size > 0 ? `${bloqueados.size} barbeiro(s) bloqueado(s)` : "Bloquear agendamento com barbeiro"}
      </button>
    );
  }

  return (
    <div className="border border-black/5 dark:border-white/10 rounded-lg p-3">
      <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-2">
        Marcado = esse cliente não consegue agendar sozinho (link público) com esse barbeiro. Só aparecem os outros
        pra ele. Você ainda pode lançar manualmente, se precisar.
      </p>
      <div className="flex flex-wrap gap-2">
        {barbeiros.map((b) => {
          const bloqueado = bloqueados.has(b.id);
          return (
            <button
              key={b.id}
              type="button"
              disabled={pendente}
              onClick={() => alternar(b.id)}
              className={`flex items-center gap-1 rounded-lg border px-3 py-1.5 text-sm font-medium disabled:opacity-60 ${
                bloqueado
                  ? "bg-red-600 border-red-600 text-white"
                  : "border-neutral-300 dark:border-white/15 text-neutral-700 dark:text-neutral-200"
              }`}
            >
              {bloqueado && <Ban className="w-3.5 h-3.5" />}
              {b.nome}
            </button>
          );
        })}
      </div>
      <button type="button" onClick={() => setAberto(false)} className="mt-2 text-xs text-neutral-400 hover:text-neutral-600">
        Fechar
      </button>
    </div>
  );
}

function normalizarDigitos(valor: string) {
  return valor.replace(/\D/g, "");
}

function pareceTelefone(valor: string) {
  return normalizarDigitos(valor).length >= 8;
}

const estadoInicialCliente: ClienteState = {};

function CadastrarClienteForm({ busca }: { busca: string }) {
  const [estado, formAction, pendente] = useActionState(criarCliente, estadoInicialCliente);
  const ehTelefone = pareceTelefone(busca);

  return (
    <form action={formAction} className="mt-3 flex flex-wrap items-end gap-3">
      <div>
        <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Nome</label>
        <input
          name="nome"
          required
          defaultValue={ehTelefone ? "" : busca}
          placeholder="Nome do cliente"
          className="rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 focus:outline-none focus:ring-2 focus:ring-[var(--dourado)]/40 focus:border-[var(--dourado)]/60 px-3 py-2 text-sm w-48"
        />
      </div>
      <div>
        <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Telefone (opcional)</label>
        <input
          name="telefone"
          defaultValue={ehTelefone ? busca : ""}
          placeholder="11999999999"
          className="rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 focus:outline-none focus:ring-2 focus:ring-[var(--dourado)]/40 focus:border-[var(--dourado)]/60 px-3 py-2 text-sm w-40"
        />
      </div>
      <button
        type="submit"
        disabled={pendente}
        style={{ backgroundImage: "linear-gradient(to right, var(--dourado), var(--dourado-claro))" }}
        className="rounded-lg text-[var(--dourado-contraste)] disabled:opacity-60 font-semibold px-4 py-2 text-sm"
      >
        {pendente ? "Cadastrando..." : "Cadastrar cliente"}
      </button>
      {estado.erro && <p className="text-red-600 text-sm w-full">{estado.erro}</p>}
    </form>
  );
}

export function ListaClientes({ clientes, barbeiros }: { clientes: ClienteComDados[]; barbeiros: Barbeiro[] }) {
  const [busca, setBusca] = useState("");
  const [servicoFiltro, setServicoFiltro] = useState("");

  const coresPorPlano = useMemo(() => {
    const mapa = new Map<string, string>();
    for (const c of clientes) {
      for (const a of c.assinaturas) {
        if (!mapa.has(a.plano.nome)) mapa.set(a.plano.nome, CORES_TAG_PLANO[mapa.size % CORES_TAG_PLANO.length]);
      }
    }
    return mapa;
  }, [clientes]);

  const servicosDisponiveis = useMemo(() => {
    const nomes = new Set<string>();
    for (const c of clientes) for (const a of c.atendimentos) for (const s of a.servicos) nomes.add(s.nomeSnapshot);
    return Array.from(nomes).sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [clientes]);

  const clientesFiltrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    const termoDigitos = normalizarDigitos(termo);
    return clientes.filter((c) => {
      const nomeBate =
        !termo || c.nome.toLowerCase().includes(termo) || (termoDigitos.length > 0 && (c.telefone ?? "").includes(termoDigitos));
      const servicoBate = !servicoFiltro || c.atendimentos.some((a) => a.servicos.some((s) => s.nomeSnapshot === servicoFiltro));
      return nomeBate && servicoBate;
    });
  }, [clientes, busca, servicoFiltro]);

  return (
    <div>
      <div className="flex flex-wrap gap-3 mb-4">
        <div className="relative max-w-sm flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400 dark:text-neutral-500" size={16} />
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar por nome ou telefone..."
            className="w-full rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 focus:outline-none focus:ring-2 focus:ring-[var(--dourado)]/40 focus:border-[var(--dourado)]/60 pl-9 pr-3 py-2 text-sm"
          />
        </div>
        {servicosDisponiveis.length > 0 && (
          <select
            value={servicoFiltro}
            onChange={(e) => setServicoFiltro(e.target.value)}
            className="rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 focus:outline-none focus:ring-2 focus:ring-[var(--dourado)]/40 focus:border-[var(--dourado)]/60 px-3 py-2 text-sm"
          >
            <option value="">Todos os serviços já feitos</option>
            {servicosDisponiveis.map((nome) => (
              <option key={nome} value={nome}>
                Já fez: {nome}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="space-y-4">
        {clientesFiltrados.map((c) => {
          const totalGasto = c.atendimentos.reduce((s, a) => s + a.precoTotalCentavos, 0);
          return (
            <details key={c.id} className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-4 shadow-sm">
              <summary className="cursor-pointer flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 flex-wrap">
                  <span className="font-semibold">{c.nome}</span>{" "}
                  <span className="text-neutral-500 dark:text-neutral-400 text-sm">{c.telefone ?? "sem telefone"}</span>
                  <TagsPlanos assinaturas={c.assinaturas} coresPorPlano={coresPorPlano} />
                </span>
                <span className="text-neutral-500 dark:text-neutral-400 text-sm shrink-0">
                  {c.atendimentos.length} atendimento(s) · <Valor>{formatarReais(totalGasto)}</Valor>
                </span>
              </summary>
              <div className="mt-3 space-y-2">
                {c.telefone && (
                  <a
                    href={linkWhatsApp(c.telefone)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-green-600 hover:bg-green-700 text-white text-sm font-medium px-3 py-1.5"
                  >
                    <MessageCircle className="w-4 h-4" />
                    WhatsApp
                  </a>
                )}
                {c.assinaturas.length > 0 ? (
                  <p className="text-sm text-green-600 dark:text-green-400">
                    ✓ Assinante do plano {c.assinaturas[0].plano.nome}
                  </p>
                ) : c.telefone ? (
                  <a
                    href={`/admin/assinaturas?telefone=${encodeURIComponent(c.telefone)}&nome=${encodeURIComponent(c.nome)}`}
                    className="inline-block text-sm text-orange-600 dark:text-[var(--dourado)] hover:underline"
                  >
                    + Adicionar assinatura
                  </a>
                ) : (
                  <p className="text-sm text-neutral-400 dark:text-neutral-500">
                    Cadastre um telefone pra esse cliente pra poder criar uma assinatura.
                  </p>
                )}
                {c.bloqueadoAutoagendamentoAte && c.bloqueadoAutoagendamentoAte > new Date() && (
                  <PenalidadeCliente clienteId={c.id} ate={c.bloqueadoAutoagendamentoAte} />
                )}
                <BloqueioBarbeiros
                  clienteId={c.id}
                  barbeiros={barbeiros}
                  bloqueadosIniciais={c.barbeirosBloqueados.map((x) => x.barbeiroId)}
                />
                {c.atendimentos.length === 0 && (
                  <p className="text-neutral-400 dark:text-neutral-500 text-sm">Sem atendimentos concluídos ainda.</p>
                )}
                {c.atendimentos.map((a) => (
                  <div key={a.id} className="text-sm border-t border-black/5 dark:border-white/10 pt-2">
                    <p className="text-neutral-700 dark:text-neutral-200">
                      {a.concluidoEm?.toLocaleDateString("pt-BR")} — {a.barbeiro?.nome ?? "—"} —{" "}
                      <Valor>{formatarReais(a.precoTotalCentavos)}</Valor>
                    </p>
                    <p className="text-neutral-400 dark:text-neutral-500">{a.servicos.map((s) => s.nomeSnapshot).join(", ")}</p>
                  </div>
                ))}
              </div>
            </details>
          );
        })}
        {clientesFiltrados.length === 0 && clientes.length === 0 && (
          <p className="text-neutral-400 dark:text-neutral-500">Nenhum cliente cadastrado ainda.</p>
        )}
        {clientesFiltrados.length === 0 && clientes.length > 0 && busca.trim() === "" && servicoFiltro !== "" && (
          <p className="text-neutral-400 dark:text-neutral-500">Nenhum cliente já fez esse serviço.</p>
        )}
        {clientesFiltrados.length === 0 && clientes.length > 0 && busca.trim() !== "" && (
          <div className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-4 shadow-sm">
            <p className="text-neutral-500 dark:text-neutral-400 text-sm">
              Esse cliente não foi encontrado. Quer cadastrar ele?
            </p>
            <CadastrarClienteForm key={busca} busca={busca.trim()} />
          </div>
        )}
      </div>
    </div>
  );
}
