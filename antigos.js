// Lê o Word antigo (DOC, 97 a 2003) e o Pages no próprio aparelho. Devolve o corpo em HTML ou, no Pages antigo, o PDF que já vem no arquivo.
// Figuras, notas de rodapé e tabelas do Pages não são lidas: nesse caso o corpo sai com data-falta.
const nova = () => new DOMParser().parseFromString('<body></body>', 'text/html');
const erro = (t) => Object.assign(new Error(t), { aviso: t });
const SENHA = 'O arquivo tem senha. Tire a senha e envie de novo.';
const TAGS = [['b', 'strong'], ['i', 'em'], ['u', 'u']];
// Texto com negrito, itálico e sublinhado; \n vira quebra de linha.
const poe = (d, alvo, t, e) => { let o = alvo; for (const [k, n] of TAGS) if (e[k]) { const w = d.createElement(n); o.append(w); o = w; } t.split('\n').forEach((x, i) => { if (i) o.append(d.createElement('br')); if (x) o.append(x); }); };
const classe = (p, al) => { if (al == 'c') p.className = 'centro'; else if (al == 'd') p.className = 'direita'; };

/* ---------- Word 97 a 2003 ---------- */
// Pastas internas do arquivo (Compound File Binary).
function pastas(buf) {
  const v = new DataView(buf), b = new Uint8Array(buf), u32 = (i) => v.getUint32(i, true), u16 = (i) => v.getUint16(i, true);
  if (u32(0) != 0xe011cfd0) throw erro('Este arquivo não é um documento do Word.');
  const S = 1 << u16(30), M = 1 << u16(32), sec = (n) => (n + 1) * S, fat = [], teto = buf.byteLength / S + 2, fs = [];
  for (let i = 0; i < 109; i++) fs.push(u32(76 + i * 4));
  for (let d = u32(68), k = 0; d < 0xfffffffa && k++ < teto; d = u32(sec(d) + S - 4)) for (let i = 0; i < S / 4 - 1; i++) fs.push(u32(sec(d) + i * 4));
  for (const f of fs) if (f < 0xfffffffa) for (let i = 0; i < S / 4; i++) fat.push(u32(sec(f) + i * 4));
  const cadeia = (n, t, passo) => { const l = []; for (let k = 0; n < 0xfffffffa && k++ < (buf.byteLength / passo) + 2; n = t[n]) l.push(n); return l; };
  const junta = (l, de, passo, ini, tam) => { const o = new Uint8Array(Math.max(l.length * passo, 0)); l.forEach((n, i) => o.set(de.subarray(ini(n), Math.min(ini(n) + passo, de.length)), i * passo)); return tam == null ? o : o.subarray(0, tam); };
  const grande = (n, tam) => junta(cadeia(n, fat, S), b, S, sec, tam), dir = grande(u32(48)), dv = new DataView(dir.buffer), E = {};
  let raiz; for (let i = 0; i + 128 <= dir.length; i += 128) { const n = dv.getUint16(i + 64, true); if (!n || n > 64) continue; const nome = new TextDecoder('utf-16le').decode(dir.subarray(i, i + n - 2)), x = { ini: dv.getUint32(i + 116, true), tam: dv.getUint32(i + 120, true) }; if (dir[i + 66] == 5) raiz = x; else E[nome] ??= x; }
  const mfb = grande(u32(60)), mfv = new DataView(mfb.buffer), mf = Array.from({ length: mfb.length / 4 }, (_, i) => mfv.getUint32(i * 4, true)), mini = raiz ? grande(raiz.ini, raiz.tam) : new Uint8Array(0);
  return (nome) => { const x = E[nome]; return !x ? null : x.tam < u32(56) ? junta(cadeia(x.ini, mf, M), mini, M, (n) => n * M, x.tam) : grande(x.ini, x.tam); };
}
// Percorre as propriedades (sprm) de um trecho.
function sprms(b, i, fim, f) {
  while (i + 2 <= fim) { const op = b[i] | b[i + 1] << 8, t = op >> 13; i += 2; let n = [1, 1, 2, 4, 2, 2, 0, 3][t]; if (t == 6) { if (op == 0xd608) { n = (b[i] | b[i + 1] << 8) + 1; } else n = b[i] + 1; } f(op, b[i], i); i += n; }
}
const letra = (e, base = {}) => (op, v) => { const k = { 0x835: 'b', 0x836: 'i', 0x83c: 'x' }[op]; if (k) e[k] = v == 0x80 ? !!base[k] : v == 0x81 ? !base[k] : !!v; else if (op == 0x2a3e) e.u = v > 0 && v != 5; };
const parag = (e) => (op, v) => { if (op == 0x2403 || op == 0x2461) e.al = ['', 'c', 'd'][v] || ''; else if (op == 0x2416) e.tab = v; else if (op == 0x2417) e.fimLinha = v; else if (op == 0x460b) e.lista = v; };

