// Cache em memória do que o guard de _authenticated precisa pra liberar o
// app (status da assinatura). Antes, toda troca de tela refazia 3 consultas
// em sequência pela internet com spinner em tela cheia — o principal "leg"
// no celular. Agora a assinatura é buscada no máximo a cada TTL; o fim do
// teste continua sendo comparado com a hora atual em toda navegação.
//
// Limpar (limparAcessoCache) sempre que o status puder ter mudado:
// logout/troca de usuário (__root), pagamento confirmado
// (assinatura.confirmado). Recarregar o app também zera, por ser memória.

export type AcessoSub = { status: string; trial_ends_at: string } | null;

const TTL_MS = 5 * 60 * 1000;

let cache: { userId: string; sub: AcessoSub; at: number } | null = null;
// Perfil (nome/aceite LGPD) só precisa ser conferido uma vez por carga do app.
const perfisVerificados = new Set<string>();

export function lerAcessoCache(userId: string): AcessoSub | undefined {
  if (!cache || cache.userId !== userId || Date.now() - cache.at > TTL_MS) return undefined;
  return cache.sub;
}

export function gravarAcessoCache(userId: string, sub: AcessoSub) {
  cache = { userId, sub, at: Date.now() };
}

export function perfilJaVerificado(userId: string) {
  return perfisVerificados.has(userId);
}

export function marcarPerfilVerificado(userId: string) {
  perfisVerificados.add(userId);
}

export function limparAcessoCache() {
  cache = null;
  perfisVerificados.clear();
}
