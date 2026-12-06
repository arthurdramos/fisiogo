import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Mail } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { toast } from "sonner";
import { getAttribution } from "@/lib/attribution";
import { loadClarity } from "@/lib/clarity";
import { marcarAceiteLgpd } from "@/lib/lgpd";
import { installSteps } from "@/lib/pwa-install-steps";
import { PwaHomeScreenMockup } from "@/components/pwa-home-screen-mockup";

export const Route = createFileRoute("/auth")({
  // Os botões "Criar conta grátis"/"Começar grátis" da landing page navegam
  // pra /auth?mode=signup — sem validar esse search, o TanStack Router
  // rejeita a navegação com esse param e o componente nunca lê a intenção
  // de quem clicou, sempre abrindo a tela de login ("Bem-vindo de volta")
  // mesmo pra quem veio querendo se cadastrar.
  validateSearch: (search: Record<string, unknown>): { mode?: "signin" | "signup" } => ({
    mode: search.mode === "signup" ? "signup" : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Entrar — FisioGO" },
      { name: "description", content: "Acesse sua conta FisioGO." },
      { property: "og:title", content: "Entrar — FisioGO" },
      { property: "og:description", content: "Acesse sua conta FisioGO." },
    ],
  }),
  component: AuthPage,
});

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  "Invalid login credentials": "Email ou senha inválidos.",
  "Email not confirmed": "Confirme seu email antes de entrar — verifique sua caixa de entrada.",
  "User already registered": "Já existe uma conta com esse email. Tente entrar.",
  "Password should be at least 6 characters": "A senha deve ter pelo menos 6 caracteres.",
  "Unable to validate email address: invalid format": "Email em formato inválido.",
};

function translateAuthError(message: string): string {
  if (AUTH_ERROR_MESSAGES[message]) return AUTH_ERROR_MESSAGES[message];
  if (message.toLowerCase().includes("rate limit")) {
    return "Muitas tentativas em pouco tempo. Aguarde um instante e tente novamente.";
  }
  return "Não foi possível autenticar. Verifique os dados e tente novamente.";
}