function deWord(buf) {
  const abre = pastas(buf), w = abre('WordDocument'); if (!w) throw erro('Este arquivo não é um documento do Word.');
  const v = new DataView(w.buffer, w.byteOffset, w.length), u16 = (i) => v.getUint16(i, true), u32 = (i) => v.getUint32(i, true), fl = u16(10);
  if (fl & 0x100) throw erro(SENHA); if (u16(2) < 193) throw erro('Este arquivo é de um Word anterior a 1997. Abra no Word e salve em PDF.');
  const t = abre(fl & 0x200 ? '1Table' : '0Table'), tv = new DataView(t.buffer, t.byteOffset, t.length), T16 = (i) => tv.getUint16(i, true), T32 = (i) => tv.getUint32(i, true), total = u32(0x4c);
  // Estilos: negrito e alinhamento que vêm do estilo do parágrafo.
  const est = []; { let i = u32(0xa2); const fim = i + u32(0xa6), h = T16(i), n = T16(i + 2), base = T16(i + 4); i += 2 + h;
    for (let k = 0; k < n && i + 2 <= fim; k++) { const cb = T16(i), s = i + 2; i = s + cb; if (cb < base) { est.push(null); continue; } const x = { sti: T16(s) & 0xfff, tipo: T16(s + 2) & 15, pai: T16(s + 2) >> 4, p: null, c: null }; let q = s + base; q += 2 + T16(q) * 2 + 2; const prox = () => { if ((q - s) & 1) q++; if (q + 2 > i) return null; const c = T16(q), r = [q + 2, q + 2 + c]; q = r[1]; return r; }; if (x.tipo == 1) { x.p = prox(); x.c = prox(); } est.push(x); } }
  const memo = {}, estilo = (n, prof = 0) => { if (memo[n]) return memo[n]; const x = est[n]; if (!x || prof > 12) return { c: {}, p: {} }; const pai = x.pai != 0xfff ? estilo(x.pai, prof + 1) : { c: {}, p: {} }, r = { c: { ...pai.c }, p: { ...pai.p }, sti: x.sti }; if (x.p) sprms(t, x.p[0] + 2, x.p[1], parag(r.p)); if (x.c) sprms(t, x.c[0], x.c[1], letra(r.c, pai.c)); return (memo[n] = r); };
  // Trechos de formatação, em ordem de posição no arquivo.
  const trechos = (o, ler) => { const ini = u32(o), n = (u32(o + 4) - 4) / 8, l = []; for (let k = 0; k < n; k++) { const pg = (T32(ini + (n + 1) * 4 + k * 4) & 0x3fffff) * 512; if (pg + 512 > w.length) continue; const c = w[pg + 511]; for (let j = 0; j < c; j++) l.push({ de: u32(pg + j * 4), ate: u32(pg + j * 4 + 4), ...ler(pg, c, j) }); } return l.sort((a, b) => a.de - b.de); };
  const CH = trechos(0xfa, (pg, c, j) => { const o = w[pg + (c + 1) * 4 + j] * 2; return { g: o ? [pg + o + 1, pg + o + 1 + w[pg + o]] : null }; });
  const PA = trechos(0x102, (pg, c, j) => { const o = w[pg + (c + 1) * 4 + j * 13] * 2; if (!o) return { st: 0, g: null }; let q = pg + o, n = w[q++]; n = n ? n * 2 - 1 : w[q++] * 2; return { st: u16(q), g: [q + 2, q + n] }; });
  const acha = (l, fc) => { let a = 0, z = l.length - 1; while (a <= z) { const m = (a + z) >> 1; if (fc < l[m].de) z = m - 1; else if (fc >= l[m].ate) a = m + 1; else return l[m]; } return null; };
  // Pedaços do texto (piece table).
  let c = u32(0x1a2); const cf = c + u32(0x1a6); while (c < cf && t[c] == 1) c += 3 + T16(c + 1); if (t[c] != 2) throw erro('Não foi possível ler este arquivo do Word.');
  const n = (T32(c + 1) - 4) / 12, pc = c + 5, L = [], cp = new TextDecoder('windows-1252');
  for (let k = 0; k < n; k++) { const a = T32(pc + k * 4), z = Math.min(T32(pc + k * 4 + 4), total), f = T32(pc + (n + 1) * 4 + k * 8 + 2), um = f & 0x40000000, ini = um ? (f & 0x3fffffff) >> 1 : f & 0x3fffffff; if (z <= a) continue; const s = (um ? cp : new TextDecoder('utf-16le')).decode(w.subarray(ini, ini + (z - a) * (um ? 1 : 2))); for (let i = 0; i < s.length; i++) L.push([s[i], ini + i * (um ? 1 : 2)]); }
  const d = nova(), B = d.body; let par = [], tab = null, lin = null, cel = [], lis = null, campo = 0, cod = [], falta = false;
  const fecha = (fc, sep) => {
    const x = acha(PA, fc), es = estilo(x?.st || 0), pp = { ...es.p }; if (x?.g) sprms(w, x.g[0], x.g[1], parag(pp));
    if (sep == '\x07' && pp.fimLinha) { if (lin && cel.length) lin.push(cel); if (lin?.length) { const tr = tab.insertRow(); for (const q of lin) tr.insertCell().append(...q); } lin = null; cel = []; par = []; return; }
    const h = x && x.st >= 1 && x.st <= 9 ? Math.min(6, x.st) : es.sti == 62 ? 1 : es.sti == 74 ? 3 : 0, vazio = !par.some((y) => y.t.trim());
    const e = d.createElement(h ? 'h' + h : pp.lista && !pp.tab ? 'li' : 'p'); classe(e, es.sti == 62 || es.sti == 74 ? 'c' : pp.al);
    for (const y of par) { const cc = { ...es.c }; if (y.g) sprms(w, y.g[0], y.g[1], letra(cc, es.c)); if (!cc.x) poe(d, e, y.t, h ? { i: cc.i, u: cc.u } : cc); } par = [];
    if (pp.tab) { if (!tab) { tab = d.createElement('table'); B.append(tab); } lin ??= []; if (!vazio || sep == '\x07') cel.push(e); if (sep == '\x07') { lin.push(cel); cel = []; } lis = null; return; }
    tab = lin = null; cel = []; if (vazio) return; if (e.nodeName == 'LI') { if (!lis) { lis = d.createElement('ul'); B.append(lis); } lis.append(e); } else { lis = null; B.append(e); }
  };
  for (const [ch, fc] of L) {
    if (ch == '\x13') { cod.push(1); campo++; continue; } if (ch == '\x14') { if (cod.length) { if (cod.pop()) campo--; cod.push(0); } continue; } if (ch == '\x15') { if (cod.pop()) campo--; continue; }
    if (ch == '\r' || ch == '\x07' || ch == '\x0c') { fecha(fc, ch); continue; } if (campo) continue;
    if (ch == '\x01' || ch == '\x02' || ch == '\x08') { falta = true; continue; }
    const y = { '\x0b': '\n', '\t': '    ', '\x1e': '-', '\x1f': '' }[ch] ?? (ch < ' ' ? '' : ch); if (!y) continue;
    const r = acha(CH, fc), u = par[par.length - 1]; if (u && u.r == r) u.t += y; else par.push({ t: y, r, g: r?.g });
  }
  if (par.length) fecha(L[L.length - 1][1], '\r'); if (falta) B.dataset.falta = 1; return B;
}
export async function deDOC(f, { rtf, docx }) {
  const h = new Uint8Array(await f.slice(0, 5).arrayBuffer()), s = String.fromCharCode(...h); // muitos arquivos .doc são, por dentro, RTF ou DOCX
  return s == '{\\rtf' ? rtf(f) : s.startsWith('PK') ? docx(f) : deWord(await f.arrayBuffer());
}

