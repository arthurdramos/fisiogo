import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { lerEvolucao, montarEvolucao, type Evolucao } from "@/lib/sinais-vitais";

// Editor da evolução com PA, SpO2 e FC como campos fixos acima do texto
// livre. Recebe e devolve o texto completo (sinais nas primeiras linhas),
// que é o que fica salvo em sessions.notes_evolucao.
export function EvolucaoEditor({
  value,
  onChange,
  rows = 4,
  placeholder = "Evolução clínica...",
}: {
  value: string;
  onChange: (texto: string) => void;
  rows?: number;
  placeholder?: string;
}) {
  // Estado próprio para não "brigar" com o que a pessoa digita (ex.: apagar
  // a unidade); o texto completo é remontado a cada alteração.
  const [ev, setEv] = useState<Evolucao>(() => lerEvolucao(value));
  const set = (patch: Partial<Evolucao>) => {
    const novo = { ...ev, ...patch };
    setEv(novo);
    onChange(montarEvolucao(novo));
  };

  const campo = (
    id: keyof Omit<Evolucao, "texto">,
    rotulo: string,
    unidade: string,
    placeholderCampo: string,
    inputMode: "numeric" | "text",
  ) => (
    <div className="space-y-1">
      <Label htmlFor={`ev-${id}`} className="text-xs">
        {rotulo}
      </Label>
      <div className="relative">
        <Input
          id={`ev-${id}`}
          value={ev[id]}
          inputMode={inputMode}
          placeholder={placeholderCampo}
          onChange={(e) => set({ [id]: e.target.value })}
          className="h-9 pr-12"
        />
        <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
          {unidade}
        </span>
      </div>
    </div>
  );

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-3 gap-2">
        {campo("pa", "PA", "mmHg", "120x80", "text")}
        {campo("spo2", "SpO2", "%", "98", "numeric")}
        {campo("fc", "FC", "bpm", "80", "numeric")}
      </div>
      <Textarea
        rows={rows}
        value={ev.texto}
        onChange={(e) => set({ texto: e.target.value })}
        placeholder={placeholder}
      />
    </div>
  );
}

// Visualização: sinais como etiquetas acima do texto.
export function EvolucaoTexto({ notas }: { notas: string }) {
  const ev = lerEvolucao(notas);
  const sinais = [
    ev.pa && `PA ${ev.pa} mmHg`,
    ev.spo2 && `SpO2 ${ev.spo2}%`,
    ev.fc && `FC ${ev.fc} bpm`,
  ].filter(Boolean) as string[];
  return (
    <div>
      {sinais.length > 0 && (
        <div className="mb-1.5 flex flex-wrap gap-1.5">
          {sinais.map((s) => (
            <span
              key={s}
              className="rounded-md bg-accent px-2 py-0.5 text-xs font-medium text-accent-foreground"
            >
              {s}
            </span>
          ))}
        </div>
      )}
      {ev.texto && <p className="whitespace-pre-wrap text-sm">{ev.texto}</p>}
    </div>
  );
}
