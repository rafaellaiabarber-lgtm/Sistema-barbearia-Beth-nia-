"use client";

import { useId, useMemo, useState } from "react";
import { Lock } from "lucide-react";
import { formatarReais, reaisParaCentavos } from "@/lib/format";

function paraNumero(valor: string): number {
  const normalizado = valor.replace(",", ".");
  const numero = Number.parseFloat(normalizado);
  return Number.isNaN(numero) || numero < 0 ? 0 : numero;
}

// Totais agregados (faturamento, comissão, lucro) são exibidos em reais fechados, sem centavos —
// só os valores por cliente/plano (ticket médio, preço do plano) mostram centavos.
function formatarReaisFechado(centavos: number): string {
  return (centavos / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: 0,
  });
}

type Etapa = "capacidade" | "numeros" | "diagnostico" | "plano" | "comparativo";
const ETAPAS: { chave: Etapa; numero: number; label: string }[] = [
  { chave: "capacidade", numero: 1, label: "Capacidade" },
  { chave: "numeros", numero: 2, label: "Números" },
  { chave: "diagnostico", numero: 3, label: "Diagnóstico" },
  { chave: "plano", numero: 4, label: "Plano" },
  { chave: "comparativo", numero: 5, label: "Comparativo" },
];

type ChavePlano = "corte" | "barba" | "combo";
const UNIDADES_INCLUIDAS: Record<ChavePlano, number> = { corte: 2, barba: 3, combo: 2 };
const DESCONTO_UAU: Record<ChavePlano, number> = { corte: 20, barba: 25, combo: 20 };
const PUBLICO_PLANO: Record<ChavePlano, number> = { barba: 0.1, corte: 0.5, combo: 0.4 };
const TEMPOS_POR_ASSINANTE: Record<ChavePlano, number> = { corte: 2, barba: 3, combo: 4 };
const LABEL_PLANO: Record<ChavePlano, string> = { corte: "Assinatura Corte", barba: "Assinatura Barba", combo: "Assinatura Corte + Barba" };
const CHAVES_PLANO: ChavePlano[] = ["corte", "barba", "combo"];
const POSICOES = ["MUITO", "UAU", "LIMITE", "BAIXO"] as const;
const CONVERSAO_POR_POSICAO = [45, 30.4, 18, 8];
const OFFSET_DESCONTO_POR_POSICAO = [15, 0, -10, -20];

function descontoDaPosicao(uau: number, posicao: number): number {
  return Math.min(60, Math.max(0, uau + OFFSET_DESCONTO_POR_POSICAO[posicao]));
}

function Campo({
  label,
  value,
  onChange,
  prefixo,
  sufixo,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  prefixo?: string;
  sufixo?: string;
  placeholder?: string;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="block text-sm text-neutral-600 dark:text-neutral-300 mb-1">
        {label}
      </label>
      <div className="flex items-center rounded-lg border border-neutral-300 dark:border-white/10 bg-white dark:bg-black/30 overflow-hidden">
        {prefixo && <span className="pl-3 text-neutral-400 dark:text-neutral-500 text-sm">{prefixo}</span>}
        <input
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          inputMode="decimal"
          className="w-full px-3 py-2.5 text-sm bg-transparent outline-none"
        />
        {sufixo && <span className="pr-3 text-neutral-400 dark:text-neutral-500 text-sm">{sufixo}</span>}
      </div>
    </div>
  );
}

