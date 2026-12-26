import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { processarEventoAsaasWebhook } from "@/lib/asaas-webhook";

export async function POST(request: NextRequest, { params }: { params: Promise<{ barbeariaSlug: string }> }) {
  const { barbeariaSlug } = await params;

  const barbearia = await prisma.barbearia.findUnique({
    where: { slug: barbeariaSlug },
    select: { id: true, asaasWebhookToken: true },
  });
  if (!barbearia) return NextResponse.json({ erro: "barbearia não encontrada" }, { status: 404 });

  const tokenRecebido = request.headers.get("asaas-access-token");
  if (!barbearia.asaasWebhookToken || tokenRecebido !== barbearia.asaasWebhookToken) {
    return NextResponse.json({ erro: "token inválido" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ erro: "corpo inválido" }, { status: 400 });
  }

  const resultado = await processarEventoAsaasWebhook(barbearia.id, body);
  return NextResponse.json({ recebido: true, ...resultado });
}
