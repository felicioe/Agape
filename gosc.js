// Lê, no próprio aparelho, o PDF "Relatório para aumento de salário" do sistema do GOSC.
const iso = (s) => s.split('/').reverse().join('-');
export async function linhasPDF(arquivo) {
  const p = await import('./lib/pdfjs-4.10.38.js'); p.GlobalWorkerOptions.workerSrc = new URL('lib/pdfjs-worker-4.10.38.js', location.href).href;
  const d = await p.getDocument({ data: await arquivo.arrayBuffer(), isEvalSupported: false }).promise, out = [];
  try {
    for (let n = 1; n <= d.numPages; n++) {
      const pg = await d.getPage(n), ls = []; for (const i of (await pg.getTextContent()).items) { if (!i.str.trim()) continue; const y = i.transform[5]; let l = ls.find((z) => Math.abs(z.y - y) < 3); if (!l) ls.push((l = { y, t: [] })); l.t.push({ x: i.transform[4], f: i.transform[4] + i.width, h: i.height || 8, s: i.str }); }
      for (const l of ls.sort((a, b) => b.y - a.y)) { let s = '', f = null; for (const i of l.t.sort((a, b) => a.x - b.x)) { if (f != null && i.x - f > i.h * 0.12) s += ' '; s += i.str ?? i.s; f = i.f; } out.push(s.replace(/\s+/g, ' ').trim()); }
    }
  } finally { d.destroy(); }
  return out;
}
export function lerRelatorio(linhas) {
  const ref = linhas.map((l) => /Refer[êe]ncia:\s*(\d\d\/\d\d\/\d{4})/.exec(l)?.[1]).find(Boolean); if (!ref || !linhas.some((l) => /interst[íi]cio de/i.test(l))) throw new Error('não é o relatório');
  const L = []; let r, sec;
  for (const l of linhas) {
    let m = /interst[íi]cio de (eleva[çc][ãa]o|exalta[çc][ãa]o) do irm[ãa]o (.+)/i.exec(l); if (m) { L.push((r = { grau: /^eleva/i.test(m[1]) ? 'Aprendiz' : 'Companheiro', nome: m[2].trim(), mapa: new Map() })); sec = null; continue; } if (!r) continue;
    if ((m = /^(\d{1,8}) .+? (\d\d\/\d\d\/\d{4}) (\d+) (\d+) (\d+)% ?\((?:Sim|Não)\) (\d+) (\d+) (\d+) ?\((?:Sim|Não)\) (\d+) ?\((?:Sim|Não)\)$/.exec(l))) { Object.assign(r, { cim: m[1], desde: iso(m[2]), qtd: +m[3], presencas: +m[4], sessoes: +m[6], camara: +m[7] }); continue; }
    if ((m = /Freq\. ?(\d+)% ?Sess[õo]es: ?(\d+) ?Meses: ?(\d+)/.exec(l))) { Object.assign(r, { meta_freq: +m[1], meta_sessoes: +m[2], meta_meses: +m[3] }); continue; }
    if ((m = /^(Últimos \d+ meses em|Histórico no)\b.*?(Câmara)?.*?(Aprendiz|Companheiro|Mestre)$/.exec(l))) { sec = { hist: /^Hist/.test(l), c: /Câmara/.test(l), g: m[3] }; continue; }
    if (sec && (m = /^\d+ ?(.*?) ?(\d\d\/\d\d\/\d{4}) ?(\d\d:\d\d) ?(Sim|Não)$/.exec(l))) { const k = iso(m[2]) + m[3] + m[1], x = r.mapa.get(k) || { d: iso(m[2]), h: m[3], n: m[1], g: sec.g, c: sec.c, p: m[4] == 'Sim' }; if (!sec.hist) x.u = 1; r.mapa.set(k, x); }
  }
  for (const x of L) {
    x.detalhe = [...x.mapa.values()].sort((a, b) => (b.d + b.h).localeCompare(a.d + a.h)); delete x.mapa; const q = (f) => x.detalhe.filter(f).length;
    // O detalhe precisa somar exatamente o resumo do próprio relatório.
    x.ok = !!x.cim && x.meta_meses > 0 && q((y) => y.u) == x.qtd && q((y) => y.u && y.p) == x.presencas && q((y) => y.p && !y.c && y.g == x.grau) == x.sessoes && q((y) => y.p && y.c) == x.camara; x.detalhe.forEach((y) => delete y.u);
  }
  return { ref: iso(ref), lista: L };
}
