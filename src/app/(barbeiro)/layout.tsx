import Link from "next/link";
import { requireSession } from "@/lib/session";
import { logout } from "@/lib/actions/auth";
import { obterConfiguracaoTotem } from "@/lib/actions/totem";
import { prisma } from "@/lib/prisma";
import { ThemeToggle } from "../theme-toggle";
import { ValoresToggle } from "../valores-toggle";
import { BarbeiroSidebarNav } from "./sidebar-nav";
import { BarbeiroMobileNav } from "./mobile-nav";
import { barbeiroNavLinks } from "./nav-links";
import { NotificacoesSino } from "./notificacoes-sino";

export default async function FilaLayout({ children }: { children: React.ReactNode }) {
  const session = await requireSession(["ADMIN", "BARBEIRO"]);
  const [configuracao, minhaBarbearia, notificacoes] = await Promise.all([
    obterConfiguracaoTotem(session.barbeariaId),
    prisma.barbearia.findUnique({ where: { id: session.barbeariaId }, select: { nome: true, modoOperacao: true } }),
    session.barbeiroId
      ? prisma.notificacaoBarbeiro.findMany({
          where: { barbeariaId: session.barbeariaId, barbeiroId: session.barbeiroId },
          orderBy: { criadaEm: "desc" },
          take: 20,
        })
      : Promise.resolve([]),
  ]);
  const logoUrl = configuracao?.logoMenuUrl ?? configuracao?.logoUrl ?? null;
  const links = barbeiroNavLinks(minhaBarbearia?.modoOperacao ?? "ORDEM_CHEGADA");

  return (
    <div className="relative min-h-screen bg-neutral-50 dark:bg-[var(--bg-principal)] text-neutral-900 dark:text-neutral-100 flex flex-col md:flex-row">
      {/* Arco de luz dourado no topo — horizonte eclipsado */}
      <div
        className="hidden dark:block fixed -z-10 inset-x-0 top-0 h-[32rem] bg-no-repeat pointer-events-none"
        style={{
          backgroundImage: "url(/img/arco-dourado.webp)",
          backgroundSize: "cover",
          backgroundPosition: "top center",
          maskImage: "linear-gradient(to bottom, black 0%, black 78%, transparent 100%)",
          WebkitMaskImage: "linear-gradient(to bottom, black 0%, black 78%, transparent 100%)",
        }}
      />
      <div className="hidden dark:block fixed -z-10 top-32 right-[-5%] w-[32rem] h-[32rem] rounded-full bg-[var(--azul-eletrico)]/[0.07] blur-[110px] pointer-events-none" />
      <div className="hidden dark:block fixed -z-10 top-[38%] left-[20%] w-[28rem] h-[28rem] rounded-full bg-[var(--roxo-premium)]/[0.07] blur-[110px] pointer-events-none" />
      <div className="hidden dark:block fixed -z-10 top-[55%] right-[8%] w-[24rem] h-[24rem] rounded-full bg-[var(--verde-esmeralda)]/[0.07] blur-[110px] pointer-events-none" />
      <div
        className="hidden dark:block fixed -z-10 inset-x-0 bottom-0 h-[20rem] pointer-events-none"
        style={{
          backgroundImage:
            "radial-gradient(ellipse 50% 100% at 85% 100%, color-mix(in srgb, var(--dourado) 20%, transparent), transparent 70%), radial-gradient(ellipse 40% 90% at 10% 100%, color-mix(in srgb, var(--dourado) 14%, transparent), transparent 65%)",
        }}
      />

      <BarbeiroMobileNav
        links={links}
        nome={session.nome}
        nomeBarbearia={minhaBarbearia?.nome ?? "Barbearia"}
        mostrarPainelAdmin={session.role === "ADMIN"}
        logoUrl={logoUrl}
        notificacoes={notificacoes}
      />

      <aside className="hidden md:flex w-64 shrink-0 relative overflow-hidden dark:bg-[var(--bg-principal)] bg-gradient-to-b from-neutral-950 via-neutral-900 to-neutral-950 border-r border-white/[0.08] shadow-[4px_0_30px_-10px_rgba(0,0,0,0.6)] p-5 flex-col">
        <div className="absolute -z-10 -top-24 -left-16 w-64 h-64 rounded-full bg-[var(--dourado)]/20 blur-3xl pointer-events-none" />
        <div className="absolute -z-10 bottom-0 -right-16 w-48 h-48 rounded-full bg-[var(--azul-eletrico)]/10 blur-3xl pointer-events-none" />
        <div className="flex items-start justify-between mb-6 relative pb-4 border-b border-white/[0.07]">
          <div className="flex items-center gap-2.5 min-w-0">
            {logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logoUrl} alt="" className="h-10 w-auto max-w-10 rounded-lg object-contain shrink-0 ring-1 ring-white/10" />
            ) : (
              <span
                className="w-10 h-10 rounded-lg shrink-0 flex items-center justify-center font-extrabold text-[var(--dourado-contraste)] shadow-[0_4px_14px_-4px_rgba(255,185,40,0.55)]"
                style={{ backgroundImage: "linear-gradient(145deg, var(--dourado-claro), var(--dourado))" }}
              >
                {(minhaBarbearia?.nome ?? "B").charAt(0).toUpperCase()}
              </span>
            )}
            <div className="min-w-0">
              <p className="font-bold text-lg text-white truncate leading-tight">{minhaBarbearia?.nome ?? "Barbearia"}</p>
              <p className="text-orange-400 text-sm">Olá, {session.nome}</p>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <NotificacoesSino notificacoes={notificacoes} className="text-orange-400 hover:text-white hover:bg-orange-500/10" />
            <ValoresToggle className="text-orange-400 hover:text-white hover:bg-orange-500/10" />
            <ThemeToggle className="text-orange-400 hover:text-white hover:bg-orange-500/10" />
          </div>
        </div>

        <BarbeiroSidebarNav links={links} />

        <div className="flex-1" />

        {session.role === "ADMIN" && (
          <Link href="/admin" className="text-orange-400 hover:text-[var(--dourado)] text-sm mb-3">
            Painel admin
          </Link>
        )}
        <form action={logout} className="pt-4 border-t border-white/[0.07]">
          <button className="text-orange-400 hover:text-white text-sm transition-colors">Sair</button>
        </form>
      </aside>

      <main className="flex-1 min-w-0">{children}</main>
    </div>
  );
}
