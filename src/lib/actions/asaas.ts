"use server";

import { randomBytes } from "crypto";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { normalizarTelefone } from "@/lib/format";

function baseUrlAsaas(ambiente: string | null) {
  return ambiente === "PRODUCAO" ? "https://api.asaas.com/v3" : "https://sandbox.asaas.com/api/v3";
}

// Dois telefones "batem" se um termina com o outro (ignorando tudo que não é dígito) — cobre
// diferenças de formatação (com/sem +55, com/sem o 0 de DDD) entre o que está cadastrado aqui e
// o que está cadastrado no Asaas, sem comparar strings curtas demais que dariam falso positivo.
function telefonesBatem(a: string | null, b: string | null): boolean {
  if (!a || !b) return false;
  const da = normalizarTelefone(a);
  const db = normalizarTelefone(b);
  if (da.length < 8 || db.length < 8) return false;
  return da.endsWith(db) || db.endsWith(da);
}

type AsaasCustomer = { id: string; name: string; phone: string | null; mobilePhone: string | null };
type AsaasSubscription = { id: string; customer: string; value: number; status: string };

// Traduz o código http (quando dá pra saber) numa dica mais específica do que só "deu erro" — pra
// não precisar adivinhar o motivo sem acesso aos logs do servidor.
function mensagemErroAsaas(e: unknown): string {
  const match = e instanceof Error ? e.message.match(/^asaas_http_(\d+)$/) : null;
  const status = match ? match[1] : null;
  if (status === "401" || status === "403") return "código 401/403 — a chave de API não foi aceita";
  if (status === "404") return "código 404 — endereço não encontrado";
  if (status) return `código ${status}`;
  return "falha de conexão";
}

async function chamarAsaas<T>(apiKey: string, ambiente: string | null, path: string): Promise<T> {
  const resposta = await fetch(`${baseUrlAsaas(ambiente)}${path}`, {
    headers: { access_token: apiKey },
  });
  if (!resposta.ok) {
    const corpo = await resposta.text().catch(() => "");
    // Mensagem detalhada (status + corpo da resposta do Asaas) pra conseguir diagnosticar sem
    // precisar adivinhar — fica só no log do servidor, a tela mostra uma versão resumida.
    console.error(`[asaas] ${resposta.status} em ${path}: ${corpo.slice(0, 500)}`);
    throw new Error(`asaas_http_${resposta.status}`);
  }
  return resposta.json() as Promise<T>;
}

async function listarAssinaturasAtivasAsaas(apiKey: string, ambiente: string | null): Promise<AsaasSubscription[]> {
  const todas: AsaasSubscription[] = [];
  let offset = 0;
  const limite = 100;
  for (let pagina = 0; pagina < 50; pagina++) {
    const resposta = await chamarAsaas<{ data: AsaasSubscription[]; hasMore: boolean }>(
      apiKey,
      ambiente,
      `/subscriptions?status=ACTIVE&offset=${offset}&limit=${limite}`
    );
    todas.push(...resposta.data);
    if (!resposta.hasMore) break;
    offset += limite;
  }
  return todas;
}

// Busca os clientes em grupos pequenos (concorrência limitada) pra não martelar a API do Asaas de
// uma vez só numa barbearia com muitos assinantes.
async function buscarClientesAsaas(
  apiKey: string,
  ambiente: string | null,
  customerIds: string[]
): Promise<Map<string, AsaasCustomer>> {
  const mapa = new Map<string, AsaasCustomer>();
  const tamanhoLote = 5;
  for (let i = 0; i < customerIds.length; i += tamanhoLote) {
    const lote = customerIds.slice(i, i + tamanhoLote);
    const resultados = await Promise.all(lote.map((id) => chamarAsaas<AsaasCustomer>(apiKey, ambiente, `/customers/${id}`)));
    resultados.forEach((c) => mapa.set(c.id, c));
  }
  return mapa;
}

export type CandidatoImportacaoAsaas = {
  asaasSubscriptionId: string;
  asaasCustomerId: string;
  asaasCustomerNome: string;
  asaasCustomerTelefone: string | null;
  valorCentavos: number;
  clienteEncontradoId: string | null;
  clienteEncontradoNome: string | null;
  assinaturaLocalId: string | null;
  assinaturaLocalPlanoNome: string | null;
};

