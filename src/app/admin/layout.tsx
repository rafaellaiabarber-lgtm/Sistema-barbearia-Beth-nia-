import { requireSession } from "@/lib/session";
import { logout } from "@/lib/actions/auth";
import { obterConfiguracaoTotem } from "@/lib/actions/totem";
import { ehDonoPlataforma } from "@/lib/tenant";
import { prisma } from "@/lib/prisma";
import { MobileNav } from "./mobile-nav";
import { SidebarNav } from "./sidebar-nav";
import { gruposNav, type NavGrupo } from "./nav-links";
import { ThemeToggle } from "../theme-toggle";
import { ValoresToggle } from "../valores-toggle";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await requireSession(["ADMIN"]);
  const [configuracao, minhaBarbearia] = await Promise.all([
    obterConfiguracaoTotem(session.barbeariaId),
    prisma.barbearia.findUnique({ where: { id: session.barbeariaId }, select: { nome: true } }),
  ]);
  const logoUrl = configuracao?.logoMenuUrl ?? configuracao?.logoUrl ?? null;

  const souDono = await ehDonoPlataforma(session.barbeariaId);
  const grupos: NavGrupo[] = souDono
    ? [
        ...gruposNav,
        {
          titulo: "Plataforma",
          icone: "plataforma",
          links: [{ href: "/dono", label: "Barbearias cadastradas", icone: "plataforma" }],
        },
      ]
    : gruposNav;

  return (
    <div className="relative min-h-screen bg-neutral-50 dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 flex flex-col md:flex-row">
      <div className="hidden dark:block fixed -z-10 top-[-10%] right-[-5%] w-[32rem] h-[32rem] rounded-full bg-blue-700/10 blur-[110px] pointer-events-none" />
      <div className="hidden dark:block fixed -z-10 top-[30%] left-[20%] w-[28rem] h-[28rem] rounded-full bg-purple-700/10 blur-[110px] pointer-events-none" />
      <div className="hidden dark:block fixed -z-10 bottom-[-10%] right-[20%] w-[26rem] h-[26rem] rounded-full bg-amber-600/10 blur-[110px] pointer-events-none" />

      <MobileNav grupos={grupos} nome={session.nome} nomeBarbearia={minhaBarbearia?.nome ?? "Barbearia"} logoUrl={logoUrl} />

      <aside className="hidden md:flex w-64 shrink-0 relative overflow-hidden bg-gradient-to-b from-neutral-950 via-neutral-900 to-neutral-950 border-r border-white/[0.08] shadow-[4px_0_30px_-10px_rgba(0,0,0,0.6)] p-5 flex-col">
        <div className="absolute -z-10 -top-24 -left-16 w-64 h-64 rounded-full bg-gradient-to-br from-orange-500/25 to-amber-400/10 blur-3xl pointer-events-none" />
        <div className="absolute -z-10 bottom-0 -right-16 w-48 h-48 rounded-full bg-blue-600/10 blur-3xl pointer-events-none" />
        <div className="flex items-start justify-between mb-6 relative pb-4 border-b border-white/[0.07]">
          <div className="flex items-center gap-2.5 min-w-0">
            {logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logoUrl} alt="" className="h-10 w-auto max-w-10 rounded-lg object-contain shrink-0 ring-1 ring-white/10" />
            ) : (
              <span className="w-10 h-10 rounded-lg shrink-0 flex items-center justify-center font-extrabold text-white bg-gradient-to-br from-amber-400 to-orange-600 shadow-[0_4px_14px_-4px_rgba(234,88,12,0.6)]">
                {(minhaBarbearia?.nome ?? "B").charAt(0).toUpperCase()}
              </span>
            )}
            <div className="min-w-0">
              <p className="font-bold text-lg text-white truncate leading-tight">{minhaBarbearia?.nome ?? "Barbearia"}</p>
              <p className="text-orange-400 text-sm">Olá, {session.nome}</p>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <ValoresToggle className="text-orange-400 hover:text-white hover:bg-orange-500/10" />
            <ThemeToggle className="text-orange-400 hover:text-white hover:bg-orange-500/10" />
          </div>
        </div>

        <SidebarNav grupos={grupos} />

        <form action={logout} className="mt-4 pt-4 border-t border-white/[0.07]">
          <button className="text-orange-400 hover:text-white text-sm transition-colors">Sair</button>
        </form>
      </aside>

      <main className="flex-1 min-w-0 p-4 md:p-8">{children}</main>
    </div>
  );
}
