import { Link, useRouteContext } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { Check, Copy, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

// "Primeiros passos" da tela Início. O progresso vem dos dados reais (não
// de um registro de passos), então já aparece certo pra quem fez parte do
// caminho antes do card existir. Ocultar é por aparelho (localStorage).

type Step = {
  title: string;
  desc: string;
  cta: string;
  done: boolean;
  link: (children: ReactNode) => ReactNode;
  // Ação extra mostrada quando o passo já está concluído.
  doneAction?: ReactNode;
};

const count = (q: PromiseLike<{ count: number | null; error: unknown }>) =>
  Promise.resolve(q).then((r) => {
    if (r.error) throw r.error;
    return r.count ?? 0;
  });

function useOnboardingStatus() {
  return useQuery({
    queryKey: ["onboarding"],
    queryFn: async () => {
      const head = { count: "exact" as const, head: true };
      const [
        pacientes,
        sessoes,
        registradas,
        relatorios,
        push,
        booking,
        pendente,
        realizada,
        qualquer,
      ] = await Promise.all([
        count(supabase.from("patients").select("id", head)),
        count(supabase.from("sessions").select("id", head)),
        count(
          supabase
            .from("sessions")
            .select("id", head)
            .eq("status", "realizada")
            .not("notes_evolucao", "is", null),
        ),
        count(supabase.from("billing_reports").select("id", head)),
        count(supabase.from("push_subscriptions").select("id", head)),
        supabase.from("booking_settings").select("ativo, slug").maybeSingle(),
        supabase
          .from("sessions")
          .select("patient_id")
          .eq("status", "agendada")
          .lte("scheduled_at", new Date().toISOString())
          .order("scheduled_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
        supabase
          .from("sessions")
          .select("patient_id")
          .eq("status", "realizada")
          .order("scheduled_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
        supabase
          .from("sessions")
          .select("patient_id")
          .order("scheduled_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
      ]);
      return {
        pacientes,
        sessoes,
        registradas,
        relatorios,
        push,
        bookingAtivo: !!booking.data?.ativo,
        bookingSlug: booking.data?.slug ?? null,
        pacienteParaRegistrar: pendente.data?.patient_id ?? qualquer.data?.patient_id ?? null,
        pacienteComRealizada: realizada.data?.patient_id ?? null,
      };
    },
  });
}

function readHidden(key: string) {
  try {
    return localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

export function OnboardingChecklist() {
  const { user } = useRouteContext({ from: "/_authenticated" });
  const storageKey = `fisiogo:primeiros-passos-oculto:${user.id}`;
  const [hidden, setHidden] = useState(() => readHidden(storageKey));
  const status = useOnboardingStatus();

  if (hidden || !status.data) return null;
  const s = status.data;

  const hide = () => {
    try {
      localStorage.setItem(storageKey, "1");
    } catch {
      // Sem storage (aba anônima etc.): oculta só nesta visita.
    }
    setHidden(true);
  };

  const steps: Step[] = [
    {
      title: "Cadastre seu primeiro paciente",
      desc: "Nome, telefone e valor da sessão já bastam.",
      cta: "Cadastrar paciente",
      done: s.pacientes > 0,
      link: (c) => (
        <Link to="/pacientes" search={{ novo: true }}>
          {c}
        </Link>
      ),
    },
    {
      title: "Agende uma sessão",
      desc: "Monte o primeiro horário na sua agenda.",
      cta: "Agendar sessão",
      done: s.sessoes > 0,
      link: (c) => (
        <Link to="/agenda" search={{ nova: true }}>
          {c}
        </Link>
      ),
    },
    {
      title: "Ative os avisos de véspera",
      desc: "Na véspera, o app lembra das sessões de amanhã; depois de cada uma, pergunta se ela aconteceu.",
      cta: "Ativar avisos",
      done: s.push > 0,
      link: (c) => (
        <Link to="/perfil" search={{ passo: "avisos" }}>
          {c}
        </Link>
      ),
    },
    {
      title: "Ative seu link de agendamento",
      desc: "Seus pacientes pedem horário direto na sua agenda, pelo link na bio ou no WhatsApp.",
      cta: "Ativar link",
      done: s.bookingAtivo,
      doneAction: s.bookingSlug ? (
        <Button
          size="sm"
          variant="ghost"
          className="shrink-0"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(
                `${window.location.origin}/agendar/${s.bookingSlug}`,
              );
              toast.success("Link copiado. Cole na bio do Instagram ou mande pelo WhatsApp.");
            } catch {
              toast.error("Não foi possível copiar. Copie o link em Perfil → Agendamento online.");
            }
          }}
        >
          <Copy className="mr-1 h-3.5 w-3.5" /> Copiar link
        </Button>
      ) : undefined,
      link: (c) => (
        <Link to="/perfil" search={{ passo: "agendamento" }}>
          {c}
        </Link>
      ),
    },
    {
      title: "Registre o atendimento",
      desc: "Marque a sessão como realizada e anote a evolução. Ela já entra no seu financeiro.",
      cta: "Registrar atendimento",
      done: s.registradas > 0,
      link: (c) =>
        s.pacienteParaRegistrar ? (
          <Link
            to="/pacientes/$id"
            params={{ id: s.pacienteParaRegistrar }}
            search={{ de: "inicio" }}
          >
            {c}
          </Link>
        ) : (
          <Link to="/agenda" search={{ nova: true }}>
            {c}
          </Link>
        ),
    },
    {
      title: "Gere seu relatório de cobrança",
      desc: "Em 2 cliques, um relatório profissional pronto para enviar ao paciente.",
      cta: "Gerar relatório",
      done: s.relatorios > 0,
      link: (c) =>
        s.pacienteComRealizada ? (
          <Link
            to="/pacientes/$id"
            params={{ id: s.pacienteComRealizada }}
            search={{ aba: "cobranca", de: "inicio" }}
          >
            {c}
          </Link>
        ) : (
          <Link to="/pacientes">{c}</Link>
        ),
    },
  ];

  const feitos = steps.filter((st) => st.done).length;
  const proximo = steps.findIndex((st) => !st.done);
  const pct = Math.round((feitos / steps.length) * 100);

  return (
    <div className="mb-8 rounded-xl border border-border bg-card">
      <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
        <div className="min-w-0 flex-1">
          <h2 className="font-serif text-lg font-semibold">
            {proximo === -1 ? "Tudo pronto! 🎉" : "Primeiros passos"}
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {proximo === -1
              ? "Você já usa o FisioGO por completo. Pode ocultar este quadro."
              : `${feitos} de ${steps.length} concluídos — leva poucos minutos.`}
          </p>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary transition-all"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
        <button
          type="button"
          onClick={hide}
          className="shrink-0 rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
          aria-label="Ocultar primeiros passos"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <ol className="divide-y divide-border">
        {steps.map((st, i) => (
          <li key={st.title} className="flex items-center gap-3 px-5 py-3">
            <span
              className={
                "grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-semibold " +
                (st.done
                  ? "bg-primary text-primary-foreground"
                  : "border border-border text-muted-foreground")
              }
            >
              {st.done ? <Check className="h-3.5 w-3.5" /> : i + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p
                className={
                  "text-sm font-medium " + (st.done ? "text-muted-foreground line-through" : "")
                }
              >
                {st.title}
              </p>
              {!st.done && <p className="mt-0.5 text-xs text-muted-foreground">{st.desc}</p>}
            </div>
            {st.done && st.doneAction}
            {!st.done && (
              <Button
                asChild
                size="sm"
                variant={i === proximo ? "default" : "outline"}
                className="shrink-0"
              >
                {st.link(st.cta)}
              </Button>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
