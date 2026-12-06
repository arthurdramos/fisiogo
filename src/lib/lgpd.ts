// Aceite dos termos/política no login com Google: o /auth mostra "Ao
// continuar, você aceita…" embaixo do botão e marca esta chave antes de ir
// pro Google; na volta, o guard de _authenticated grava lgpd_aceite_em no
// perfil (só se ainda estiver vazio). Cadastro por email não precisa disto:
// o aceite vai no user_metadata (lgpd_aceite) do próprio signUp.
export const LGPD_ACEITE_KEY = "fisiogo:lgpd-aceite";

export function marcarAceiteLgpd() {
  try {
    localStorage.setItem(LGPD_ACEITE_KEY, new Date().toISOString());
  } catch {
    // localStorage indisponível: o aceite simplesmente não é gravado.
  }
}
