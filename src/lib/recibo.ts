import jsPDF from "jspdf";
import { formatCurrency } from "./format";

// Recibo de atendimentos para o paciente pedir reembolso ao plano de saúde.
// Segue o modelo que os profissionais já usam: dados do paciente, tabela com
// data, horários, local e valor de cada sessão (com espaço para a assinatura
// do paciente), valor total, declaração de recebimento e os dados do
// profissional que o plano exige (nome, CREFITO e CPF). Documento sóbrio,
// pensado para impressão.

export type ReciboSessao = {
  scheduled_at: string;
  duration_min: number;
  valor_cobrado: number | null;
};

export type ReciboData = {
  pacienteNome: string;
  pacienteCpf: string | null;
  diagnostico: string | null;
  objetivos: string | null;
  local: string | null;
  // Quem pagou, quando não é o próprio paciente (ex.: filho ou filha).
  pagadorNome: string | null;
  pagadorCpf: string | null;
  cidade: string | null;
  assinaturaPaciente: boolean;
  sessoes: ReciboSessao[];
  profissional: {
    nome: string | null;
    crefito: string | null;
    cpf: string | null;
    telefone: string | null;
  } | null;
};

const INK: [number, number, number] = [20, 28, 36];
const MUTED: [number, number, number] = [100, 112, 120];
const LINE: [number, number, number] = [60, 70, 78];
const HEAD_FILL: [number, number, number] = [236, 242, 242];

const PAGE_HEIGHT = 297;
const PAGE_WIDTH = 210;
const MARGIN_X = 18;
const MARGIN_BOTTOM = 20;
const MAX_WIDTH = PAGE_WIDTH - MARGIN_X * 2;
const FONT = "helvetica";

const MESES = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];
const DIAS = [
  "domingo",
  "segunda-feira",
  "terça-feira",
  "quarta-feira",
  "quinta-feira",
  "sexta-feira",
  "sábado",
];

const dd = (n: number) => String(n).padStart(2, "0");
const hora = (d: Date) => `${dd(d.getHours())}:${dd(d.getMinutes())}`;
const capitalizar = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// "Outubro de 2026" quando todas as sessões são do mesmo mês; senão o intervalo.
export function periodoRecibo(datas: Date[]): string {
  if (datas.length === 0) return "";
  const ord = [...datas].sort((a, b) => a.getTime() - b.getTime());
  const a = ord[0];
  const b = ord[ord.length - 1];
  if (a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear()) {
    return `${capitalizar(MESES[a.getMonth()])} de ${a.getFullYear()}`;
  }
  const f = (d: Date) => `${dd(d.getDate())}/${dd(d.getMonth() + 1)}/${d.getFullYear()}`;
  return `${f(a)} a ${f(b)}`;
}

// ---------- Valor por extenso (reais e centavos) ----------
const UNIDADES = [
  "zero",
  "um",
  "dois",
  "três",
  "quatro",
  "cinco",
  "seis",
  "sete",
  "oito",
  "nove",
  "dez",
  "onze",
  "doze",
  "treze",
  "quatorze",
  "quinze",
  "dezesseis",
  "dezessete",
  "dezoito",
  "dezenove",
];
const DEZENAS = [
  "",
  "",
  "vinte",
  "trinta",
  "quarenta",
  "cinquenta",
  "sessenta",
  "setenta",
  "oitenta",
  "noventa",
];
const CENTENAS = [
  "",
  "cento",
  "duzentos",
  "trezentos",
  "quatrocentos",
  "quinhentos",
  "seiscentos",
  "setecentos",
  "oitocentos",
  "novecentos",
];

function ate999(n: number): string {
  if (n === 100) return "cem";
  const c = Math.floor(n / 100);
  const resto = n % 100;
  const partes: string[] = [];
  if (c) partes.push(CENTENAS[c]);
  if (resto) {
    if (resto < 20) partes.push(UNIDADES[resto]);
    else {
      const d = Math.floor(resto / 10);
      const u = resto % 10;
      partes.push(u ? `${DEZENAS[d]} e ${UNIDADES[u]}` : DEZENAS[d]);
    }
  }
  return partes.join(" e ");
}

