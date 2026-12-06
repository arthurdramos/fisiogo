import {
  createFileRoute,
  Outlet,
  redirect,
  Link,
  useNavigate,
  useRouterState,
} from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  LayoutDashboard,
  Users,
  Calendar,
  Wallet,
  CreditCard,
  UserCog,
  LogOut,
  Menu,
  Mail,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useQueryClient } from "@tanstack/react-query";
import { getMetaCookies, trackMetaEvent } from "@/lib/meta-pixel";
import { getAttribution } from "@/lib/attribution";
import { LGPD_ACEITE_KEY } from "@/lib/lgpd";
import { emRecuperacao } from "@/lib/password-recovery";
import {
  gravarAcessoCache,
  limparAcessoCache,
  lerAcessoCache,
  marcarPerfilVerificado,
  perfilJaVerificado,
  type AcessoSub,
} from "@/lib/access-cache";
import type { User } from "@supabase/supabase-js";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  pendingComponent: () => (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <div className="h-6 w-6 animate-spin rounded-full border-2 border-muted-foreground/30 border-t-primary" />
    </div>
  ),
  beforeLoad: async ({ location }) => {
    // Sessão local (sem ida à internet): o Supabase já renova o token sozinho
    // e, se a sessão morrer, dispara SIGNED_OUT e o __root revalida esta rota.
    // Os dados continuam protegidos por RLS no servidor.
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const user = session?.user;
    if (!user) throw redirect({ to: "/auth" });
    // Entrou pelo link de "Esqueci minha senha": troca a senha primeiro.
    if (emRecuperacao()) throw redirect({ to: "/redefinir-senha" });

    let sub = lerAcessoCache(user.id);
    if (sub === undefined || !perfilJaVerificado(user.id)) {
      sub = await carregarAcesso(user);
      gravarAcessoCache(user.id, sub);
    }

    // Evita loop de redirecionamento: a tela de assinatura não exige assinatura ativa.
    // /assinatura/confirmado também é isenta: é pra onde a Cakto/Mercado Pago redirecionam
    // assim que o pagamento é aprovado, e o webhook que ativa a assinatura é assíncrono — pode
    // não ter processado ainda no instante em que o navegador chega aqui.
    if (
      location.pathname === "/assinatura" ||
      location.pathname === "/assinatura/confirmado" ||
      location.pathname === "/completar-perfil" ||
      location.pathname === "/admin"
    ) {
      return { user };
    }

    // Fim do teste comparado com a hora atual em toda navegação (não depende do cache).
    const trialActive = !!sub && sub.status === "trial" && new Date(sub.trial_ends_at) > new Date();
    const isActive = sub?.status === "ativo" || sub?.status === "cortesia" || trialActive;

    if (!isActive) throw redirect({ to: "/assinatura" });

    return { user };
  },
  component: AuthedLayout,
});

