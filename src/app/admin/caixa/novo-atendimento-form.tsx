"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import type { Barbeiro, Servico } from "@prisma/client";
import {
  lancarAtendimentoManual,
  buscarClientesPorNome,
  type LancarAtendimentoState,
  type SugestaoCliente,
} from "@/lib/actions/atendimentos";
import { buscarNomePorTelefone } from "@/lib/actions/fila";
import { formatarReais } from "@/lib/format";
import { useAoMudar } from "@/lib/use-ao-mudar";
import { SeletorFormaPagamento } from "../../forma-pagamento-selector";
import { Valor } from "../../valor";

const estadoInicial: LancarAtendimentoState = {};

export function NovoAtendimentoForm({
  barbeiros,
  servicos,
}: {
  barbeiros: Barbeiro[];
  servicos: Servico[];
}) {
  const [estado, formAction, pendente] = useActionState(lancarAtendimentoManual, estadoInicial);
  const [quantidades, setQuantidades] = useState<Record<string, number>>({});
  const [nome, setNome] = useState("");
  const [telefone, setTelefone] = useState("");
  const [buscandoNome, setBuscandoNome] = useState(false);
  const [clienteEncontrado, setClienteEncontrado] = useState(false);
  const [sugestoes, setSugestoes] = useState<SugestaoCliente[]>([]);
  const [sugestoesAbertas, setSugestoesAbertas] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const ignorarBuscaTelefoneRef = useRef(false);

  useAoMudar(estado, (estado) => {
    if (estado.sucesso) {
      formRef.current?.reset();
      setQuantidades({});
      setNome("");
      setTelefone("");
      setClienteEncontrado(false);
      setSugestoes([]);
      setSugestoesAbertas(false);
    }
  });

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

  function ajustarQuantidade(id: string, delta: number) {
    setQuantidades((atual) => ({ ...atual, [id]: Math.max(0, (atual[id] ?? 0) + delta) }));
  }

  const servicosSelecionados = servicos
    .map((s) => ({ servico: s, quantidade: quantidades[s.id] ?? 0 }))
    .filter((s) => s.quantidade > 0);

  const totalCentavos = servicosSelecionados.reduce((soma, s) => soma + s.servico.precoCentavos * s.quantidade, 0);

  return (
    <details className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-4 mb-6 shadow-sm">
      <summary className="cursor-pointer font-semibold text-neutral-800 dark:text-neutral-100 select-none">
        Lançar atendimento manual
      </summary>
      <form ref={formRef} action={formAction} className="mt-4">
        <div className="flex flex-wrap items-end gap-3 mb-4">
          <div>
            <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Telefone</label>
            <input
              name="telefone"
              required
              placeholder="11999999999"
              value={telefone}
              onChange={(e) => setTelefone(e.target.value)}
              className="rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 focus:outline-none focus:ring-2 focus:ring-[var(--dourado)]/40 focus:border-[var(--dourado)]/60 px-3 py-2 text-sm w-40"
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
              className="rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 focus:outline-none focus:ring-2 focus:ring-[var(--dourado)]/40 focus:border-[var(--dourado)]/60 px-3 py-2 text-sm w-48"
            />
            {buscaSugestoesAtiva && sugestoes.length > 0 && (
              <div className="absolute z-10 mt-1 w-56 cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-xl shadow-lg overflow-hidden">
                {sugestoes.map((s) => (
                  <button
                    type="button"
                    key={s.telefone}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => selecionarSugestao(s)}
                    className="block w-full text-left px-3 py-2 text-sm hover:bg-orange-50"
                  >
                    <span className="block text-neutral-900 dark:text-white font-medium">{s.nome}</span>
                    <span className="block text-neutral-400 dark:text-neutral-500 text-xs">{s.telefone}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <div>
            <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Barbeiro</label>
            <select
              name="barbeiroId"
              required
              defaultValue=""
              className="rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 focus:outline-none focus:ring-2 focus:ring-[var(--dourado)]/40 focus:border-[var(--dourado)]/60 px-3 py-2 text-sm"
            >
              <option value="" disabled>
                Escolha
              </option>
              {barbeiros.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.nome}
                </option>
              ))}
            </select>
          </div>
        </div>

        {clienteEncontrado && telefoneValido && (
          <p className="text-orange-600 dark:text-[var(--dourado)] text-xs mb-3">Cliente já cadastrado — nome preenchido automaticamente.</p>
        )}

        <p className="text-neutral-700 dark:text-neutral-200 text-sm font-semibold mb-2">Serviço(s) realizado(s):</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-3">
          {servicos.map((s) => {
            const quantidade = quantidades[s.id] ?? 0;
            return (
              <div
                key={s.id}
                className={`flex items-center justify-between gap-3 rounded-lg border-2 px-3 py-2 text-sm transition-colors ${
                  quantidade > 0
                    ? "border-orange-600 bg-orange-50 dark:bg-orange-950"
                    : "border-black/5 dark:border-white/10 bg-white dark:bg-black/30"
                }`}
              >
                <div>
                  <span className="block text-neutral-900 dark:text-white font-medium">{s.nome}</span>
                  <span className="block text-orange-600 dark:text-[var(--dourado)] text-xs"><Valor>{formatarReais(s.precoCentavos)}</Valor></span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => ajustarQuantidade(s.id, -1)}
                    disabled={quantidade === 0}
                    className="w-8 h-8 rounded-lg border border-neutral-300 dark:border-white/10 text-neutral-600 dark:text-neutral-300 disabled:opacity-40 font-bold"
                  >
                    −
                  </button>
                  <span className="w-5 text-center font-semibold text-neutral-900 dark:text-white">{quantidade}</span>
                  <button
                    type="button"
                    onClick={() => ajustarQuantidade(s.id, 1)}
                    className="w-8 h-8 rounded-lg border border-neutral-300 dark:border-white/10 text-neutral-600 dark:text-neutral-300 font-bold"
                  >
                    +
                  </button>
                </div>
              </div>
            );
          })}
        </div>
        {servicosSelecionados.map((s) => (
          <span key={s.servico.id}>
            <input type="hidden" name="servicoIds" value={s.servico.id} />
            <input type="hidden" name="servicoQuantidades" value={s.quantidade} />
          </span>
        ))}

        {totalCentavos > 0 && (
          <p className="text-orange-600 dark:text-[var(--dourado)] font-semibold mb-3">Total: <Valor>{formatarReais(totalCentavos)}</Valor></p>
        )}

        <p className="text-neutral-700 dark:text-neutral-200 text-sm font-semibold mb-2">Forma de pagamento:</p>
        <div className="mb-3 max-w-sm">
          <SeletorFormaPagamento />
        </div>

        {estado.erro && <p className="text-red-600 text-sm mb-3">{estado.erro}</p>}

        <button
          type="submit"
          disabled={pendente}
          style={{ backgroundImage: "linear-gradient(to right, var(--dourado), var(--dourado-claro))" }}
          className="rounded-lg text-[var(--dourado-contraste)] disabled:opacity-60 font-semibold px-4 py-2 text-sm"
        >
          {pendente ? "Lançando..." : "Lançar atendimento"}
        </button>
      </form>
    </details>
  );
}
