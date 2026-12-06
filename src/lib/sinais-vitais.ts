// Sinais vitais fixos da evolução (PA, SpO2, FC). Não têm coluna própria no
// banco: ficam nas primeiras linhas de sessions.notes_evolucao, no formato
// que os profissionais já escreviam à mão ("PA: 150x100 mmHg", "SpO2: 94%",
// "FC: 98 bpm"). Assim evoluções antigas continuam valendo e o relatório em
// PDF (billing-report.ts) já mostra essas linhas no cabeçalho da sessão.

export type Evolucao = { pa: string; spo2: string; fc: string; texto: string };

const RE_PA =
  /^(?:PA|P\.A\.)(?![a-z])\s*[:=]?\s*(\d{1,3}\s*[x/]\s*\d{1,3})\s*(?:mm\s*hg)?\s*[.,;]?$/i;
const RE_SPO2 = /^(?:SpO2|SpO₂|SatO2)\s*[:=]?\s*(\d{2,3})\s*%?\s*[.,;]?$/i;
const RE_FC = /^FC(?![a-z])\s*[:=]?\s*(\d{2,3})\s*(?:bpm)?\s*[.,;]?$/i;

const limparPa = (v: string) =>
  v
    .replace(/mm\s*hg/i, "")
    .replace(/[.,;]+$/, "")
    .replace(/\s+/g, "")
    .replace("/", "x");
const soNumero = (v: string) => (v.match(/\d+(?:[.,]\d+)?/)?.[0] ?? "").replace(",", ".");

// Lê PA/SpO2/FC das primeiras linhas, quando cada um está sozinho na linha
// ("PA: 150x100mmHg", "SpO2 94%", "FC: 98bpm"). Linhas em outro formato, o
// que vier depois e sinais escritos no meio do texto ficam no texto livre.
export function lerEvolucao(notas: string | null | undefined): Evolucao {
  const ev: Evolucao = { pa: "", spo2: "", fc: "", texto: "" };
  const linhas = (notas ?? "").split(/\r?\n/);
  let i = 0;
  for (; i < linhas.length; i++) {
    const l = linhas[i].trim();
    if (!l) continue;
    if (l.length > 40) break;
    let m: RegExpMatchArray | null;
    if (!ev.pa && (m = l.match(RE_PA))) ev.pa = limparPa(m[1]);
    else if (!ev.spo2 && (m = l.match(RE_SPO2))) ev.spo2 = soNumero(m[1]);
    else if (!ev.fc && (m = l.match(RE_FC))) ev.fc = soNumero(m[1]);
    else break;
  }
  ev.texto = linhas.slice(i).join("\n").trim();
  return ev;
}

export function montarEvolucao(ev: Evolucao): string {
  const linhas: string[] = [];
  if (ev.pa.trim()) linhas.push(`PA: ${limparPa(ev.pa)} mmHg`);
  if (ev.spo2.trim()) linhas.push(`SpO2: ${soNumero(ev.spo2) || ev.spo2.trim()}%`);
  if (ev.fc.trim()) linhas.push(`FC: ${soNumero(ev.fc) || ev.fc.trim()} bpm`);
  if (ev.texto.trim()) linhas.push(ev.texto.trim());
  return linhas.join("\n");
}