export type BuscarCandidatosImportacaoAsaasResult = { erro?: string; candidatos?: CandidatoImportacaoAsaas[] };

// Lê (só leitura, não muda nada lá no Asaas) as assinaturas ativas de lá e tenta casar cada uma
// com um cliente/assinatura já cadastrados aqui, pra depois o admin confirmar linha por linha em
// vez do sistema vincular tudo sozinho sem revisão.
export async function buscarCandidatosImportacaoAsaas(): Promise<BuscarCandidatosImportacaoAsaasResult> {
  const session = await requireSession(["ADMIN"]);

  const barbearia = await prisma.barbearia.findUnique({
    where: { id: session.barbeariaId },
    select: { asaasApiKey: true, asaasAmbiente: true },
  });
  if (!barbearia?.asaasApiKey) {
    return { erro: "Configure a chave de API do Asaas em Integração Asaas antes de importar." };
  }

  let assinaturasAsaas: AsaasSubscription[];
  try {
    assinaturasAsaas = await listarAssinaturasAtivasAsaas(barbearia.asaasApiKey, barbearia.asaasAmbiente);
  } catch (e) {
    return { erro: `Não consegui buscar as assinaturas no Asaas (${mensagemErroAsaas(e)}). Confira a chave de API e tente de novo.` };
  }

  const jaVinculadosIds = new Set(
    (
      await prisma.assinatura.findMany({
        where: { barbeariaId: session.barbeariaId, asaasSubscriptionId: { not: null } },
        select: { asaasSubscriptionId: true },
      })
    ).map((a) => a.asaasSubscriptionId)
  );
  const pendentes = assinaturasAsaas.filter((a) => !jaVinculadosIds.has(a.id));
  if (pendentes.length === 0) return { candidatos: [] };

  let clientesAsaas: Map<string, AsaasCustomer>;
  try {
    clientesAsaas = await buscarClientesAsaas(
      barbearia.asaasApiKey,
      barbearia.asaasAmbiente,
      [...new Set(pendentes.map((a) => a.customer))]
    );
  } catch (e) {
    return { erro: `Não consegui buscar os dados dos clientes no Asaas (${mensagemErroAsaas(e)}). Tenta de novo em alguns instantes.` };
  }

  const [clientesLocais, assinaturasLocaisSemVinculo] = await Promise.all([
    prisma.cliente.findMany({ where: { barbeariaId: session.barbeariaId } }),
    prisma.assinatura.findMany({
      where: { barbeariaId: session.barbeariaId, asaasSubscriptionId: null },
      include: { plano: true },
      orderBy: { criadoEm: "desc" },
    }),
  ]);

  const candidatos: CandidatoImportacaoAsaas[] = pendentes.map((sub) => {
    const clienteAsaas = clientesAsaas.get(sub.customer);

    const clienteLocal =
      clientesLocais.find((c) => c.asaasCustomerId === sub.customer) ??
      clientesLocais.find(
        (c) => telefonesBatem(c.telefone, clienteAsaas?.phone ?? null) || telefonesBatem(c.telefone, clienteAsaas?.mobilePhone ?? null)
      ) ??
      null;

    const assinaturaLocal = clienteLocal
      ? (assinaturasLocaisSemVinculo.find((a) => a.clienteId === clienteLocal.id) ?? null)
      : null;

    return {
      asaasSubscriptionId: sub.id,
      asaasCustomerId: sub.customer,
      asaasCustomerNome: clienteAsaas?.name ?? "—",
      asaasCustomerTelefone: clienteAsaas?.mobilePhone ?? clienteAsaas?.phone ?? null,
      valorCentavos: Math.round(sub.value * 100),
      clienteEncontradoId: clienteLocal?.id ?? null,
      clienteEncontradoNome: clienteLocal?.nome ?? null,
      assinaturaLocalId: assinaturaLocal?.id ?? null,
      assinaturaLocalPlanoNome: assinaturaLocal?.plano.nome ?? null,
    };
  });

  return { candidatos };
}

