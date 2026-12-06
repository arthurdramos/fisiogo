import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Download, Share2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { sessaoAtual } from "@/lib/session-user";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  addMonths,
  formatCPF,
  formatCurrency,
  formatDate,
  formatDateTime,
  startOfMonth,
} from "@/lib/format";
import { downloadBlob, shareOrDownloadBlob } from "@/lib/billing-report";
import { generateReciboPdf, periodoRecibo } from "@/lib/recibo";
import { extractErrorMessage } from "@/lib/utils";

// Recibo para reembolso do plano de saúde (e comprovante para o imposto de
// renda): o profissional escolhe sessões já pagas e gera um PDF com data,
// horário, local e valor de cada uma, espaço para a assinatura do paciente,
// a declaração de recebimento e os dados dele (nome, CREFITO, CPF). Todos os
// recibos ficam salvos no histórico (tabela recibos + bucket billing-reports).

type ReciboSessaoRow = {
  id: string;
  scheduled_at: string;
  duration_min: number;
  status: string;
  pago: boolean;
  valor_cobrado: number | null;
};

type ReciboPaciente = {
  nome: string;
  cpf: string | null;
  queixa_principal: string | null;
  endereco: string | null;
  cidade: string | null;
};

const nomeArquivo = (paciente: string, periodo: string) =>
  `recibo-${paciente}-${periodo}.pdf`.replace(/[\\/:*?"<>|]/g, "-");

export function ReciboSection({
  patientId,
  patient,
  objetivos,
  sessions,
}: {
  patientId: string;
  patient: ReciboPaciente;
  objetivos: string | null;
  sessions: ReciboSessaoRow[];
}) {
  const pagas = useMemo(
    () => sessions.filter((s) => s.status === "realizada" && s.pago),
    [sessions],
  );
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState(false);
  const [verTodas, setVerTodas] = useState(false);

  const recibos = useQuery({
    queryKey: ["recibos", patientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("recibos")
        .select("*")
        .eq("patient_id", patientId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const selecionarMes = (deslocamento: number) => {
    const inicio = addMonths(startOfMonth(new Date()), deslocamento).getTime();
    setSelected(
      new Set(
        pagas
          .filter((s) => startOfMonth(new Date(s.scheduled_at)).getTime() === inicio)
          .map((s) => s.id),
      ),
    );
  };

  const escolhidas = pagas.filter((s) => selected.has(s.id));
  const total = escolhidas.reduce((acc, s) => acc + Number(s.valor_cobrado ?? 0), 0);
  const visiveis = verTodas ? pagas : pagas.slice(0, 12);

  const abrirPdf = async (path: string, periodo: string, modo: "baixar" | "compartilhar") => {
    const { data, error } = await supabase.storage.from("billing-reports").download(path);
    if (error || !data) {
      toast.error("Erro ao carregar o recibo");
      return;
    }
    const arquivo = nomeArquivo(patient.nome, periodo);
    if (modo === "baixar") downloadBlob(data, arquivo);
    else await shareOrDownloadBlob(data, arquivo);
  };

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-border bg-card p-5">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-serif font-semibold">Recibo para reembolso</h3>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => selecionarMes(-1)}
              disabled={pagas.length === 0}
            >
              Mês passado
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => selecionarMes(0)}
              disabled={pagas.length === 0}
            >
              Este mês
            </Button>
          </div>
        </div>
        <p className="mb-3 text-xs text-muted-foreground">
          Para o paciente pedir reembolso ao plano de saúde. Aparecem aqui as sessões realizadas e
          já marcadas como pagas.
        </p>

        {pagas.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhuma sessão paga ainda.</p>
        ) : (
          <>
            <ul className="divide-y divide-border">
              {visiveis.map((s) => (
                <li key={s.id} className="flex items-center justify-between py-2">
                  <label className="flex items-center gap-3 text-sm">
                    <input
                      type="checkbox"
                      checked={selected.has(s.id)}
                      onChange={() => toggle(s.id)}
                      className="h-4 w-4 rounded border-border"
                    />
                    {formatDateTime(s.scheduled_at)}
                  </label>
                  <span className="text-sm font-medium">
                    {formatCurrency(Number(s.valor_cobrado ?? 0))}
                  </span>
                </li>
              ))}
            </ul>
            {pagas.length > 12 && (
              <button
                type="button"
                onClick={() => setVerTodas((v) => !v)}
                className="mt-2 text-xs font-medium text-primary underline-offset-2 hover:underline"
              >
                {verTodas ? "Mostrar menos" : `Mostrar todas (${pagas.length})`}
              </button>
            )}
          </>
        )}

        {escolhidas.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <p className="text-sm">
              {escolhidas.length} selecionada(s) · Total:{" "}
              <span className="font-semibold">{formatCurrency(total)}</span>
            </p>
            <Dialog open={open} onOpenChange={setOpen}>
              <Button size="sm" onClick={() => setOpen(true)}>
                Gerar recibo (PDF)
              </Button>
              {open && (
                <ReciboDialog
                  patientId={patientId}
                  patient={patient}
                  objetivos={objetivos}
                  sessoes={escolhidas}
                  ultimoPagador={recibos.data?.[0] ?? null}
                  onDone={() => {
                    setOpen(false);
                    setSelected(new Set());
                  }}
                />
              )}
            </Dialog>
          </div>
        )}
      </div>

      <div className="rounded-lg border border-border bg-card">
        <div className="border-b border-border px-5 py-3">
          <h3 className="font-serif font-semibold">Recibos emitidos</h3>
          <p className="text-xs text-muted-foreground">
            Ficam todos salvos, para o reembolso e o imposto de renda.
          </p>
        </div>
        <ul className="divide-y divide-border">
          {recibos.data?.length === 0 && (
            <li className="p-5 text-sm text-muted-foreground">Nenhum recibo emitido ainda.</li>
          )}
          {recibos.data?.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
              <div>
                <p className="text-sm font-medium">{r.periodo}</p>
                <p className="text-xs text-muted-foreground">
                  {r.session_ids.length} sessão(ões) · {formatCurrency(Number(r.total))} · emitido
                  em {formatDate(r.created_at)}
                  {r.pagador_nome ? ` · pago por ${r.pagador_nome}` : ""}
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => abrirPdf(r.pdf_path, r.periodo, "baixar")}
                >
                  <Download className="mr-1 h-4 w-4" /> Baixar
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => abrirPdf(r.pdf_path, r.periodo, "compartilhar")}
                >
                  <Share2 className="mr-1 h-4 w-4" /> Compartilhar
                </Button>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function ReciboDialog({
  patientId,
  patient,
  objetivos: objetivosPlano,
  sessoes,
  ultimoPagador,
  onDone,
}: {
  patientId: string;
  patient: ReciboPaciente;
  objetivos: string | null;
  sessoes: ReciboSessaoRow[];
  ultimoPagador: { pagador_nome: string | null; pagador_cpf: string | null } | null;
  onDone: () => void;
}) {
  const qc = useQueryClient();
  // Endereço e cidade vêm do cadastro do paciente; se mudar aqui, dá para
  // atualizar o cadastro junto. Quem pagou repete o último recibo.
  const [endereco, setEndereco] = useState(patient.endereco ?? "");
  const [cidade, setCidade] = useState(patient.cidade ?? "");
  const [salvarCadastro, setSalvarCadastro] = useState(true);
  const [diagnostico, setDiagnostico] = useState(patient.queixa_principal ?? "");
  const [objetivos, setObjetivos] = useState(objetivosPlano ?? "");
  const [outroPagador, setOutroPagador] = useState(!!ultimoPagador?.pagador_nome);
  const [pagadorNome, setPagadorNome] = useState(ultimoPagador?.pagador_nome ?? "");
  const [pagadorCpf, setPagadorCpf] = useState(ultimoPagador?.pagador_cpf ?? "");

  const enderecoMudou =
    endereco.trim() !== (patient.endereco ?? "").trim() ||
    cidade.trim() !== (patient.cidade ?? "").trim();

  const profile = useQuery({
    queryKey: ["professional-profile"],
    queryFn: async () => {
      const { user } = await sessaoAtual();
      if (!user) return null;
      const { data, error } = await supabase
        .from("professional_profile")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const p = profile.data;
  const faltando = [
    !p?.nome?.trim() && "nome",
    !p?.crefito?.trim() && "CREFITO",
    !p?.cpf?.trim() && "CPF",
  ].filter(Boolean) as string[];

  const periodo = periodoRecibo(sessoes.map((s) => new Date(s.scheduled_at)));
  const total = sessoes.reduce((acc, s) => acc + Number(s.valor_cobrado ?? 0), 0);

  const acao = useMutation({
    mutationFn: async (modo: "baixar" | "compartilhar") => {
      const { user } = await sessaoAtual();
      if (!user) throw new Error("Sem sessão");

      if (enderecoMudou && salvarCadastro) {
        const { error } = await supabase
          .from("patients")
          .update({ endereco: endereco.trim() || null, cidade: cidade.trim() || null })
          .eq("id", patientId);
        if (error) throw error;
      }

      const nomePag = outroPagador ? pagadorNome.trim() || null : null;
      const cpfPag = outroPagador ? pagadorCpf.trim() || null : null;
      const local = [endereco.trim(), cidade.trim()].filter(Boolean).join(". ");
      const blob = generateReciboPdf({
        pacienteNome: patient.nome,
        pacienteCpf: patient.cpf,
        diagnostico,
        objetivos,
        local,
        pagadorNome: nomePag,
        pagadorCpf: cpfPag,
        cidade,
        assinaturaPaciente: true,
        sessoes,
        profissional: p
          ? { nome: p.nome, crefito: p.crefito, cpf: p.cpf, telefone: p.telefone }
          : null,
      });

      const path = `${user.id}/${patientId}/recibos/${crypto.randomUUID()}.pdf`;
      const { error: upErr } = await supabase.storage
        .from("billing-reports")
        .upload(path, blob, { contentType: "application/pdf" });
      if (upErr) throw upErr;
      const { error: insErr } = await supabase.from("recibos").insert({
        patient_id: patientId,
        user_id: user.id,
        session_ids: sessoes.map((s) => s.id),
        total,
        periodo,
        pagador_nome: nomePag,
        pagador_cpf: cpfPag,
        pdf_path: path,
      });
      if (insErr) throw insErr;

      const arquivo = nomeArquivo(patient.nome, periodo);
      if (modo === "baixar") downloadBlob(blob, arquivo);
      else await shareOrDownloadBlob(blob, arquivo);
    },
    onSuccess: () => {
      toast.success("Recibo gerado e salvo no histórico");
      qc.invalidateQueries({ queryKey: ["recibos", patientId] });
      if (enderecoMudou && salvarCadastro)
        qc.invalidateQueries({ queryKey: ["patient", patientId] });
      onDone();
    },
    onError: (e) => toast.error(extractErrorMessage(e) ?? "Erro ao gerar o recibo"),
  });

  return (
    <DialogContent className="max-h-[85vh] max-w-xl overflow-y-auto">
      <DialogHeader>
        <DialogTitle>Recibo · {periodo}</DialogTitle>
      </DialogHeader>
      <div className="space-y-4">
        {faltando.length > 0 && (
          <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
            Falta {faltando.join(", ")} no seu perfil. Os planos costumam exigir esses dados no
            recibo.{" "}
            <Link to="/perfil" className="font-medium underline underline-offset-2">
              Completar no Perfil
            </Link>
          </p>
        )}
        {!patient.cpf && (
          <p className="text-xs text-muted-foreground">
            Dica: o CPF do paciente ajuda no reembolso e no imposto de renda. Dá para adicionar em
            "Editar" na ficha.
          </p>
        )}

        <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
          <div className="space-y-1.5">
            <Label htmlFor="recibo-end">Endereço do atendimento</Label>
            <Input
              id="recibo-end"
              value={endereco}
              onChange={(e) => setEndereco(e.target.value)}
              placeholder="Rua, número, bairro, CEP"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="recibo-cidade">Cidade</Label>
            <Input
              id="recibo-cidade"
              value={cidade}
              onChange={(e) => setCidade(e.target.value)}
              placeholder="São Paulo, SP"
            />
          </div>
        </div>
        {enderecoMudou && (
          <label className="-mt-2 flex items-center gap-2 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={salvarCadastro}
              onChange={(e) => setSalvarCadastro(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-border"
            />
            Salvar endereço e cidade no cadastro do paciente
          </label>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="recibo-diag">Diagnóstico</Label>
          <Textarea
            id="recibo-diag"
            rows={2}
            value={diagnostico}
            onChange={(e) => setDiagnostico(e.target.value)}
            placeholder="Ex.: DPOC, múltiplas quedas"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="recibo-obj">Objetivos terapêuticos</Label>
          <Textarea
            id="recibo-obj"
            rows={3}
            value={objetivos}
            onChange={(e) => setObjetivos(e.target.value)}
            placeholder="Vem do plano de tratamento; pode ajustar aqui"
          />
        </div>

        <div className="rounded-lg border border-border p-3">
          <label className="flex items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              checked={outroPagador}
              onChange={(e) => setOutroPagador(e.target.checked)}
              className="h-4 w-4 rounded border-border"
            />
            Quem pagou não foi o paciente (ex.: filho ou filha)
          </label>
          {outroPagador && (
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="recibo-pag-nome">Nome de quem pagou</Label>
                <Input
                  id="recibo-pag-nome"
                  value={pagadorNome}
                  onChange={(e) => setPagadorNome(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="recibo-pag-cpf">CPF de quem pagou</Label>
                <Input
                  id="recibo-pag-cpf"
                  inputMode="numeric"
                  value={pagadorCpf}
                  onChange={(e) => setPagadorCpf(formatCPF(e.target.value))}
                  placeholder="000.000.000-00"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      <DialogFooter className="gap-2 sm:gap-2">
        <Button
          variant="outline"
          onClick={() => acao.mutate("compartilhar")}
          disabled={acao.isPending}
        >
          Compartilhar
        </Button>
        <Button onClick={() => acao.mutate("baixar")} disabled={acao.isPending}>
          {acao.isPending ? "Gerando..." : "Baixar PDF"}
        </Button>
      </DialogFooter>
    </DialogContent>
  );
}
