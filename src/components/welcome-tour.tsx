import { useEffect, useRef, useState, type ReactNode } from "react";
import { useRouteContext } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Bell, CalendarCheck, CalendarDays, FileText, Wallet, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

// Boas-vindas em tela cheia no primeiro acesso: 5 cards curtos com as
// vantagens do app, antes do Início com os Primeiros passos. Aparece uma vez
// por usuário (localStorage) para quem ainda não cadastrou nenhum paciente —
// inclui quem volta ao app sem ter usado; quem já usa o app não a vê.
const CHAVE = (userId: string) => `fisiogo:boas-vindas-vista:${userId}`;

type Slide = { icon: LucideIcon; titulo: string; texto: string; visual: ReactNode };

const SLIDES: Slide[] = [
  {
    icon: CalendarDays,
    titulo: "Agenda e pacientes no seu bolso",
    texto: "Sessões, ficha, evolução e plano de tratamento em um só lugar, direto do celular.",
    visual: (
      <div className="space-y-2">
        {[
          ["08:00", "Ana Souza", "Domiciliar"],
          ["10:30", "Carlos Lima", "Clínica"],
          ["14:00", "Marina Reis", "Domiciliar"],
        ].map(([hora, nome, local]) => (
          <div
            key={hora}
            className="flex items-center gap-3 rounded-lg bg-white px-3 py-2 text-left shadow-sm"
          >
            <span className="text-xs font-semibold text-accent-600">{hora}</span>
            <span className="flex-1 text-sm font-medium text-navy-900">{nome}</span>
            <span className="text-[11px] text-muted-foreground">{local}</span>
          </div>
        ))}
      </div>
    ),
  },
  {
    icon: Wallet,
    titulo: "O financeiro se monta sozinho",
    texto:
      "Cada sessão realizada já vira valor a receber, e você vê na hora quem já pagou e quem falta pagar.",
    visual: (
      <div className="rounded-xl bg-white p-4 text-left shadow-sm">
        <p className="text-xs text-muted-foreground">A receber este mês</p>
        <p className="mt-1 text-2xl font-semibold text-navy-900">R$ 2.480,00</p>
        <div className="mt-3 flex gap-2 text-[11px]">
          <span className="rounded-full bg-accent-100 px-2 py-0.5 font-medium text-accent-600">
            12 pagas
          </span>
          <span className="rounded-full bg-amber-100 px-2 py-0.5 font-medium text-amber-800">
            4 pendentes
          </span>
        </div>
      </div>
    ),
  },
  {
    icon: FileText,
    titulo: "Relatório e recibo em um toque",
    texto:
      "Sessões, valores, evolução e seus dados de pagamento num PDF pronto para o WhatsApp. E o recibo para reembolso do plano de saúde sai em 2 cliques.",
    visual: (
      <div className="rounded-xl bg-white p-4 text-left shadow-sm">
        <div className="flex items-center justify-between border-b border-border pb-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-accent-600">
              Relatório de cobrança
            </p>
            <p className="text-xs text-navy-900">Ana Souza · Novembro</p>
          </div>
          <span className="rounded bg-red-50 px-1.5 py-0.5 text-[10px] font-bold text-red-600">
            PDF
          </span>
        </div>
        <div className="space-y-1 py-2 text-[11px] text-navy-900">
          {["04/11", "11/11", "18/11", "25/11"].map((d) => (
            <div key={d} className="flex justify-between">
              <span>{d} · Sessão domiciliar</span>
              <span>R$ 150,00</span>
            </div>
          ))}
        </div>
        <div className="flex justify-between border-t border-border pt-2 text-xs font-semibold text-navy-900">
          <span>Total</span>
          <span>R$ 600,00</span>
        </div>
        <p className="mt-1 text-[10px] text-muted-foreground">PIX: seu@email.com</p>
      </div>
    ),
  },
  {
    icon: Bell,
    titulo: "Menos faltas, sem esquecer ninguém",
    texto:
      "Lembrete pelo WhatsApp com confirmação do paciente em um toque. Na véspera, o app avisa você das sessões de amanhã.",
    visual: (
      <div className="space-y-2 text-left">
        <div className="ml-auto w-[85%] rounded-2xl rounded-br-sm bg-[#dcf8c6] px-3 py-2 text-xs text-navy-900 shadow-sm">
          Oi, Ana! Lembrete da sua sessão amanhã às 08:00. Confirma?
        </div>
        <div className="w-[60%] rounded-2xl rounded-bl-sm bg-white px-3 py-2 text-xs text-navy-900 shadow-sm">
          Confirmado ✅
        </div>
      </div>
    ),
  },
  {
    icon: CalendarCheck,
    titulo: "Seus pacientes marcam sozinhos",
    texto:
      "Um link de agendamento com os seus horários livres. Você só aceita o pedido, e a sessão entra na agenda.",
    visual: (
      <div className="rounded-xl bg-white p-4 shadow-sm">
        <p className="text-left text-xs text-muted-foreground">Horários disponíveis · terça</p>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {["08:00", "09:00", "11:00", "14:00", "15:00", "17:00"].map((h, i) => (
            <span
              key={h}
              className={
                "rounded-md border px-2 py-1 text-xs font-medium " +
                (i === 3
                  ? "border-accent-600 bg-accent-600 text-white"
                  : "border-border text-navy-900")
              }
            >
              {h}
            </span>
          ))}
        </div>
      </div>
    ),
  },
];