export type ConfirmarCandidatoImportacaoAsaasState = { erro?: string; sucesso?: boolean };

// Confirma o vínculo de UMA linha revisada pelo admin — nunca em lote sem revisão, pra não
// liberar/bloquear o cliente errado por causa de um telefone parecido.
export async function confirmarCandidatoImportacaoAsaas(
  clienteId: string,
  assinaturaId: string,
  asaasCustomerId: string,
  asaasSubscriptionId: string
): Promise<ConfirmarCandidatoImportacaoAsaasState> {
  const session = await requireSession(["ADMIN"]);

  const assinatura = await prisma.assinatura.findFirst({
    where: { id: assinaturaId, barbeariaId: session.barbeariaId, clienteId },
  });
  if (!assinatura) return { erro: "Assinatura não encontrada." };

  try {
    await prisma.$transaction([
      prisma.cliente.update({ where: { id: clienteId }, data: { asaasCustomerId } }),
      prisma.assinatura.update({ where: { id: assinaturaId }, data: { asaasSubscriptionId } }),
    ]);
  } catch {
    return { erro: "Esse cliente ou essa assinatura já está vinculado a outro ID do Asaas." };
  }

  revalidatePath("/admin/assinaturas");
  revalidatePath("/admin/assinaturas/inadimplentes");
  revalidatePath("/admin/assinaturas/canceladas");
  revalidatePath("/admin/integracoes/asaas/importar");
  return { sucesso: true };
}

export type ConfigAsaasState = { erro?: string; sucesso?: boolean };

export async function salvarConfigAsaas(_prevState: ConfigAsaasState, formData: FormData): Promise<ConfigAsaasState> {
  const session = await requireSession(["ADMIN"]);

  const ambiente = String(formData.get("ambiente") ?? "SANDBOX");
  if (ambiente !== "SANDBOX" && ambiente !== "PRODUCAO") return { erro: "Ambiente inválido." };

  const apiKey = String(formData.get("apiKey") ?? "").trim();

  const barbearia = await prisma.barbearia.findUnique({
    where: { id: session.barbeariaId },
    select: { asaasWebhookToken: true },
  });

  await prisma.barbearia.update({
    where: { id: session.barbeariaId },
    data: {
      asaasAmbiente: ambiente,
      // Campo de senha vazio = "não mudar" (nunca mostramos a chave salva de volta na tela).
      ...(apiKey ? { asaasApiKey: apiKey } : {}),
      ...(barbearia?.asaasWebhookToken ? {} : { asaasWebhookToken: randomBytes(24).toString("hex") }),
    },
  });

  revalidatePath("/admin/integracoes/asaas");
  return { sucesso: true };
}

export async function gerarNovoTokenWebhookAsaas() {
  const session = await requireSession(["ADMIN"]);
  await prisma.barbearia.update({
    where: { id: session.barbeariaId },
    data: { asaasWebhookToken: randomBytes(24).toString("hex") },
  });
  revalidatePath("/admin/integracoes/asaas");
}

export type VincularAssinaturaAsaasState = { erro?: string; sucesso?: boolean };

export async function vincularAssinaturaAsaas(
  assinaturaId: string,
  _prevState: VincularAssinaturaAsaasState,
  formData: FormData
): Promise<VincularAssinaturaAsaasState> {
  const session = await requireSession(["ADMIN"]);

  const asaasSubscriptionId = String(formData.get("asaasSubscriptionId") ?? "").trim() || null;

  const assinatura = await prisma.assinatura.findFirst({
    where: { id: assinaturaId, barbeariaId: session.barbeariaId },
  });
  if (!assinatura) return { erro: "Assinatura não encontrada." };

  try {
    await prisma.assinatura.update({ where: { id: assinaturaId }, data: { asaasSubscriptionId } });
  } catch {
    return { erro: "Esse ID já está vinculado a outra assinatura." };
  }

  revalidatePath("/admin/assinaturas");
  revalidatePath("/admin/assinaturas/inadimplentes");
  revalidatePath("/admin/assinaturas/canceladas");
  return { sucesso: true };
}
