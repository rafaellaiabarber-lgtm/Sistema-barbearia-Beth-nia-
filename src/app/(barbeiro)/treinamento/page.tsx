import { GraduationCap } from "lucide-react";
import { requireSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { urlEmbedVideo } from "@/lib/treinamento";
import { TituloSecao } from "../../admin/ui/section-heading";

export default async function TreinamentoPage() {
  const session = await requireSession(["ADMIN", "BARBEIRO"]);

  const materiais = await prisma.materialTreinamento.findMany({
    where: { barbeariaId: session.barbeariaId },
    orderBy: { ordem: "asc" },
  });

  return (
    <div className="p-4 md:p-8">
      <TituloSecao
        icon={GraduationCap}
        titulo="Treinamento"
        subtitulo="Cronograma, POP e vídeo-aulas da barbearia."
        brilho
      />

      <div className="space-y-4">
        {materiais.map((m) => (
          <div
            key={m.id}
            className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-4 shadow-sm"
          >
            <p className="font-semibold mb-2">{m.titulo}</p>
            {m.tipo === "TEXTO" && (
              <p className="text-neutral-600 dark:text-neutral-300 text-sm whitespace-pre-wrap">{m.conteudo}</p>
            )}
            {m.tipo === "LINK" && (
              <a
                href={m.conteudo}
                target="_blank"
                rel="noopener noreferrer"
                className="text-orange-600 dark:text-[var(--dourado)] hover:underline text-sm"
              >
                Abrir material →
              </a>
            )}
            {m.tipo === "ARQUIVO" && (
              <a
                href={m.conteudo}
                target="_blank"
                rel="noopener noreferrer"
                className="text-orange-600 dark:text-[var(--dourado)] hover:underline text-sm"
              >
                Baixar arquivo →
              </a>
            )}
            {m.tipo === "VIDEO" &&
              (urlEmbedVideo(m.conteudo) ? (
                <div className="aspect-video w-full max-w-xl">
                  <iframe
                    src={urlEmbedVideo(m.conteudo)!}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="w-full h-full rounded-lg"
                  />
                </div>
              ) : (
                <a
                  href={m.conteudo}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-orange-600 dark:text-[var(--dourado)] hover:underline text-sm"
                >
                  Assistir vídeo →
                </a>
              ))}
          </div>
        ))}
        {materiais.length === 0 && (
          <p className="text-neutral-400 dark:text-neutral-500">Nenhum material de treinamento por aqui ainda.</p>
        )}
      </div>
    </div>
  );
}
