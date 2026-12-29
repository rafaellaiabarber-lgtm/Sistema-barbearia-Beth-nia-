"use client";

import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import {
  buscarClientesPorNome,
  buscarAtendimentosDoCliente,
  type SugestaoCliente,
  type ComandaAtendimento,
} from "@/lib/actions/atendimentos";
import { comissaoServicos } from "@/lib/comissao";
import { formatarReais } from "@/lib/format";
import { EditarComissaoServico } from "../editar-comissao-servico";
import { Valor } from "../../valor";

export function BuscaComandas() {
  const [termo, setTermo] = useState("");
  const [sugestoes, setSugestoes] = useState<SugestaoCliente[]>([]);
  const [sugestoesAbertas, setSugestoesAbertas] = useState(false);
  const [clienteSelecionado, setClienteSelecionado] = useState<SugestaoCliente | null>(null);
  const [atendimentos, setAtendimentos] = useState<ComandaAtendimento[]>([]);
  const [carregando, setCarregando] = useState(false);

  const buscaAtiva = sugestoesAbertas && termo.trim().length >= 2;

  useEffect(() => {
    if (!buscaAtiva) return;
    let cancelado = false;
    const timer = setTimeout(async () => {
      const resultado = await buscarClientesPorNome(termo.trim());
      if (!cancelado) setSugestoes(resultado);
    }, 300);
    return () => {
      cancelado = true;
      clearTimeout(timer);
    };
  }, [termo, buscaAtiva]);

  async function carregarAtendimentos(telefone: string) {
    setCarregando(true);
    const resultado = await buscarAtendimentosDoCliente(telefone);
    setAtendimentos(resultado);
    setCarregando(false);
  }

  async function selecionarCliente(cliente: SugestaoCliente) {
    setClienteSelecionado(cliente);
    setTermo(cliente.nome);
    setSugestoes([]);
    setSugestoesAbertas(false);
    await carregarAtendimentos(cliente.telefone);
  }

  return (
    <div>
      <div className="relative max-w-sm mb-6">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400 dark:text-neutral-500" size={16} />
        <input
          value={termo}
          onChange={(e) => {
            setTermo(e.target.value);
            setSugestoesAbertas(true);
            setClienteSelecionado(null);
          }}
          onFocus={() => setSugestoesAbertas(true)}
          onBlur={() => setTimeout(() => setSugestoesAbertas(false), 150)}
          autoComplete="off"
          placeholder="Buscar cliente por nome..."
          className="w-full rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 focus:outline-none focus:ring-2 focus:ring-[var(--dourado)]/40 focus:border-[var(--dourado)]/60 pl-9 pr-3 py-2 text-sm"
        />
        {buscaAtiva && sugestoes.length > 0 && (
          <div className="absolute z-10 mt-1 w-full bg-white dark:bg-black/90 border border-black/5 dark:border-white/10 rounded-lg shadow-lg overflow-hidden">
            {sugestoes.map((s) => (
              <button
                type="button"
                key={s.telefone}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => selecionarCliente(s)}
                className="block w-full text-left px-3 py-2 text-sm hover:bg-orange-50 dark:hover:bg-orange-950"
              >
                <span className="block text-neutral-900 dark:text-white font-medium">{s.nome}</span>
                <span className="block text-neutral-400 dark:text-neutral-500 text-xs">{s.telefone}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {carregando && <p className="text-neutral-400 dark:text-neutral-500 text-sm">Buscando...</p>}

      {!carregando && clienteSelecionado && atendimentos.length === 0 && (
        <p className="text-neutral-400 dark:text-neutral-500 text-sm">
          {clienteSelecionado.nome} ainda não tem nenhum atendimento concluído.
        </p>
      )}

      {!carregando && atendimentos.length > 0 && (
        <div className="space-y-2">
          {atendimentos.map((a) => (
            <div
              key={a.id}
              className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-3 text-sm shadow-sm"
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <p className="text-neutral-400 dark:text-neutral-500">
                  {a.barbeiro?.nome ?? "—"} · {a.concluidoEm?.toLocaleString("pt-BR")}
                </p>
                <p className="text-orange-600 dark:text-[var(--dourado)] font-semibold shrink-0">
                  <Valor>{formatarReais(a.precoTotalCentavos)}</Valor>
                </p>
              </div>
              {a.cobertoPorAssinatura && (
                <p className="text-neutral-400 dark:text-neutral-500 text-xs mb-1">Coberto pela assinatura</p>
              )}
              <div className="space-y-1 pt-1 border-t border-black/5 dark:border-white/10">
                {a.servicos.map((s) => (
                  <div key={s.id} className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-neutral-600 dark:text-neutral-300 text-xs">
                      {s.nomeSnapshot} ·{" "}
                      <Valor>{formatarReais(s.precoCentavos)}</Valor>
                      {a.barbeiro && (
                        <>
                          {" "}
                          · comissão <Valor>{formatarReais(comissaoServicos([s], a.barbeiro.comissaoPercentual))}</Valor>
                        </>
                      )}
                    </span>
                    <EditarComissaoServico
                      atendimentoServicoId={s.id}
                      valorAtualCentavos={s.precoCentavos}
                      aoCorrigir={() => clienteSelecionado && carregarAtendimentos(clienteSelecionado.telefone)}
                    />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