function inteiroPorExtenso(n: number): string {
  if (n === 0) return "zero";
  const milhoes = Math.floor(n / 1_000_000);
  const milhares = Math.floor((n % 1_000_000) / 1000);
  const resto = n % 1000;
  const grupos: string[] = [];
  if (milhoes) grupos.push(milhoes === 1 ? "um milhão" : `${ate999(milhoes)} milhões`);
  if (milhares) grupos.push(milhares === 1 ? "mil" : `${ate999(milhares)} mil`);
  if (resto) grupos.push(ate999(resto));
  if (grupos.length === 1) return grupos[0];
  // "e" antes do último grupo quando ele é < 100 ou centena redonda
  // (mil e cinquenta, mil e duzentos); senão só espaço (mil cento e vinte).
  const ultimo = grupos.pop()!;
  const usaE = resto > 0 && (resto < 100 || resto % 100 === 0);
  return `${grupos.join(" ")}${usaE ? " e " : " "}${ultimo}`;
}

export function valorPorExtenso(valor: number): string {
  const centavosTotal = Math.round(valor * 100);
  const reais = Math.floor(centavosTotal / 100);
  const centavos = centavosTotal % 100;
  const partes: string[] = [];
  if (reais > 0) {
    const redondoMilhao = reais % 1_000_000 === 0;
    partes.push(
      `${inteiroPorExtenso(reais)}${redondoMilhao ? " de" : ""} ${reais === 1 ? "real" : "reais"}`,
    );
  }
  if (centavos > 0)
    partes.push(`${inteiroPorExtenso(centavos)} ${centavos === 1 ? "centavo" : "centavos"}`);
  if (partes.length === 0) return "zero reais";
  return partes.join(" e ");
}

