// "Esqueci minha senha": o link do email abre o app já logado (sessão de
// recuperação, #access_token=...&type=recovery na URL). Se o redirect cair em
// outra página que não /redefinir-senha (ex.: a raiz do site), a landing e o
// /auth mandariam a pessoa direto pro /app sem trocar a senha. Por isso a
// marca abaixo: enquanto ela existir, o guard de _authenticated manda pra
// /redefinir-senha.
export const RECOVERY_FLAG = "fisiogo:recuperando-senha";

export function marcarRecuperacao() {
  try {
    sessionStorage.setItem(RECOVERY_FLAG, "1");
  } catch {
    // sessionStorage indisponível: segue sem a marca.
  }
}

export function emRecuperacao(): boolean {
  try {
    return sessionStorage.getItem(RECOVERY_FLAG) === "1";
  } catch {
    return false;
  }
}

export function limparRecuperacao() {
  try {
    sessionStorage.removeItem(RECOVERY_FLAG);
  } catch {
    // nada a fazer
  }
}

// Roda na carga do módulo, antes de o cliente do Supabase consumir e limpar
// o hash da URL (isso acontece de forma assíncrona, depois).
if (typeof window !== "undefined" && window.location.hash.includes("type=recovery")) {
  marcarRecuperacao();
}