/* ---------- Pages ---------- */
// Pages atual: cada .iwa é Snappy com mensagens protobuf.
function solta(b) {
  const P = []; let i = 0;
  while (i + 4 <= b.length) {
    const n = b[i + 1] | b[i + 2] << 8 | b[i + 3] << 16, c = b.subarray(i + 4, i + 4 + n); i += 4 + n; let j = 0, tam = 0, s = 0; do { tam += (c[j] & 127) * 2 ** s; s += 7; } while (c[j++] & 128); if (tam > 1 << 26) throw erro('O arquivo do Pages está com defeito.'); const o = new Uint8Array(tam); let k = 0;
    while (j < c.length) { const t = c[j++], q = t & 3; let l, d; if (!q) { l = t >> 2; if (l > 59) { const m = l - 59; l = 0; for (let x = 0; x < m; x++) l += c[j++] * 2 ** (8 * x); } l++; o.set(c.subarray(j, j + l), k); j += l; k += l; continue; } if (q == 1) { l = (t >> 2 & 7) + 4; d = (t >> 5) << 8 | c[j++]; } else { l = (t >> 2) + 1; d = c[j] | c[j + 1] << 8; j += 2; if (q == 3) { d += (c[j] | c[j + 1] << 8) * 65536; j += 2; } } for (; l--; k++) o[k] = o[k - d]; }
    P.push(o);
  }
  const r = new Uint8Array(P.reduce((a, x) => a + x.length, 0)); let k = 0; for (const x of P) { r.set(x, k); k += x.length; } return r;
}
const varint = (b, i) => { let r = 0, s = 1; for (;;) { const x = b[i++]; r += (x & 127) * s; s *= 128; if (!(x & 128)) return [r, i]; } };
// Campos de uma mensagem: { número: [valores] }.
const campos = (b) => { const o = {}; let i = 0, k, x; while (i < b.length) { [k, i] = varint(b, i); const t = k & 7; if (!t) [x, i] = varint(b, i); else if (t == 2) { let n; [n, i] = varint(b, i); x = b.subarray(i, i + n); i += n; } else if (t == 1 || t == 5) { const n = t == 1 ? 8 : 4; x = b.subarray(i, i + n); i += n; } else break; (o[Math.floor(k / 8)] ??= []).push(x); } return o; };
const u8 = (b) => new TextDecoder().decode(b), ref = (b) => (b ? campos(b)[1]?.[0] : null);

