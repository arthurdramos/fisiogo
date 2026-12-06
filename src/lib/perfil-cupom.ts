// "Complete seu perfil e ganhe 50% no 1º mês": o perfil deixou de ser
// obrigatório no cadastro; o cupom é o incentivo para preencher nome e
// WhatsApp (que usamos para falar com quem está testando). Cupom criado na
// Cakto como "só na primeira cobrança", válido na oferta mensal.
export const CUPOM_PERFIL = "50off";
export const CHECKOUT_MENSAL = "https://pay.cakto.com.br/xeorrto_1083700";

type PerfilBasico = { nome?: string | null; telefone?: string | null } | null | undefined;

export const digitos = (s: string | null | undefined) => (s ?? "").replace(/\D/g, "");

export function perfilCompleto(p: PerfilBasico): boolean {
  return !!p?.nome?.trim() && digitos(p.telefone).length >= 10;
}

export function checkoutMensalComCupom(email: string | null | undefined): string {
  const url = new URL(CHECKOUT_MENSAL);
  url.searchParams.set("coupon", CUPOM_PERFIL);
  if (email) {
    url.searchParams.set("email", email);
    url.searchParams.set("confirmEmail", email);
  }
  return url.toString();
}
