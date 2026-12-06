import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

// Usuário da sessão local, sem ida à internet (getUser() valida no servidor
// a cada chamada e deixava cada tela mais lenta). A segurança dos dados não
// depende disto: o RLS confere o usuário no servidor em toda consulta.
export async function sessaoAtual(): Promise<{ user: User | null }> {
  const { data } = await supabase.auth.getSession();
  return { user: data.session?.user ?? null };
}