export function WelcomeTour() {
  const { user } = useRouteContext({ from: "/_authenticated" });
  const [aberto, setAberto] = useState(false);
  const [i, setI] = useState(0);
  const toqueX = useRef<number | null>(null);

  // Mesma consulta (e cache) do contador de pacientes do Início.
  const patientCount = useQuery({
    queryKey: ["patient-count"],
    queryFn: async () => {
      const { count, error } = await supabase
        .from("patients")
        .select("id", { count: "exact", head: true });
      if (error) throw error;
      return count ?? 0;
    },
  });
  const decidido = useRef(false);

  useEffect(() => {
    if (decidido.current) return;
    // /app?boasvindas=1 força a exibição (para conferir a tela com qualquer conta).
    if (new URLSearchParams(window.location.search).has("boasvindas")) {
      decidido.current = true;
      setAberto(true);
      return;
    }
    if (patientCount.data === undefined) return;
    decidido.current = true;
    if (patientCount.data > 0) return;
    try {
      if (!localStorage.getItem(CHAVE(user.id))) setAberto(true);
    } catch {
      // localStorage indisponível: não mostra (melhor que mostrar sempre).
    }
  }, [patientCount.data, user.id]);

  const fechar = () => {
    try {
      localStorage.setItem(CHAVE(user.id), new Date().toISOString());
    } catch {
      // nada a fazer
    }
    setAberto(false);
  };

  useEffect(() => {
    if (!aberto) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") fechar();
      if (e.key === "ArrowRight") setI((x) => Math.min(x + 1, SLIDES.length - 1));
      if (e.key === "ArrowLeft") setI((x) => Math.max(x - 1, 0));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto]);

  if (!aberto) return null;
  const ultimo = i === SLIDES.length - 1;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Boas-vindas ao FisioGO"
      className="fixed inset-0 z-50 flex flex-col bg-background"
      onTouchStart={(e) => (toqueX.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (toqueX.current === null) return;
        const dx = e.changedTouches[0].clientX - toqueX.current;
        toqueX.current = null;
        if (dx < -50) setI((x) => Math.min(x + 1, SLIDES.length - 1));
        if (dx > 50) setI((x) => Math.max(x - 1, 0));
      }}
    >
      <div className="flex items-center justify-between px-5 pt-5">
        <img src="/logo-fisiogo-transparente.png" alt="FisioGO" className="h-8 w-auto" />
        {!ultimo && (
          <button
            type="button"
            onClick={fechar}
            className="text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            Pular
          </button>
        )}
      </div>

      <div className="relative flex-1 overflow-hidden">
        <div
          className="flex h-full transition-transform duration-300 ease-out"
          style={{ transform: `translateX(-${i * 100}%)` }}
        >
          {SLIDES.map(({ icon: Icon, titulo, texto, visual }, n) => (
            <section
              key={titulo}
              aria-hidden={n !== i}
              className="flex h-full w-full shrink-0 flex-col items-center justify-center px-6"
            >
              <div className="w-full max-w-sm text-center">
                <div className="mx-auto mb-6 rounded-2xl bg-accent-100/70 p-5">{visual}</div>
                <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-navy-900 text-white">
                  <Icon className="h-6 w-6" />
                </div>
                <h2 className="mt-4 font-serif text-2xl font-semibold text-navy-900">{titulo}</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{texto}</p>
              </div>
            </section>
          ))}
        </div>
      </div>

      <div className="mx-auto w-full max-w-sm px-6 pb-8">
        <div className="mb-5 flex justify-center gap-2">
          {SLIDES.map((s, n) => (
            <button
              key={s.titulo}
              type="button"
              aria-label={`Ir para o card ${n + 1}`}
              onClick={() => setI(n)}
              className={
                "h-2 rounded-full transition-all " +
                (n === i ? "w-6 bg-navy-900" : "w-2 bg-navy-900/20")
              }
            />
          ))}
        </div>
        {ultimo ? (
          <>
            <Button className="w-full" size="lg" onClick={fechar}>
              Começar a usar
            </Button>
            <p className="mt-3 text-center text-xs text-muted-foreground">
              Seu segundo expediente fica bem mais leve.
            </p>
          </>
        ) : (
          <Button
            className="w-full"
            size="lg"
            onClick={() => setI((x) => Math.min(x + 1, SLIDES.length - 1))}
          >
            Próximo
          </Button>
        )}
      </div>
    </div>
  );
}
