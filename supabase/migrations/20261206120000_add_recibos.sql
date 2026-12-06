-- ========== Endereço e cidade do paciente (local do atendimento no recibo) ==========
ALTER TABLE public.patients ADD COLUMN IF NOT EXISTS endereco text;
ALTER TABLE public.patients ADD COLUMN IF NOT EXISTS cidade text;

-- ========== recibos (histórico de recibos para reembolso / imposto de renda) ==========
-- Diferente dos relatórios (só os 12 últimos), os recibos ficam todos salvos:
-- servem de comprovante para o imposto de renda do paciente e do profissional.
-- Os PDFs vão para o mesmo bucket "billing-reports", na pasta do usuário.
CREATE TABLE IF NOT EXISTS public.recibos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  session_ids uuid[] NOT NULL,
  total numeric(10,2) NOT NULL,
  periodo text NOT NULL,
  pagador_nome text,
  pagador_cpf text,
  pdf_path text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.recibos TO authenticated;
GRANT ALL ON public.recibos TO service_role;
ALTER TABLE public.recibos ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "own recibos" ON public.recibos;
CREATE POLICY "own recibos" ON public.recibos FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (SELECT 1 FROM public.patients p WHERE p.id = patient_id AND p.user_id = auth.uid())
  );
CREATE INDEX IF NOT EXISTS recibos_patient_idx ON public.recibos(patient_id, created_at DESC);
