import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Gift } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { sessaoAtual } from "@/lib/session-user";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { extractErrorMessage } from "@/lib/utils";
import { CUPOM_PERFIL, checkoutMensalComCupom, digitos, perfilCompleto } from "@/lib/perfil-cupom";

// Cartão do Início: quem está no teste completa o perfil (nome + WhatsApp,
// CREFITO opcional) ali mesmo e ganha 50% no 1º mês. Depois de completo, o
// cartão mostra o cupom com o botão de assinar já com ele aplicado.
// Some para quem já é assinante ou cortesia.
export function ProfileRewardCard() {
  const qc = useQueryClient();

  const subscription = useQuery({
    queryKey: ["subscription"],
    queryFn: async () => {
      const userRes = await sessaoAtual();
      if (!userRes.user) throw new Error("Sem sessão");
      const { data, error } = await supabase
        .from("subscriptions")
        .select("*")
        .eq("user_id", userRes.user.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const profile = useQuery({
    queryKey: ["professional-profile"],
    queryFn: async () => {
      const userRes = await sessaoAtual();
      if (!userRes.user) throw new Error("Sem sessão");
      const { data, error } = await supabase
        .from("professional_profile")
        .select("*")
        .eq("user_id", userRes.user.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const [form, setForm] = useState({ nome: "", telefone: "", crefito: "" });
  const [preenchido, setPreenchido] = useState(false);
  useEffect(() => {
    if (profile.data && !preenchido) {
      setForm({
        nome: profile.data.nome ?? "",
        telefone: profile.data.telefone ?? "",
        crefito: profile.data.crefito ?? "",
      });
      setPreenchido(true);
    }
  }, [profile.data, preenchido]);

  const salvar = useMutation({
    mutationFn: async () => {
      const userRes = await sessaoAtual();
      if (!userRes.user) throw new Error("Sem sessão");
      // update (não upsert): a linha já existe e não queremos apagar banco/PIX etc.
      const { error } = await supabase
        .from("professional_profile")
        .update({
          nome: form.nome.trim(),
          telefone: form.telefone.trim(),
          crefito: form.crefito.trim() || null,
        })
        .eq("user_id", userRes.user.id);
      if (error) throw error;
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["professional-profile"] });
      toast.success("Perfil completo! Seu cupom de 50% está liberado.");
    },
    onError: (e) => toast.error(extractErrorMessage(e) ?? "Erro ao salvar"),
  });

  const status = subscription.data?.status;
  if (!subscription.data || !profile.data || status === "ativo" || status === "cortesia") {
    return null;
  }

  if (perfilCompleto(profile.data)) {
    return (
      <div className="mb-8 flex flex-col gap-3 rounded-xl border border-teal-200 bg-teal-50/60 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <Gift className="mt-0.5 h-5 w-5 shrink-0 text-teal-700" />
          <div>
            <p className="font-medium">Seu cupom de 50% de desconto no 1º mês está liberado</p>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Use o cupom “
              <span className="font-mono font-semibold text-foreground">{CUPOM_PERFIL}</span>” no
              plano mensal: o primeiro mês sai por R$ 14,95. Use quando quiser assinar.
            </p>
          </div>
        </div>
        <Button
          className="shrink-0"
          onClick={async () => {
            const userRes = await sessaoAtual();
            window.location.href = checkoutMensalComCupom(userRes.user?.email);
          }}
        >
          Assinar com 50% off
        </Button>
      </div>
    );
  }

  return (
    <div className="mb-8 rounded-xl border border-teal-200 bg-teal-50/60 p-5">
      <div className="flex items-start gap-3">
        <Gift className="mt-0.5 h-5 w-5 shrink-0 text-teal-700" />
        <div>
          <p className="font-medium">Complete seu perfil e ganhe 50% de desconto no 1º mês</p>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Leva 30 segundos. Seu nome também passa a sair nos relatórios de cobrança.
          </p>
        </div>
      </div>
      <form
        className="mt-4 grid gap-3 sm:grid-cols-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (!form.nome.trim()) {
            toast.error("Preencha seu nome.");
            return;
          }
          if (digitos(form.telefone).length < 10) {
            toast.error("Informe seu WhatsApp com DDD.");
            return;
          }
          salvar.mutate();
        }}
      >
        <div className="space-y-1.5">
          <Label htmlFor="cupom-nome">Seu nome</Label>
          <Input
            id="cupom-nome"
            value={form.nome}
            onChange={(e) => setForm({ ...form, nome: e.target.value })}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="cupom-whats">WhatsApp</Label>
          <Input
            id="cupom-whats"
            type="tel"
            inputMode="tel"
            placeholder="(11) 99999-9999"
            value={form.telefone}
            onChange={(e) => setForm({ ...form, telefone: e.target.value })}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="cupom-crefito">
            CREFITO <span className="font-normal text-muted-foreground">(opcional)</span>
          </Label>
          <Input
            id="cupom-crefito"
            value={form.crefito}
            onChange={(e) => setForm({ ...form, crefito: e.target.value })}
          />
        </div>
        <div className="sm:col-span-3">
          <Button type="submit" disabled={salvar.isPending}>
            {salvar.isPending ? "Salvando..." : "Liberar meu cupom"}
          </Button>
        </div>
      </form>
    </div>
  );
}
