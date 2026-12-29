"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import type { Barbeiro, Plano } from "@prisma/client";
import { criarAssinatura, type AssinaturaState } from "@/lib/actions/assinaturas";
import { buscarNomePorTelefone } from "@/lib/actions/fila";
import { buscarClientesPorNome, type SugestaoCliente } from "@/lib/actions/atendimentos";
import { formatarReais } from "@/lib/format";
import { useAoMudar } from "@/lib/use-ao-mudar";

const estadoInicial: AssinaturaState = {};

export function NovaAssinaturaForm({
  planos,
  barbeiros,
  telefoneInicial,
  nomeInicial,
}: {
  planos: Plano[];
  barbeiros: Barbeiro[];
  telefoneInicial?: string;
  nomeInicial?: string;
}) {
  const [estado, formAction, pendente] = useActionState(criarAssinatura, estadoInicial);
  const [nome, setNome] = useState(nomeInicial ?? "");
  const [telefone, setTelefone] = useState(telefoneInicial ?? "");
  const [buscandoNome, setBuscandoNome] = useState(false);
  const [clienteEncontrado, setClienteEncontrado] = useState(!!telefoneInicial);
  const [telefoneNaoEncontrado, setTelefoneNaoEncontrado] = useState(false);
  const [sugestoes, setSugestoes] = useState<SugestaoCliente[]>([]);
  const [sugestoesAbertas, setSugestoesAbertas] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const ignorarBuscaTelefoneRef = useRef(false);

  useAoMudar(estado, (estado) => {
    if (estado.sucesso) {
      formRef.current?.reset();
      setNome("");
      setTelefone("");
      setClienteEncontrado(false);
      setTelefoneNaoEncontrado(false);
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
    setTelefoneNaoEncontrado(false);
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
        setTelefoneNaoEncontrado(true);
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

  return (
    <details
      open={!!telefoneInicial}
      className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-4 mb-6 shadow-sm"
    >
      <summary className="cursor-pointer font-semibold text-neutral-800 dark:text-neutral-100 select-none">
        Nova assinatura
      </summary>
      <form ref={formRef} action={formAction} className="mt-4">
        <div className="flex flex-wrap items-end gap-3 mb-1">
          <div>
            <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Telefone</label>
            <input
              name="telefone"
              required
              placeholder="11999999999"
              value={telefone}
              onChange={(e) => setTelefone(e.target.value)}
              className="rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 px-3 py-2 text-sm w-40"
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
                setClienteEncontrado(false);
              }}
              onFocus={() => setSugestoesAbertas(true)}
              onBlur={() => setTimeout(() => setSugestoesAbertas(false), 150)}
              className="rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 px-3 py-2 text-sm w-48"
            />
            {buscaSugestoesAtiva && sugestoes.length > 0 && (
              <div className="absolute z-10 mt-1 w-56 bg-white dark:bg-black/90 border border-black/5 dark:border-white/10 rounded-lg shadow-lg overflow-hidden">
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
            <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Plano</label>
            <select
              name="planoId"
              required
              defaultValue=""
              className="rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 px-3 py-2 text-sm"
            >
              <option value="" disabled>
                Escolha
              </option>
              {planos.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nome} — {formatarReais(p.precoCentavos)}/mês
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Dia de vencimento</label>
            <input
              name="diaVencimento"
              type="number"
              min={1}
              max={31}
              defaultValue={5}
              required
              className="rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 px-3 py-2 text-sm w-20"
            />
          </div>
          <div>
            <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Vendido por (opcional)</label>
            <select
              name="barbeiroId"
              defaultValue=""
              className="rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 px-3 py-2 text-sm"
            >
              <option value="">Sem vendedor</option>
              {barbeiros.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.nome}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Já foi pago? Em que dia (opcional)</label>
            <input
              name="dataPagamento"
              type="date"
              className="rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 px-3 py-2 text-sm"
            />
          </div>
        </div>

        {clienteEncontrado && telefoneValido && (
          <p className="text-orange-600 dark:text-[var(--dourado)] text-xs mb-3">Cliente já cadastrado — nome preenchido automaticamente.</p>
        )}
        {telefoneNaoEncontrado && !(clienteEncontrado && telefoneValido) && (
          <p className="text-green-600 dark:text-green-400 text-xs mb-3">
            Esse telefone ainda não está cadastrado — ao criar a assinatura, um cliente novo será cadastrado com esse
            número e o nome que você informar.
          </p>
        )}

        {estado.erro && <p className="text-red-600 text-sm mb-3">{estado.erro}</p>}

        <button
          type="submit"
          disabled={pendente}
          style={{ backgroundImage: "linear-gradient(to right, var(--dourado), var(--dourado-claro))" }}
          className="rounded-lg disabled:opacity-60 text-[var(--dourado-contraste)] font-semibold px-4 py-2 text-sm"
        >
          {pendente ? "Criando..." : "Criar assinatura"}
        </button>
      </form>
    </details>
  );
}
