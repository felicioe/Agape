// Leitura do extrato OFX dos bancos: SGML (sem fechar as tags) ou XML, em UTF-8 ou Windows-1252.
export async function lerOFX(arquivo) {
  const b = await arquivo.arrayBuffer(); let t; try { t = new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { t = new TextDecoder('windows-1252').decode(b); } return interpretaOFX(t);
}
export function interpretaOFX(t) {
  if (!/<OFX>/i.test(t)) throw new Error('não é OFX');
  const limpa = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim(), campo = (s, k) => limpa(new RegExp(`<${k}>([^<\\r\\n]*)`, 'i').exec(s)?.[1] || '');
  const num = (s) => { s = s.replace(/\s/g, ''); return +(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s); }, data = (s) => { const m = /^(\d{4})(\d{2})(\d{2})/.exec(s); return m ? `${m[1]}-${m[2]}-${m[3]}` : ''; };
  const vistos = new Map(), itens = [];
  for (const p of t.split(/<STMTTRN>/i).slice(1)) {
    const x = p.split(/<\/STMTTRN>|<\/BANKTRANLIST>/i)[0], d = data(campo(x, 'DTPOSTED')); let v = num(campo(x, 'TRNAMT')); if (!d || !v) continue;
    if (/^DEBIT$/i.test(campo(x, 'TRNTYPE')) && v > 0) v = -v;
    const n = campo(x, 'NAME'), m = campo(x, 'MEMO'), desc = (n && m && !m.includes(n) ? `${n} ${m}` : m || n).slice(0, 200);
    // Alguns bancos repetem o FITID: a chave junta data, valor e descrição, e numera os iguais do mesmo arquivo.
    const k = [campo(x, 'FITID').slice(0, 60), d, v.toFixed(2), desc.slice(0, 80)].join('|'), i = (vistos.get(k) || 0) + 1; vistos.set(k, i); itens.push({ chave: i > 1 ? `${k}|${i}` : k, data: d, valor: v, descricao: desc });
  }
  const l = /<LEDGERBAL>([\s\S]*?)(<\/LEDGERBAL>|<AVAILBAL>|$)/i.exec(t)?.[1] || '', sb = campo(l, 'BALAMT');
  return { itens, saldo: sb === '' ? null : num(sb), dataSaldo: data(campo(l, 'DTASOF')) };
}