export async function dePAGES(f) {
  let z; try { z = await window.JSZip.loadAsync(f); } catch { throw erro('Não foi possível abrir este arquivo do Pages. Se ele tem senha, tire a senha e envie de novo.'); }
  const acha = (re, y = z) => Object.values(y.files).filter((x) => !x.dir && re.test(x.name)), pdf = acha(/(^|\/)QuickLook\/Preview\.pdf$/i)[0];
  if (pdf) return new Blob([await pdf.async('uint8array')], { type: 'application/pdf' });
  if (acha(/(^|\/)\.iwpv2$/).length) throw erro(SENHA);
  const ind = acha(/(^|\/)Index\.zip$/i)[0], y = ind ? await window.JSZip.loadAsync(await ind.async('uint8array')) : z, iwa = acha(/\.iwa$/i, y); if (!iwa.length) throw erro('Este Pages é antigo ou tem senha. Abra no Pages, escolha Exportar e salve em PDF.');
  const O = new Map(), txt = [];
  for (const a of iwa) { if (/\/Tables\//.test(a.name)) continue; const b = solta(await a.async('uint8array')); let i = 0, n; while (i < b.length) { [n, i] = varint(b, i); const h = campos(b.subarray(i, i + n)); i += n; for (const m of h[2] || []) { const q = campos(m), tipo = q[1]?.[0], p = b.subarray(i, i + (q[3]?.[0] || 0)); i += p.length; if (tipo == 2001 || tipo == 2005) txt.push(campos(p)); else if (tipo == 2021 || tipo == 2022) O.set(h[1][0], campos(p)); } } }
  const com = txt.filter((x) => x[3]), corpo = com.filter((x) => x[1]?.[0] === 0), usa = corpo.length ? corpo : com.filter((x) => !x[1] || x[1][0] == 3); if (!usa.length) throw erro('Não encontrei texto neste arquivo do Pages. Envie em PDF.');
  // Estilo com herança: negrito, itálico, sublinhado e alinhamento.
  const estilo = (id, prof = 0) => { const x = O.get(id); if (!x || prof > 12) return {}; const sup = x[1] ? campos(x[1][0]) : {}, r = estilo(ref(sup[3]?.[0]), prof + 1), nome = sup[1] ? u8(sup[1][0]) : '', c = x[11] ? campos(x[11][0]) : {}, p = x[12] ? campos(x[12][0]) : {}; if (nome) r.nome = nome; if (c[5]) { const fo = u8(c[5][0]); r.b = /bold|black|heavy/i.test(fo); r.i = /italic|oblique/i.test(fo); } if (c[1]) r.b = !!c[1][0]; if (c[2]) r.i = !!c[2][0]; if (c[11]) r.u = !!c[11][0]; if (p[1]) r.al = ['', 'd', 'c'][p[1][0]] || ''; return r; };
  const faixas = (b) => (b ? (campos(b)[1] || []).map((x) => { const q = campos(x); return [q[1]?.[0] || 0, ref(q[2]?.[0])]; }) : []), em = (l, i) => { let r = null; for (const x of l) { if (x[0] > i) break; r = x[1]; } return r; };
  const d = nova(), B = d.body;
  for (const x of usa) {
    const s = x[3].map(u8).join(''), P = faixas(x[5]?.[0]), C = faixas(x[8]?.[0]); let i = 0; if (s.includes('\ufffc')) B.dataset.falta = 1;
    for (const l of s.split(/[\n\u2029\u0004\u0005]/)) {
      const e = estilo(em(P, i)), fim = i + l.length, tit = /^(title|t[ií]tulo)\b/i.test(e.nome || ''), sub = /^(heading|subtitle|cabe[cç]alho|subt[ií]tulo)/i.test(e.nome || '') && !/header/i.test(e.nome);
      if (l.replace(/\ufffc/g, '').trim()) { const h = d.createElement(tit ? 'h1' : sub ? 'h2' : 'p'); classe(h, e.al); const cortes = [i, ...C.map((q) => q[0]).filter((q) => q > i && q < fim), fim]; for (let k = 0; k + 1 < cortes.length; k++) { const id = em(C, cortes[k]), c = id ? { ...e, ...estilo(id) } : e; poe(d, h, s.slice(cortes[k], cortes[k + 1]).replace(/\ufffc/g, '').replace(/[\u2028\u000b]/g, '\n').replace(/\t/g, '    '), h.nodeName == 'P' ? c : { i: c.i, u: c.u }); } B.append(h); }
      i = fim + 1;
    }
  }
  return B;
}
