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
    <div className="relative min-h-screen bg-neutral-50 dark:bg-[var(--bg-principal)] text-neutral-900 dark:text-neutral-100 flex flex-col md:flex-row">
      {/* Iluminação ambiente do fundo — camadas de gradiente, sem imagem estática */}
      <div
        className="hidden dark:block fixed -z-10 inset-x-0 top-0 h-[34rem] pointer-events-none"
        style={{
          backgroundImage:
            "radial-gradient(ellipse 65% 100% at 75% 0%, color-mix(in srgb, var(--dourado) 28%, transparent), transparent 70%), radial-gradient(ellipse 45% 70% at 15% 0%, color-mix(in srgb, var(--dourado-claro) 16%, transparent), transparent 65%)",
        }}
      />
      {/* faixa de luz dourada atravessando a região superior, como um reflexo metálico */}
      <div
        className="hidden dark:block fixed -z-10 inset-x-0 top-0 h-56 pointer-events-none"
        style={{
          backgroundImage:
            "linear-gradient(115deg, transparent 0%, transparent 35%, color-mix(in srgb, var(--dourado) 14%, transparent) 50%, color-mix(in srgb, var(--dourado-claro) 22%, transparent) 58%, color-mix(in srgb, var(--dourado) 14%, transparent) 66%, transparent 80%, transparent 100%)",
        }}
      />
      <div className="hidden dark:block fixed -z-10 top-[-10%] right-[-5%] w-[32rem] h-[32rem] rounded-full bg-[var(--azul-eletrico)]/[0.08] blur-[110px] pointer-events-none" />
      <div className="hidden dark:block fixed -z-10 top-[30%] left-[20%] w-[28rem] h-[28rem] rounded-full bg-[var(--roxo-premium)]/[0.07] blur-[110px] pointer-events-none" />
      <div className="hidden dark:block fixed -z-10 top-[55%] right-[8%] w-[24rem] h-[24rem] rounded-full bg-[var(--verde-esmeralda)]/[0.07] blur-[110px] pointer-events-none" />
      <div
        className="hidden dark:block fixed -z-10 inset-x-0 bottom-0 h-[20rem] pointer-events-none"
        style={{
          backgroundImage:
            "radial-gradient(ellipse 50% 100% at 85% 100%, color-mix(in srgb, var(--dourado) 20%, transparent), transparent 70%), radial-gradient(ellipse 40% 90% at 10% 100%, color-mix(in srgb, var(--dourado) 14%, transparent), transparent 65%)",
        }}
      />

      <MobileNav grupos={grupos} nome={session.nome} nomeBarbearia={minhaBarbearia?.nome ?? "Barbearia"} logoUrl={logoUrl} />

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
                className="w-10 h-10 rounded-lg shrink-0 flex items-center justify-center font-extrabold text-neutral-900 shadow-[0_4px_14px_-4px_rgba(255,185,40,0.55)]"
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