// ---------- PDF ----------
export function generateReciboPdf(data: ReciboData): Blob {
  const doc = new jsPDF();
  const setColor = (c: [number, number, number]) => doc.setTextColor(c[0], c[1], c[2]);
  let y = 24;

  const novaPagina = () => {
    doc.addPage();
    y = 20;
  };
  const ensureSpace = (h: number) => {
    if (y + h > PAGE_HEIGHT - MARGIN_BOTTOM) novaPagina();
  };

  const sessoes = [...data.sessoes].sort(
    (a, b) => new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime(),
  );
  const datas = sessoes.map((s) => new Date(s.scheduled_at));
  const total = sessoes.reduce((acc, s) => acc + Number(s.valor_cobrado ?? 0), 0);
  const periodo = periodoRecibo(datas);

  // ---- Título ----
  doc.setFont(FONT, "bold");
  doc.setFontSize(14);
  setColor(INK);
  doc.text("RECIBO DE ATENDIMENTOS DE FISIOTERAPIA", PAGE_WIDTH / 2, y, { align: "center" });
  y += 9;
  if (periodo) {
    doc.setFont(FONT, "normal");
    doc.setFontSize(11);
    setColor(MUTED);
    doc.text(`Acompanhamento fisioterapêutico — ${periodo}`, PAGE_WIDTH / 2, y, {
      align: "center",
    });
  }
  y += 14;

  // ---- Dados do paciente: "Rótulo: valor" com quebra de linha ----
  const campo = (rotulo: string, valor: string) => {
    doc.setFontSize(10.5);
    doc.setFont(FONT, "bold");
    const rotuloTxt = `${rotulo}: `;
    const wRotulo = doc.getTextWidth(rotuloTxt);
    doc.setFont(FONT, "normal");
    // Primeira linha divide espaço com o rótulo; as seguintes usam a largura toda.
    const primeira = doc.splitTextToSize(valor, MAX_WIDTH - wRotulo) as string[];
    const primeiraLinha = primeira[0] ?? "";
    const restoTxt = valor.slice(primeiraLinha.length).trim();
    const demais = restoTxt ? (doc.splitTextToSize(restoTxt, MAX_WIDTH) as string[]) : [];
    ensureSpace(6 + demais.length * 5.2);
    doc.setFont(FONT, "bold");
    setColor(INK);
    doc.text(rotuloTxt, MARGIN_X, y);
    doc.setFont(FONT, "normal");
    doc.text(primeiraLinha, MARGIN_X + wRotulo, y);
    for (const linha of demais) {
      y += 5.2;
      doc.text(linha, MARGIN_X, y);
    }
    y += 8;
  };

  campo("Paciente", data.pacienteNome);
  if (data.pacienteCpf?.trim()) campo("CPF do paciente", data.pacienteCpf.trim());
  if (data.diagnostico?.trim())
    campo("Diagnóstico", data.diagnostico.trim().replace(/\s*\n+\s*/g, "; "));
  if (data.objetivos?.trim()) {
    const itens = data.objetivos
      .split("\n")
      .map((l) => l.replace(/^\s*[-•*]\s*/, "").trim())
      .filter(Boolean)
      // Itens viram uma frase só: minúscula depois do ";" (siglas ficam como estão).
      .map((l, i) =>
        i > 0 && !/^\p{Lu}{2}/u.test(l) ? l.charAt(0).toLowerCase() + l.slice(1) : l,
      );
    campo("Objetivos terapêuticos", itens.join("; ").replace(/[.;]\s*;/g, ";"));
  }
  y += 4;

  // ---- Tabela de atendimentos ----
  ensureSpace(30);
  doc.setFont(FONT, "bold");
  doc.setFontSize(11);
  setColor(INK);
  doc.text(`ATENDIMENTOS — ${periodo.toUpperCase()}`, PAGE_WIDTH / 2, y, { align: "center" });
  y += 6;

  const colunas: Array<{ titulo: string; w: number }> = data.assinaturaPaciente
    ? [
        { titulo: "Data do atendimento", w: 36 },
        { titulo: "Horário inicial", w: 19 },
        { titulo: "Horário final", w: 19 },
        { titulo: "Local", w: 48 },
        { titulo: "Valor", w: 24 },
        { titulo: "Assinatura do paciente", w: 28 },
      ]
    : [
        { titulo: "Data do atendimento", w: 40 },
        { titulo: "Horário inicial", w: 22 },
        { titulo: "Horário final", w: 22 },
        { titulo: "Local", w: 66 },
        { titulo: "Valor", w: 24 },
      ];
  const padX = 2.2;
  const lineH = 4.3;
  doc.setDrawColor(LINE[0], LINE[1], LINE[2]);
  doc.setLineWidth(0.25);

  const desenharLinha = (celulas: string[][], cabecalho: boolean) => {
    doc.setFont(FONT, cabecalho ? "bold" : "normal");
    doc.setFontSize(cabecalho ? 8.8 : 9.2);
    const linhas = celulas.map((c, i) =>
      c.flatMap((t) => doc.splitTextToSize(t, colunas[i].w - padX * 2) as string[]),
    );
    const h = Math.max(...linhas.map((l) => l.length)) * lineH + 4;
    if (y + h > PAGE_HEIGHT - MARGIN_BOTTOM) {
      novaPagina();
      if (!cabecalho) desenharCabecalho();
      doc.setFont(FONT, cabecalho ? "bold" : "normal");
      doc.setFontSize(cabecalho ? 8.8 : 9.2);
    }
    let x = MARGIN_X;
    colunas.forEach((col, i) => {
      if (cabecalho) {
        doc.setFillColor(HEAD_FILL[0], HEAD_FILL[1], HEAD_FILL[2]);
        doc.rect(x, y, col.w, h, "FD");
      } else {
        doc.rect(x, y, col.w, h, "S");
      }
      setColor(INK);
      linhas[i].forEach((t, k) => doc.text(t, x + padX, y + 4.6 + k * lineH));
      x += col.w;
    });
    y += h;
  };
  const desenharCabecalho = () =>
    desenharLinha(
      colunas.map((c) => [c.titulo]),
      true,
    );

  desenharCabecalho();
  for (const s of sessoes) {
    const ini = new Date(s.scheduled_at);
    const fim = new Date(ini.getTime() + (s.duration_min || 60) * 60000);
    const celulas = [
      [`${dd(ini.getDate())}/${dd(ini.getMonth() + 1)} — ${DIAS[ini.getDay()]}`],
      [hora(ini)],
      [hora(fim)],
      (data.local?.trim() || "—").split(/\r?\n/),
      [formatCurrency(Number(s.valor_cobrado ?? 0))],
    ];
    if (data.assinaturaPaciente) celulas.push([""]);
    desenharLinha(celulas, false);
  }
  y += 9;

  // ---- Total ----
  ensureSpace(10);
  doc.setFont(FONT, "bold");
  doc.setFontSize(11);
  setColor(INK);
  doc.text(`VALOR TOTAL: ${formatCurrency(total)}`, MARGIN_X, y);
  y += 10;

  // ---- Declaração de recebimento ----
  const pagador = data.pagadorNome?.trim() || data.pacienteNome;
  const pagadorCpf = data.pagadorNome?.trim() ? data.pagadorCpf?.trim() : data.pacienteCpf?.trim();
  const n = sessoes.length;
  const outroPagador = !!data.pagadorNome?.trim() && data.pagadorNome.trim() !== data.pacienteNome;
  const declaracao =
    `Recebi de ${pagador}${pagadorCpf ? `, CPF ${pagadorCpf},` : ""} a importância de ` +
    `${formatCurrency(total)} (${valorPorExtenso(total)}), referente a ${n} ${n === 1 ? "sessão" : "sessões"} ` +
    `de fisioterapia${outroPagador ? ` prestadas a ${data.pacienteNome}` : ""}, ` +
    `conforme ${n === 1 ? "detalhado" : "detalhadas"} acima.`;
  doc.setFont(FONT, "normal");
  doc.setFontSize(10.5);
  const linhasDecl = doc.splitTextToSize(declaracao, MAX_WIDTH) as string[];
  ensureSpace(linhasDecl.length * 5.4 + 4);
  linhasDecl.forEach((l) => {
    doc.text(l, MARGIN_X, y);
    y += 5.4;
  });
  y += 4;

  const hoje = new Date();
  const dataEmissao = `${hoje.getDate()} de ${MESES[hoje.getMonth()]} de ${hoje.getFullYear()}`;
  doc.text(`${data.cidade?.trim() ? `${data.cidade.trim()}, ` : ""}${dataEmissao}.`, MARGIN_X, y);
  y += 8;

  // ---- Assinatura do profissional ----
  const p = data.profissional;
  const linhasProf = [
    p?.nome?.trim() || null,
    `Fisioterapeuta${p?.crefito?.trim() ? ` — CREFITO ${p.crefito.trim()}` : ""}`,
    p?.cpf?.trim() ? `CPF: ${p.cpf.trim()}` : null,
    p?.telefone?.trim() ? `Telefone: ${p.telefone.trim()}` : null,
  ].filter((l): l is string => !!l);
  ensureSpace(22 + linhasProf.length * 6.5);
  y += 16;
  const cx = PAGE_WIDTH / 2;
  doc.line(cx - 55, y, cx + 55, y);
  y += 7;
  doc.setFontSize(10.5);
  linhasProf.forEach((l, i) => {
    doc.setFont(FONT, i === 0 && p?.nome?.trim() ? "bold" : "normal");
    setColor(INK);
    doc.text(l, cx, y, { align: "center" });
    y += 6.5;
  });

  // ---- Rodapé discreto em todas as páginas ----
  const paginas = doc.getNumberOfPages();
  for (let i = 1; i <= paginas; i++) {
    doc.setPage(i);
    doc.setFont(FONT, "normal");
    doc.setFontSize(7.5);
    setColor(MUTED);
    const txt =
      paginas > 1 ? `Gerado via FisioGO · página ${i} de ${paginas}` : "Gerado via FisioGO";
    doc.text(txt, PAGE_WIDTH / 2, PAGE_HEIGHT - 10, { align: "center" });
  }

  return doc.output("blob");
}