function AuthPage() {
  const navigate = useNavigate();
  const { mode: modeParam } = Route.useSearch();
  const [mode, setMode] = useState<"signin" | "signup">(
    modeParam === "signup" ? "signup" : "signin",
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [awaitingConfirmation, setAwaitingConfirmation] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [esqueci, setEsqueci] = useState(false);
  const [installPlatform, setInstallPlatform] = useState(installSteps[0].platform);

  useEffect(() => {
    loadClarity();
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/app" });
    });
  }, [navigate]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setTimeout(() => setResendCooldown((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendCooldown]);

  const handleResend = async () => {
    if (!awaitingConfirmation) return;
    const { error } = await supabase.auth.resend({
      type: "signup",
      email: awaitingConfirmation,
      options: { emailRedirectTo: window.location.origin + "/app" },
    });
    if (error) {
      toast.error(translateAuthError(error.message));
      return;
    }
    toast.success("Email reenviado.");
    setResendCooldown(60);
  };

  const handleEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: window.location.origin + "/app",
            data: {
              // Nome não é pedido (menos fricção): fica opcional, no Perfil.
              nome: "",
              // Aceite pela frase "Ao criar sua conta, você aceita…" acima do botão.
              lgpd_aceite: true,
              // Cópia da origem caso o email seja confirmado em outro aparelho.
              attribution: getAttribution(),
            },
          },
        });
        if (error) throw error;
        if (data.session) {
          navigate({ to: "/app" });
        } else {
          // Confirmação de email obrigatória (ver supabase/config.toml) — sem
          // sessão ainda, então navegar pro /app só faria o guard de
          // _authenticated barrar e devolver pro /auth em silêncio, parecendo
          // que o cadastro falhou. Mostra uma tela persistente em vez disso.
          setAwaitingConfirmation(email);
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error?.message === "Email not confirmed") {
          setAwaitingConfirmation(email);
          return;
        }
        if (error) throw error;
        navigate({ to: "/app" });
      }
    } catch (err) {
      toast.error(err instanceof Error ? translateAuthError(err.message) : "Erro ao autenticar");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    marcarAceiteLgpd();
    // Volta do Google direto pro /app (antes voltava pra landing, que
    // mostrava um spinner e só então ia pro app). O guard de _authenticated
    // espera o Supabase ler o token da URL antes de conferir a sessão.
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin + "/app",
    });
    if (result.error) {
      toast.error("Erro no login com Google");
      return;
    }
    if (result.redirected) return;
    navigate({ to: "/app" });
  };

  return (
    <div className="app-theme flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-md">
        <Link to="/" className="mb-8 flex items-center justify-center">
          <img src="/logo-fisiogo-transparente.png" alt="FisioGO" className="h-10 w-auto" />
        </Link>

        <div className="rounded-2xl border border-border bg-card p-8 shadow-sm">
          {esqueci ? (
            <EsqueciSenha emailInicial={email} onVoltar={() => setEsqueci(false)} />
          ) : awaitingConfirmation ? (
            <div className="text-center">
              <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-primary/10 text-primary">
                <Mail className="h-6 w-6" />
              </div>
              <h1 className="mt-4 font-serif text-2xl font-semibold">Confirme seu email</h1>
              <p className="mt-2 text-sm text-muted-foreground">
                Mandamos um link de confirmação para{" "}
                <span className="font-medium text-foreground">{awaitingConfirmation}</span>. Abra o
                email e clique no link para começar a usar o FisioGO.
              </p>
              <p className="mt-4 text-xs text-muted-foreground">
                Não chegou? Confira a caixa de spam ou peça um novo link.
              </p>
              <Button
                type="button"
                variant="outline"
                className="mt-3 w-full"
                onClick={handleResend}
                disabled={resendCooldown > 0}
              >
                {resendCooldown > 0 ? `Reenviar em ${resendCooldown}s` : "Reenviar email"}
              </Button>
              <button
                type="button"
                onClick={() => setAwaitingConfirmation(null)}
                className="mt-4 text-sm font-medium text-app-blue-600 hover:underline"
              >
                Usar outro email
              </button>
            </div>
          ) : (
            <>
              <h1 className="font-serif text-2xl font-semibold">
                {mode === "signin" ? "Bem-vindo de volta" : "Criar sua conta"}
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {mode === "signin"
                  ? "Acesse sua agenda e pacientes."
                  : "Comece grátis. Sem cartão."}
              </p>

              <Button
                type="button"
                variant="outline"
                className="mt-6 w-full"
                onClick={handleGoogle}
              >
                <svg className="mr-2 h-4 w-4" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.1A6.98 6.98 0 015.48 12c0-.73.13-1.44.36-2.1V7.07H2.18A11 11 0 001 12c0 1.77.42 3.44 1.18 4.93l3.66-2.83z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.83C6.71 7.31 9.14 5.38 12 5.38z"
                  />
                </svg>
                Continuar com Google
              </Button>
              <AvisoTermos acao="continuar com Google" />

              <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground">
                <div className="h-px flex-1 bg-border" />
                <span>ou com email</span>
                <div className="h-px flex-1 bg-border" />
              </div>

              <form onSubmit={handleEmail} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="voce@fisio.com"
                  />
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="password">Senha</Label>
                    {mode === "signin" && (
                      <button
                        type="button"
                        onClick={() => setEsqueci(true)}
                        className="text-xs font-medium text-app-blue-600 hover:underline"
                      >
                        Esqueci minha senha
                      </button>
                    )}
                  </div>
                  <Input
                    id="password"
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>

                <Button type="submit" className="w-full" disabled={loading}>
                  {loading ? "Aguarde..." : mode === "signin" ? "Entrar" : "Criar conta"}
                </Button>
                {mode === "signup" && <AvisoTermos acao="criar sua conta" />}
              </form>

              {mode === "signup" && (
                <div className="mt-6 rounded-xl border border-border bg-muted/40 p-4">
                  <p className="text-sm font-semibold">
                    Tenha o FisioGO na tela inicial do celular
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Sem loja de aplicativos. Adicione à tela de início e abra em um toque — leva 20
                    segundos.
                  </p>

                  <div className="mt-3 flex gap-2">
                    {installSteps.map(({ platform, badge }) => (
                      <button
                        key={platform}
                        type="button"
                        onClick={() => setInstallPlatform(platform)}
                        className={
                          "rounded-full px-3 py-1 text-xs font-medium transition-colors " +
                          (installPlatform === platform
                            ? "bg-app-blue-600 text-white"
                            : "bg-background text-muted-foreground hover:text-foreground")
                        }
                      >
                        {platform} · {badge}
                      </button>
                    ))}
                  </div>

                  <ol className="mt-4 divide-y divide-border">
                    {installSteps
                      .find((p) => p.platform === installPlatform)
                      ?.steps.map(({ icon: Icon, title, desc }, i) => (
                        <li key={title} className="flex gap-3 py-2.5 first:pt-0 last:pb-0">
                          <div className="grid h-7 w-7 shrink-0 place-items-center rounded-[8px] bg-background text-app-blue-600">
                            <Icon className="h-3.5 w-3.5" />
                          </div>
                          <div>
                            <p className="text-xs font-semibold">
                              {i + 1} · {title}
                            </p>
                            <p className="mt-0.5 text-xs text-muted-foreground">{desc}</p>
                          </div>
                        </li>
                      ))}
                  </ol>

                  <div className="mt-4">
                    <PwaHomeScreenMockup
                      platform={installPlatform === "No iPhone" ? "iphone" : "android"}
                    />
                  </div>
                </div>
              )}

              <p className="mt-6 text-center text-sm text-muted-foreground">
                {mode === "signin" ? "Novo por aqui?" : "Já tem conta?"}{" "}
                <button
                  type="button"
                  onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
                  className="font-medium text-app-blue-600 hover:underline"
                >
                  {mode === "signin" ? "Criar conta" : "Entrar"}
                </button>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// Aceite dos termos sem caixinha pra marcar (um passo a menos no cadastro):
// a frase fica junto do botão e clicar nele é o aceite.
function AvisoTermos({ acao }: { acao: string }) {
  const link = "text-primary underline underline-offset-2";
  return (
    <p className="mt-2 text-center text-xs leading-snug text-muted-foreground">
      Ao {acao}, você aceita os{" "}
      <a href="/termos" target="_blank" rel="noopener" className={link}>
        termos de uso
      </a>{" "}
      e a{" "}
      <a href="/privacidade" target="_blank" rel="noopener" className={link}>
        política de privacidade
      </a>{" "}
      (LGPD).
    </p>
  );
}

// "Esqueci minha senha": manda o link de redefinição (template "recovery" em
// src/lib/email-templates) que abre /redefinir-senha. A mensagem de sucesso
// não diz se o email tem conta, pra não revelar quem é cliente.
function EsqueciSenha({ emailInicial, onVoltar }: { emailInicial: string; onVoltar: () => void }) {
  const [email, setEmail] = useState(emailInicial);
  const [enviando, setEnviando] = useState(false);
  const [enviadoPara, setEnviadoPara] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const enviar = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const alvo = email.trim();
    if (!alvo) return;
    setEnviando(true);
    const { error } = await supabase.auth.resetPasswordForEmail(alvo, {
      redirectTo: window.location.origin + "/redefinir-senha",
    });
    setEnviando(false);
    if (error) {
      toast.error(translateAuthError(error.message));
      return;
    }
    setEnviadoPara(alvo);
    setCooldown(60);
  };

  if (enviadoPara) {
    return (
      <div className="text-center">
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-primary/10 text-primary">
          <Mail className="h-6 w-6" />
        </div>
        <h1 className="mt-4 font-serif text-2xl font-semibold">Confira seu email</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Se existir uma conta com{" "}
          <span className="font-medium text-foreground">{enviadoPara}</span>, enviamos um link para
          criar uma nova senha.
        </p>
        <p className="mt-4 text-xs text-muted-foreground">
          Não chegou? Confira a caixa de spam ou peça de novo. Se você criou a conta com o Google, é
          só entrar pelo botão “Continuar com Google”.
        </p>
        <Button
          type="button"
          variant="outline"
          className="mt-3 w-full"
          onClick={() => enviar()}
          disabled={cooldown > 0 || enviando}
        >
          {cooldown > 0 ? `Reenviar em ${cooldown}s` : "Reenviar link"}
        </Button>
        <button
          type="button"
          onClick={onVoltar}
          className="mt-4 text-sm font-medium text-app-blue-600 hover:underline"
        >
          Voltar para entrar
        </button>
      </div>
    );
  }

  return (
    <>
      <h1 className="font-serif text-2xl font-semibold">Esqueceu sua senha?</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Informe o email da sua conta e enviamos um link para você criar uma nova.
      </p>
      <form onSubmit={enviar} className="mt-6 space-y-4">
        <div className="space-y-2">
          <Label htmlFor="email-recuperacao">Email</Label>
          <Input
            id="email-recuperacao"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="voce@fisio.com"
          />
        </div>
        <Button type="submit" className="w-full" disabled={enviando}>
          {enviando ? "Enviando..." : "Enviar link"}
        </Button>
      </form>
      <button
        type="button"
        onClick={onVoltar}
        className="mt-4 w-full text-center text-sm font-medium text-app-blue-600 hover:underline"
      >
        Voltar para entrar
      </button>
    </>
  );
}