export function SimuladorWizard({
  precoCorteInicial,
  precoBarbaInicial,
  precoComboInicial,
  profissionaisInicial,
}: {
  precoCorteInicial: string;
  precoBarbaInicial: string;
  precoComboInicial: string;
  profissionaisInicial: string;
}) {
  const [etapa, setEtapa] = useState<Etapa>("capacidade");

  // 1. Capacidade produtiva
  const [comissaoMedia, setComissaoMedia] = useState("45");
  const [diasTrabalhados, setDiasTrabalhados] = useState("26");
  const [horasUteis, setHorasUteis] = useState("9");
  const [profissionais, setProfissionais] = useState(profissionaisInicial);
  const [duracaoMedia, setDuracaoMedia] = useState("30");

  // 2. Preços e números
  const [precoCorte, setPrecoCorte] = useState(precoCorteInicial);
  const [precoBarba, setPrecoBarba] = useState(precoBarbaInicial);
  const [precoBarbaTocado, setPrecoBarbaTocado] = useState(precoBarbaInicial !== "");
  const [precoCombo, setPrecoCombo] = useState(precoComboInicial);
  const [precoComboTocado, setPrecoComboTocado] = useState(precoComboInicial !== "");
  const [clientesDistintos2m, setClientesDistintos2m] = useState("");
  const [cortes2m, setCortes2m] = useState("");
  const [totalClientesAtivos, setTotalClientesAtivos] = useState("");
  const [qtdCorteMes, setQtdCorteMes] = useState("");
  const [qtdBarbaMes, setQtdBarbaMes] = useState("");
  const [qtdComboMes, setQtdComboMes] = useState("");

  function alterarPrecoCorte(v: string) {
    setPrecoCorte(v);
    const novoBarba = precoBarbaTocado ? precoBarba : v;
    if (!precoBarbaTocado) setPrecoBarba(v);
    if (!precoComboTocado) {
      setPrecoCombo((paraNumero(v) + paraNumero(novoBarba)).toFixed(2).replace(".", ","));
    }
  }

  // 4. Posição de cada plano na barra (0=MUITO, 1=UAU, 2=LIMITE, 3=BAIXO)
  const [posicao, setPosicao] = useState<Record<ChavePlano, number>>({ corte: 1, barba: 1, combo: 1 });

  const capacidadeServico = useMemo(() => {
    const dias = paraNumero(diasTrabalhados);
    const horas = paraNumero(horasUteis);
    const prof = paraNumero(profissionais);
    const duracao = paraNumero(duracaoMedia);
    if (duracao <= 0) return 0;
    return Math.round(dias * horas * prof * (60 / duracao));
  }, [diasTrabalhados, horasUteis, profissionais, duracaoMedia]);

  const precos: Record<ChavePlano, number> = {
    corte: reaisParaCentavos(precoCorte),
    barba: reaisParaCentavos(precoBarba),
    combo: reaisParaCentavos(precoCombo),
  };

  const quantidadesMes: Record<ChavePlano, number> = {
    corte: paraNumero(qtdCorteMes),
    barba: paraNumero(qtdBarbaMes),
    combo: paraNumero(qtdComboMes),
  };
  const totalAtendimentosMes = quantidadesMes.corte + quantidadesMes.barba + quantidadesMes.combo;

  const faturamentoMesCentavos =
    quantidadesMes.corte * precos.corte + quantidadesMes.barba * precos.barba + quantidadesMes.combo * precos.combo;

  const totalClientesAtivosNum = paraNumero(totalClientesAtivos);
  const ticketMedioCentavos = totalClientesAtivosNum > 0 ? Math.round(faturamentoMesCentavos / totalClientesAtivosNum) : 0;

  const clientesDistintos2mNum = paraNumero(clientesDistintos2m);
  const cortes2mNum = paraNumero(cortes2m);
  const frequenciaClienteCorte = clientesDistintos2mNum > 0 ? cortes2mNum / clientesDistintos2mNum / 2 : null;
  const periodoEntreCortesDias = frequenciaClienteCorte && frequenciaClienteCorte > 0 ? 30 / frequenciaClienteCorte : null;

  const ocupacaoAtualPercent = capacidadeServico > 0 ? (totalAtendimentosMes / capacidadeServico) * 100 : 0;

  // 4. Valores do plano
  const planoInfo = useMemo(() => {
    return CHAVES_PLANO.map((chave) => {
      const avulsoCentavos = UNIDADES_INCLUIDAS[chave] * precos[chave];
      const desconto = descontoDaPosicao(DESCONTO_UAU[chave], posicao[chave]);
      const finalCentavos = Math.round((avulsoCentavos * (1 - desconto / 100)) / 100) * 100;
      const conversaoPercent = CONVERSAO_POR_POSICAO[posicao[chave]];
      const assinantes = Math.round(totalClientesAtivosNum * PUBLICO_PLANO[chave] * (conversaoPercent / 100));
      return { chave, avulsoCentavos, desconto, finalCentavos, conversaoPercent, assinantes };
    });
    // precos.corte/barba/combo (não o objeto `precos` inteiro, recriado a cada render) é o que
    // realmente precisa invalidar o cálculo — por isso a lista abaixo, não o objeto.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [precos.corte, precos.barba, precos.combo, posicao, totalClientesAtivosNum]);

  const totalAssinantes = planoInfo.reduce((s, p) => s + p.assinantes, 0);
  const conversaoGeralPercent = totalClientesAtivosNum > 0 ? (totalAssinantes / totalClientesAtivosNum) * 100 : 0;
  const receitaAssinaturasCentavos = planoInfo.reduce((s, p) => s + p.assinantes * p.finalCentavos, 0);
  const ticketSoAssinaturaCentavos = totalAssinantes > 0 ? Math.round(receitaAssinaturasCentavos / totalAssinantes) : 0;
  const novoTicketMedioGeralCentavos = Math.round(
    ticketMedioCentavos * (1 - conversaoGeralPercent / 100) + ticketSoAssinaturaCentavos * (conversaoGeralPercent / 100)
  );

  // 5. Comparativo
  const novoFaturamentoCentavos = Math.round(
    faturamentoMesCentavos * (1 - conversaoGeralPercent / 100) + receitaAssinaturasCentavos
  );
  const comissaoMediaPercent = paraNumero(comissaoMedia);
  const comissaoSemCentavos = Math.round((faturamentoMesCentavos * comissaoMediaPercent) / 100);
  const comissaoComCentavos = Math.round((novoFaturamentoCentavos * comissaoMediaPercent) / 100);
  const lucroSemCentavos = faturamentoMesCentavos - comissaoSemCentavos;
  const lucroComCentavos = novoFaturamentoCentavos - comissaoComCentavos;

  const temposAssinantes = planoInfo.reduce((s, p) => s + p.assinantes * TEMPOS_POR_ASSINANTE[p.chave], 0);
  const atendimentosAvulsosRestantes = totalAtendimentosMes * (1 - conversaoGeralPercent / 100);
  const novaOcupacaoPercent =
    capacidadeServico > 0 ? ((atendimentosAvulsosRestantes + temposAssinantes) / capacidadeServico) * 100 : 0;

  const aMaisPorMesCentavos = novoFaturamentoCentavos - faturamentoMesCentavos;
  const aMaisPorAnoCentavos = aMaisPorMesCentavos * 12;

  const indiceEtapa = ETAPAS.findIndex((e) => e.chave === etapa);

  function irPara(chave: Etapa) {
    setEtapa(chave);
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6 overflow-x-auto">
        {ETAPAS.map((e, i) => (
          <div key={e.chave} className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => irPara(e.chave)}
              className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold shrink-0 ${
                i < indiceEtapa
                  ? "bg-green-600 text-white"
                  : i === indiceEtapa
                    ? "text-[var(--dourado-contraste)]"
                    : "bg-neutral-200 dark:bg-neutral-700 text-neutral-500 dark:text-neutral-400"
              }`}
              style={i === indiceEtapa ? { backgroundImage: "linear-gradient(to right, var(--dourado), var(--dourado-claro))" } : undefined}
            >
              {i < indiceEtapa ? "✓" : e.numero}
            </button>
            <span
              className={`ml-1.5 mr-3 text-xs font-medium ${
                i <= indiceEtapa ? "text-neutral-900 dark:text-white" : "text-neutral-400 dark:text-neutral-500"
              }`}
            >
              {e.label}
            </span>
            {i < ETAPAS.length - 1 && <span className="w-6 h-px bg-neutral-300 dark:bg-neutral-700 mr-3" />}
          </div>
        ))}
      </div>

      <div className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-5 shadow-sm">
        {etapa === "capacidade" && (
          <div>
            <h2 className="text-lg font-bold mb-1">1. Capacidade produtiva</h2>
            <p className="text-neutral-400 dark:text-neutral-500 text-sm mb-4">
              Quantos atendimentos sua equipe consegue fazer no mês.
            </p>
            <div className="space-y-3 max-w-sm">
              <Campo label="Comissão média paga (%)" value={comissaoMedia} onChange={setComissaoMedia} sufixo="%" />
              <Campo label="Dias trabalhados no mês" value={diasTrabalhados} onChange={setDiasTrabalhados} />
              <Campo label="Horas úteis do dia" value={horasUteis} onChange={setHorasUteis} />
              <Campo label="Quantidade de profissionais" value={profissionais} onChange={setProfissionais} />
              <Campo label="Duração média do serviço base (min)" value={duracaoMedia} onChange={setDuracaoMedia} />
            </div>
            <button
              type="button"
              onClick={() => irPara("numeros")}
              style={{ backgroundImage: "linear-gradient(to right, var(--dourado), var(--dourado-claro))" }}
              className="mt-5 w-full sm:w-auto rounded-xl text-[var(--dourado-contraste)] font-semibold px-6 py-3"
            >
              Próximo
            </button>
          </div>
        )}

        {etapa === "numeros" && (
          <div>
            <h2 className="text-lg font-bold mb-1">2. Preços dos serviços</h2>
            <p className="text-neutral-400 dark:text-neutral-500 text-sm mb-4">
              Preço atual avulso de cada serviço. Barba e Combo são sugeridos pelo preço do corte — ajuste se
              necessário.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
              <Campo label="Preço do corte" value={precoCorte} onChange={alterarPrecoCorte} prefixo="R$" />
              <Campo
                label="Preço da barba"
                value={precoBarba}
                onChange={(v) => {
                  setPrecoBarba(v);
                  setPrecoBarbaTocado(true);
                }}
                prefixo="R$"
              />
              <Campo
                label="Preço corte + barba"
                value={precoCombo}
                onChange={(v) => {
                  setPrecoCombo(v);
                  setPrecoComboTocado(true);
                }}
                prefixo="R$"
              />
            </div>

            <div className="pt-4 border-t border-black/5 dark:border-white/10">
              <h3 className="font-semibold mb-1">Seus números</h3>
              <p className="text-neutral-400 dark:text-neutral-500 text-xs mb-3">
                Dados dos seus relatórios. Servem para medir ocupação, ticket e frequência.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3">
                <Campo
                  label="Clientes distintos de cortes (últimos 2 meses)"
                  value={clientesDistintos2m}
                  onChange={setClientesDistintos2m}
                />
                <Campo label="Quantidade de cortes (últimos 2 meses)" value={cortes2m} onChange={setCortes2m} />
                <Campo label="Total de clientes ativos" value={totalClientesAtivos} onChange={setTotalClientesAtivos} />
              </div>
              <p className="text-neutral-400 dark:text-neutral-500 text-xs mb-2">
                Quantidade de cada procedimento realizado no último mês.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
                <Campo label="Corte" value={qtdCorteMes} onChange={setQtdCorteMes} />
                <Campo label="Barba" value={qtdBarbaMes} onChange={setQtdBarbaMes} />
                <Campo label="Combo" value={qtdComboMes} onChange={setQtdComboMes} />
              </div>

              <div className="rounded-xl bg-neutral-50 dark:bg-white/5 p-4">
                <div className="flex items-center justify-between mb-1">
                  <p className="text-sm text-neutral-500 dark:text-neutral-400">Faturamento do último mês</p>
                  <span className="flex items-center gap-1 text-xs rounded-full bg-neutral-200 dark:bg-neutral-700 px-2 py-0.5 text-neutral-500 dark:text-neutral-400">
                    <Lock className="w-3 h-3" /> calculado
                  </span>
                </div>
                <p className="text-neutral-400 dark:text-neutral-500 text-xs mb-2">
                  Soma de cada procedimento multiplicado pelo valor do serviço.
                </p>
                <p className="text-3xl font-bold mb-2">{formatarReais(faturamentoMesCentavos)}</p>
                <div className="flex flex-wrap gap-2 text-xs text-neutral-500 dark:text-neutral-400">
                  <span className="rounded-full border border-neutral-300 dark:border-white/10 px-2.5 py-1">Corte {quantidadesMes.corte}</span>
                  <span className="rounded-full border border-neutral-300 dark:border-white/10 px-2.5 py-1">Barba {quantidadesMes.barba}</span>
                  <span className="rounded-full border border-neutral-300 dark:border-white/10 px-2.5 py-1">Combo {quantidadesMes.combo}</span>
                </div>
              </div>
            </div>

            <div className="flex gap-3 mt-5">
              <button
                type="button"
                onClick={() => irPara("diagnostico")}
                style={{ backgroundImage: "linear-gradient(to right, var(--dourado), var(--dourado-claro))" }}
                className="rounded-xl text-[var(--dourado-contraste)] font-semibold px-6 py-3"
              >
                Ver diagnóstico
              </button>
              <button type="button" onClick={() => irPara("capacidade")} className="rounded-xl px-6 py-3 text-neutral-500 dark:text-neutral-400">
                Voltar
              </button>
            </div>
          </div>
        )}

        {etapa === "diagnostico" && (
          <div>
            <h2 className="text-lg font-bold mb-1">3. Diagnóstico atual (sem assinatura)</h2>
            <p className="text-neutral-400 dark:text-neutral-500 text-sm mb-4">Como sua barbearia está hoje.</p>
            <div className="grid grid-cols-2 gap-3 mb-4">
              <div className="rounded-xl bg-neutral-50 dark:bg-white/5 p-4">
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-1">Capacidade de serviço</p>
                <p className="text-xl font-bold">{capacidadeServico}</p>
              </div>
              <div className="rounded-xl bg-neutral-50 dark:bg-white/5 p-4">
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-1">Ticket médio</p>
                <p className="text-xl font-bold">{formatarReais(ticketMedioCentavos)}</p>
              </div>
              <div className="rounded-xl bg-neutral-50 dark:bg-white/5 p-4">
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-1">Frequência cliente corte</p>
                <p className="text-xl font-bold">
                  {frequenciaClienteCorte ? `${frequenciaClienteCorte.toFixed(2).replace(".", ",")}×/mês` : "—"}
                </p>
              </div>
              <div className="rounded-xl bg-neutral-50 dark:bg-white/5 p-4">
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-1">Período entre cortes</p>
                <p className="text-xl font-bold">{periodoEntreCortesDias ? `${Math.round(periodoEntreCortesDias)} dias` : "—"}</p>
              </div>
            </div>
            <div className="flex rounded-xl overflow-hidden h-10 text-sm font-semibold">
              <div
                className="bg-green-600 text-white flex items-center justify-center"
                style={{ width: `${Math.min(100, Math.max(0, ocupacaoAtualPercent))}%` }}
              >
                Ocupação {ocupacaoAtualPercent.toFixed(1).replace(".", ",")}%
              </div>
              <div className="bg-neutral-300 dark:bg-neutral-700 text-neutral-700 dark:text-neutral-200 flex-1 flex items-center justify-center">
                Ocioso {(100 - ocupacaoAtualPercent).toFixed(1).replace(".", ",")}%
              </div>
            </div>
            <div className="flex gap-3 mt-5">
              <button
                type="button"
                onClick={() => irPara("plano")}
                style={{ backgroundImage: "linear-gradient(to right, var(--dourado), var(--dourado-claro))" }}
                className="rounded-xl text-[var(--dourado-contraste)] font-semibold px-6 py-3"
              >
                Montar o plano
              </button>
              <button type="button" onClick={() => irPara("numeros")} className="rounded-xl px-6 py-3 text-neutral-500 dark:text-neutral-400">
                Voltar
              </button>
            </div>
          </div>
        )}

        {etapa === "plano" && (
          <div>
            <h2 className="text-lg font-bold mb-1">4. Valores do plano</h2>
            <p className="text-neutral-400 dark:text-neutral-500 text-sm mb-4">
              Arraste a barra de cada plano. Esquerda = mais barato e mais &quot;uau&quot; (mais gente assina); direita
              = mais caro. Cliente volta a cada {periodoEntreCortesDias ? Math.round(periodoEntreCortesDias) : "—"} dias.
            </p>
            <div className="space-y-4">
              {planoInfo.map((p) => (
                <div key={p.chave} className="rounded-xl border border-black/5 dark:border-white/10 p-4">
                  <div className="flex items-center justify-between mb-1">
                    <div>
                      <p className="font-semibold">{LABEL_PLANO[p.chave]}</p>
                      <p className="text-xs text-neutral-400 dark:text-neutral-500">
                        Equivale a {UNIDADES_INCLUIDAS[p.chave]} {p.chave === "combo" ? "combos" : p.chave + "s"}/mês
                      </p>
                    </div>
                    <span className="text-xs rounded-full bg-orange-50 dark:bg-orange-950 text-orange-600 dark:text-[var(--dourado)] px-2 py-0.5 font-semibold">
                      {POSICOES[posicao[p.chave]]}
                    </span>
                  </div>
                  <div className="flex items-end justify-between mb-1">
                    <div>
                      <p className="text-2xl font-bold">
                        {formatarReais(p.finalCentavos)}
                        <span className="text-sm font-normal text-neutral-400 dark:text-neutral-500">/mês</span>
                      </p>
                      <p className="text-xs text-neutral-400 dark:text-neutral-500 line-through">
                        avulso {formatarReais(p.avulsoCentavos)}/mês
                      </p>
                    </div>
                    <span className="text-xs rounded-full bg-green-50 dark:bg-green-950 text-green-700 dark:text-green-400 px-2 py-0.5 font-semibold">
                      ↓{Math.round(p.desconto)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={3}
                    step={1}
                    value={posicao[p.chave]}
                    onChange={(e) => setPosicao((atual) => ({ ...atual, [p.chave]: Number(e.target.value) }))}
                    className="w-full accent-[var(--dourado)]"
                  />
                  <div className="flex justify-between text-[10px] text-neutral-400 dark:text-neutral-500 mt-0.5">
                    {POSICOES.map((label) => (
                      <span key={label}>{label}</span>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-4 rounded-xl bg-neutral-50 dark:bg-white/5 p-4 space-y-2">
              <div>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">Conversão estimada</p>
                <p className="text-xl font-bold">{conversaoGeralPercent.toFixed(1).replace(".", ",")}%</p>
                <p className="text-xs text-neutral-400 dark:text-neutral-500">
                  {totalAssinantes} de {totalClientesAtivosNum || 0} clientes assinam
                </p>
              </div>
              <div className="pt-2 border-t border-neutral-200 dark:border-neutral-700">
                <p className="text-xs text-neutral-500 dark:text-neutral-400">Ticket só da assinatura</p>
                <p className="font-bold">{formatarReais(ticketSoAssinaturaCentavos)}</p>
                <p className="text-xs text-neutral-400 dark:text-neutral-500">média ponderada dos planos</p>
              </div>
              <div className="pt-2 border-t border-neutral-200 dark:border-neutral-700">
                <p className="text-xs text-neutral-500 dark:text-neutral-400">Novo ticket médio geral</p>
                <p className="font-bold">
                  <span className="text-neutral-400 dark:text-neutral-500 line-through mr-1.5">
                    {formatarReais(ticketMedioCentavos)}
                  </span>
                  <span className="text-green-600">{formatarReais(novoTicketMedioGeralCentavos)}</span>
                </p>
              </div>
            </div>

            <div className="flex gap-3 mt-5">
              <button
                type="button"
                onClick={() => irPara("comparativo")}
                style={{ backgroundImage: "linear-gradient(to right, var(--dourado), var(--dourado-claro))" }}
                className="rounded-xl text-[var(--dourado-contraste)] font-semibold px-6 py-3"
              >
                Ver comparativo
              </button>
              <button type="button" onClick={() => irPara("diagnostico")} className="rounded-xl px-6 py-3 text-neutral-500 dark:text-neutral-400">
                Voltar
              </button>
            </div>
          </div>
        )}

        {etapa === "comparativo" && (
          <div>
            <h2 className="text-lg font-bold mb-1">5. Avulso → Assinatura</h2>
            <p className="text-neutral-400 dark:text-neutral-500 text-sm mb-4">
              O que muda na sua barbearia com o plano escolhido. Se ficou barato demais, volte e ajuste.
            </p>
            <div className="grid grid-cols-2 gap-3 mb-4">
              <div className="rounded-xl bg-neutral-50 dark:bg-white/5 p-4">
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-1">
                  Conversão de assinantes ({conversaoGeralPercent.toFixed(1).replace(".", ",")}%)
                </p>
                <p className="text-xl font-bold">{totalAssinantes} Subs.</p>
              </div>
              <div className="rounded-xl bg-neutral-50 dark:bg-white/5 p-4">
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-1">Novo faturamento</p>
                <p className="text-xl font-bold">{formatarReaisFechado(novoFaturamentoCentavos)}</p>
              </div>
              <div className="rounded-xl bg-neutral-50 dark:bg-white/5 p-4">
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-1">Novo ticket médio</p>
                <p className="text-xl font-bold">{formatarReais(novoTicketMedioGeralCentavos)}</p>
              </div>
              <div className="rounded-xl bg-neutral-50 dark:bg-white/5 p-4">
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-1">Comissão média/barbeiro</p>
                <p className="text-xl font-bold">
                  {formatarReaisFechado(paraNumero(profissionais) > 0 ? Math.round(comissaoComCentavos / paraNumero(profissionais)) : 0)}
                </p>
              </div>
            </div>

            <p className="font-semibold text-sm mb-1">Nova ocupação</p>
            <div className="flex rounded-xl overflow-hidden h-10 text-sm font-semibold mb-5">
              <div
                className="bg-green-600 text-white flex items-center justify-center"
                style={{ width: `${Math.min(100, Math.max(0, novaOcupacaoPercent))}%` }}
              >
                Ocupação {novaOcupacaoPercent.toFixed(1).replace(".", ",")}%
              </div>
              <div className="bg-neutral-300 dark:bg-neutral-700 text-neutral-700 dark:text-neutral-200 flex-1 flex items-center justify-center">
                Ocioso {(100 - novaOcupacaoPercent).toFixed(1).replace(".", ",")}%
              </div>
            </div>

            <p className="font-semibold mb-2">Comparativo</p>
            <div className="rounded-xl border border-black/5 dark:border-white/10 overflow-hidden mb-4">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-neutral-50 dark:bg-white/5 text-left text-neutral-500 dark:text-neutral-400">
                    <th className="px-3 py-2 font-medium">Indicador</th>
                    <th className="px-3 py-2 font-medium">Sem assinatura</th>
                    <th className="px-3 py-2 font-medium">Com assinatura</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ["Ocupação", `${ocupacaoAtualPercent.toFixed(1).replace(".", ",")}%`, `${novaOcupacaoPercent.toFixed(1).replace(".", ",")}%`],
                    ["Ocioso", `${(100 - ocupacaoAtualPercent).toFixed(1).replace(".", ",")}%`, `${(100 - novaOcupacaoPercent).toFixed(1).replace(".", ",")}%`],
                    ["Ticket médio", formatarReais(ticketMedioCentavos), formatarReais(novoTicketMedioGeralCentavos)],
                    ["Faturamento", formatarReaisFechado(faturamentoMesCentavos), formatarReaisFechado(novoFaturamentoCentavos)],
                    ["Total de comissão", formatarReaisFechado(comissaoSemCentavos), formatarReaisFechado(comissaoComCentavos)],
                    ["Lucro", formatarReaisFechado(lucroSemCentavos), formatarReaisFechado(lucroComCentavos)],
                  ].map(([label, sem, com]) => (
                    <tr key={label} className="border-t border-black/5 dark:border-white/10">
                      <td className="px-3 py-2 font-medium">{label}</td>
                      <td className="px-3 py-2">{sem}</td>
                      <td className="px-3 py-2 text-green-600 font-medium">{com}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
              <div className="rounded-xl bg-green-50 dark:bg-green-950 p-4">
                <p className="text-xs text-green-700 dark:text-green-400 mb-1">A mais por mês</p>
                <p className="text-lg font-bold text-green-700 dark:text-green-400">
                  {aMaisPorMesCentavos >= 0 ? "+" : ""}
                  {formatarReaisFechado(aMaisPorMesCentavos)}
                </p>
              </div>
              <div className="rounded-xl bg-green-50 dark:bg-green-950 p-4">
                <p className="text-xs text-green-700 dark:text-green-400 mb-1">A mais por ano</p>
                <p className="text-lg font-bold text-green-700 dark:text-green-400">
                  {aMaisPorAnoCentavos >= 0 ? "+" : ""}
                  {formatarReaisFechado(aMaisPorAnoCentavos)}
                </p>
              </div>
              <div className="rounded-xl bg-green-50 dark:bg-green-950 p-4">
                <p className="text-xs text-green-700 dark:text-green-400 mb-1">Ocupação</p>
                <p className="text-lg font-bold text-green-700 dark:text-green-400">
                  {(novaOcupacaoPercent - ocupacaoAtualPercent >= 0 ? "+" : "") +
                    (novaOcupacaoPercent - ocupacaoAtualPercent).toFixed(1).replace(".", ",")}
                  %
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-amber-50 dark:bg-amber-950 border border-amber-200 dark:border-amber-900 p-4 text-xs text-amber-800 dark:text-amber-200 space-y-1 mb-5">
              <p className="font-semibold">Suposições deste cálculo:</p>
              <p>
                Cada plano tem seu público: 10% dos clientes para barba, 50% corte, 40% combo. A conversão da barra de
                cada plano (MUITO → BAIXO) é aplicada só ao público dele.
              </p>
              <p>Consumo de capacidade por assinante: barba 3, corte 2, combo 4 tempos (combo = 2 tempos).</p>
              <p>Receita da assinatura é mensal fixa.</p>
            </div>

            <button
              type="button"
              onClick={() => irPara("plano")}
              className="w-full sm:w-auto rounded-xl border border-neutral-300 dark:border-white/10 px-6 py-3 text-neutral-600 dark:text-neutral-300 font-medium"
            >
              Ajustar preço
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