// Busca assinatura e perfil em paralelo; no primeiro acesso cria os dois
// (também em paralelo) via Edge Functions. Também completa o perfil com o que
// dá pra preencher sozinho (nome do Google, aceite LGPD).
async function carregarAcesso(user: User): Promise<AcessoSub> {
  const fetchSub = () =>
    supabase
      .from("subscriptions")
      .select("status, trial_ends_at")
      .eq("user_id", user.id)
      .maybeSingle()
      .then((res) => res.data);
  const fetchProfile = () =>
    supabase
      .from("professional_profile")
      .select("nome, lgpd_aceite_em")
      .eq("user_id", user.id)
      .maybeSingle()
      .then((res) => res.data);

  let [sub, profile] = await Promise.all([fetchSub(), fetchProfile()]);

  const criar: Promise<unknown>[] = [];
  if (!sub) {
    // Primeira vez que vemos esse usuário: garante a linha de trial via Edge Function
    // (a função no banco é SECURITY DEFINER restrita a service_role, o cliente não
    // pode chamá-la diretamente). Só paga esse custo uma vez por usuário.
    //
    // O eventId é gerado aqui e mandado junto pra Edge Function usar no
    // mesmo evento StartTrial que ela manda pro lado do servidor (Meta
    // Conversions API) — mesmo ID dos dois lados é o que permite a Meta
    // deduplicar e não contar o início de trial em dobro.
    const eventId = crypto.randomUUID();
    criar.push(
      supabase.functions
        .invoke("ensure-subscription", { body: { eventId, ...getMetaCookies() } })
        .then(async ({ data: ensureRes }) => {
          // value/currency = preço do plano mensal (assinatura.tsx) — a Meta pede
          // isso em eventos StartTrial pra estimar ROAS, mesmo sem cobrança ainda.
          if (ensureRes?.created)
            trackMetaEvent("StartTrial", eventId, { value: 29.9, currency: "BRL" });
          sub = await fetchSub();
        }),
    );
  }
  if (!profile) {
    // Cria a linha em professional_profile com o que veio do cadastro por
    // email (user_metadata) e grava de onde veio o cadastro (src/lib/attribution.ts).
    criar.push(
      supabase.functions
        .invoke("ensure-professional-profile", { body: { attribution: getAttribution() } })
        .then(async () => {
          profile = await fetchProfile();
        }),
    );
  }
  await Promise.all(criar);

  // Não existe tela obrigatória de "completar cadastro" (derrubava gente
  // antes de ver o app). O que dá pra preencher sozinho é preenchido aqui:
  // - nome: vem da conta Google (quem entra por email preenche no Perfil
  //   quando quiser; o relatório de cobrança avisa se estiver faltando);
  // - aceite LGPD: quem entra por email aceita no envio do cadastro (vem do
  //   user_metadata); quem entra com Google viu o aviso "Ao continuar, você
  //   aceita…" embaixo do botão, e o /auth marca isso no localStorage.
  if (profile && (!profile.nome || !profile.lgpd_aceite_em)) {
    const meta = user.user_metadata ?? {};
    const nomeGoogle =
      typeof meta.full_name === "string"
        ? meta.full_name
        : typeof meta.name === "string"
          ? meta.name
          : null;
    let aceitouNoLogin = false;
    try {
      aceitouNoLogin = !!localStorage.getItem(LGPD_ACEITE_KEY);
    } catch {
      // localStorage indisponível (aba anônima etc.): segue sem marcar.
    }
    const patch: { nome?: string; lgpd_aceite_em?: string } = {};
    if (!profile.nome && nomeGoogle?.trim()) patch.nome = nomeGoogle.trim();
    if (!profile.lgpd_aceite_em && aceitouNoLogin) patch.lgpd_aceite_em = new Date().toISOString();
    if (Object.keys(patch).length > 0) {
      await supabase.from("professional_profile").update(patch).eq("user_id", user.id);
    }
  }
  if (profile) marcarPerfilVerificado(user.id);

  return sub;
}

const nav = [
  { to: "/app", label: "Início", icon: LayoutDashboard },
  { to: "/pacientes", label: "Pacientes", icon: Users },
  { to: "/agenda", label: "Agenda", icon: Calendar },
  { to: "/financeiro", label: "Financeiro", icon: Wallet },
  { to: "/assinatura", label: "Assinatura", icon: CreditCard },
  { to: "/perfil", label: "Perfil e Conta", icon: UserCog },
  { to: "/fale-conosco", label: "Fale conosco", icon: Mail },
] as const;

