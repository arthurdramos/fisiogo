import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { KeyRound } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { limparRecuperacao } from "@/lib/password-recovery";

// Destino do link "Redefina sua senha" (pedido em /auth → "Esqueci minha
// senha"). O cliente do Supabase lê o token da URL e abre uma sessão de
// recuperação; aqui a pessoa só escolhe a senha nova.
export const Route = createFileRoute("/redefinir-senha")({
  ssr: false,
  head: () => ({
    meta: [{ title: "Nova senha — FisioGO" }, { name: "robots", content: "noindex" }],
  }),
  component: RedefinirSenha,
});

type Estado = "verificando" | "pronto" | "invalido";

function RedefinirSenha() {
  const navigate = useNavigate();
  const [estado, setEstado] = useState<Estado>("verificando");
  const [senha, setSenha] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    // Link expirado/já usado: o Supabase devolve o erro na própria URL.
    const erroNaUrl = /error_description|error_code/.test(
      window.location.hash + window.location.search,
    );
    if (erroNaUrl) {
      setEstado("invalido");
      return;
    }

    let resolvido = false;
    const marcarPronto = () => {
      resolvido = true;
      setEstado("pronto");
    };

    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || session) marcarPronto();
    });
    supabase.auth.getSession().then(({ data: s }) => {
      if (s.session) marcarPronto();
    });
    // O token da URL é processado de forma assíncrona; sem sessão depois de
    // alguns segundos, o link não serviu.
    const t = setTimeout(() => {
      if (!resolvido) setEstado("invalido");
    }, 5000);

    return () => {
      clearTimeout(t);
      data.subscription.unsubscribe();
    };
  }, []);

  const salvar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (senha.length < 6) {
      toast.error("A senha precisa ter pelo menos 6 caracteres.");
      return;
    }
    if (senha !== confirmacao) {
      toast.error("As duas senhas não são iguais.");
      return;
    }
    setSalvando(true);
    const { error } = await supabase.auth.updateUser({ password: senha });
    setSalvando(false);
    if (error) {
      toast.error(
        error.message.includes("different from the old")
          ? "A nova senha precisa ser diferente da anterior."
          : "Não foi possível salvar a senha. Peça um novo link e tente de novo.",
      );
      return;
    }
    limparRecuperacao();
    toast.success("Senha atualizada!");
    navigate({ to: "/app", replace: true });
  };

  return (
    <div className="app-theme flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-md">
        <Link to="/" className="mb-8 flex items-center justify-center">
          <img src="/logo-fisiogo-transparente.png" alt="FisioGO" className="h-10 w-auto" />
        </Link>

        <div className="rounded-2xl border border-border bg-card p-8 shadow-sm">
          {estado === "verificando" && (
            <div className="flex justify-center py-6">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-muted-foreground/30 border-t-primary" />
            </div>
          )}

          {estado === "invalido" && (
            <div className="text-center">
              <h1 className="font-serif text-2xl font-semibold">Link expirado</h1>
              <p className="mt-2 text-sm text-muted-foreground">
                Esse link já foi usado ou passou da validade. Peça um novo na tela de entrada, em
                “Esqueci minha senha”.
              </p>
              <Button asChild className="mt-6 w-full">
                <Link to="/auth">Voltar para entrar</Link>
              </Button>
            </div>
          )}

          {estado === "pronto" && (
            <>
              <div className="grid h-12 w-12 place-items-center rounded-full bg-primary/10 text-primary">
                <KeyRound className="h-6 w-6" />
              </div>
              <h1 className="mt-4 font-serif text-2xl font-semibold">Crie sua nova senha</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Depois de salvar, você entra direto no FisioGO.
              </p>
              <form onSubmit={salvar} className="mt-6 space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="senha">Nova senha</Label>
                  <Input
                    id="senha"
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={6}
                    value={senha}
                    onChange={(e) => setSenha(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="confirmacao">Repita a nova senha</Label>
                  <Input
                    id="confirmacao"
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={6}
                    value={confirmacao}
                    onChange={(e) => setConfirmacao(e.target.value)}
                  />
                </div>
                <Button type="submit" className="w-full" disabled={salvando}>
                  {salvando ? "Salvando..." : "Salvar nova senha"}
                </Button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