function AuthedLayout() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // A classe .app-theme (paleta navy/teal da reforma visual) precisa estar no
  // <body>, não só nesta div: Dialog/Select/Sheet/Toaster renderizam via
  // portal direto no <body>, fora da árvore desta página, e só herdam
  // variáveis CSS de ancestrais reais no DOM.
  useEffect(() => {
    document.body.classList.add("app-theme");
    // Se o Clarity veio carregado da landing/auth (navegação SPA), mascara
    // tudo daqui pra dentro — no <body> pra cobrir dialogs em portal também.
    document.body.setAttribute("data-clarity-mask", "True");
    return () => {
      document.body.classList.remove("app-theme");
      document.body.removeAttribute("data-clarity-mask");
    };
  }, []);

  const signOut = async () => {
    limparAcessoCache();
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  };

  return (
    <div className="flex min-h-screen bg-background">
      <aside className="hidden w-60 shrink-0 bg-sidebar md:sticky md:top-0 md:flex md:h-screen md:flex-col">
        <div className="flex h-14 items-center border-b border-sidebar-border px-5">
          <div className="rounded-md bg-white px-2.5 py-1.5">
            <img src="/logo-fisiogo-transparente.png" alt="FisioGO" className="h-7 w-auto" />
          </div>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {nav.map(({ to, label, icon: Icon }) => {
            const active = pathname === to || (to !== "/app" && pathname.startsWith(to));
            return (
              <Link
                key={to}
                to={to}
                className={
                  "flex items-center gap-3 rounded-md border-l-[3px] py-2 pr-3 text-sm transition-colors " +
                  (active
                    ? "border-l-sidebar-primary bg-sidebar-accent pl-[9px] font-medium text-sidebar-foreground"
                    : "border-l-transparent pl-[9px] text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground")
                }
              >
                <Icon className="h-4 w-4" />
                {label}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-sidebar-border p-3">
          <Button
            variant="ghost"
            size="sm"
            className="w-full justify-start text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground"
            onClick={signOut}
          >
            <LogOut className="mr-2 h-4 w-4" /> Sair
          </Button>
        </div>
      </aside>

      {/* min-w-0: sem isso o item de flex não encolhe abaixo do conteúdo mais
          largo (a grade da semana da Agenda tem 720px) e a página inteira
          fica mais larga que o celular, empurrando cabeçalho e botões pra
          fora da tela. Com ele, quem é largo rola dentro do próprio quadro. */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center justify-between border-b border-border px-4 md:hidden">
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" onClick={() => setMobileNavOpen(true)}>
              <Menu className="h-5 w-5" />
              <span className="sr-only">Abrir menu</span>
            </Button>
            <img src="/logo-fisiogo-transparente.png" alt="FisioGO" className="h-10 w-auto" />
          </div>
          <Button variant="ghost" size="sm" onClick={signOut}>
            <LogOut className="h-4 w-4" />
          </Button>
        </header>

        <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
          <SheetContent side="left" className="flex w-72 flex-col p-0">
            <SheetHeader className="border-b border-border px-5 py-4 text-left">
              <SheetTitle className="flex items-center">
                <img src="/logo-fisiogo-transparente.png" alt="FisioGO" className="h-10 w-auto" />
              </SheetTitle>
            </SheetHeader>
            <nav className="flex-1 space-y-1 p-3">
              {nav.map(({ to, label, icon: Icon }) => {
                const active = pathname === to || (to !== "/app" && pathname.startsWith(to));
                return (
                  <Link
                    key={to}
                    to={to}
                    onClick={() => setMobileNavOpen(false)}
                    className={
                      "flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors " +
                      (active
                        ? "bg-accent text-accent-foreground font-medium"
                        : "text-muted-foreground hover:bg-accent/50 hover:text-foreground")
                    }
                  >
                    <Icon className="h-4 w-4" />
                    {label}
                  </Link>
                );
              })}
            </nav>
            <div className="border-t border-border p-3">
              <Button
                variant="ghost"
                size="sm"
                className="w-full justify-start"
                onClick={() => {
                  setMobileNavOpen(false);
                  signOut();
                }}
              >
                <LogOut className="mr-2 h-4 w-4" /> Sair
              </Button>
            </div>
          </SheetContent>
        </Sheet>
        <main className="flex-1 overflow-y-auto overflow-x-hidden">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
