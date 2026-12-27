// Prestação de contas em PDF: de um ágape ou do mês no Caixa.
import { pdfDe } from './converte.js';
export function modContas(X) {
  const { esc, R, toast, voltar, cota, parts, ev, DL } = X, cent = (n) => Math.round(n * 100) / 100, DA = (d) => d.split('-').reverse().join('/'), soma = (l, f) => cent(l.reduce((a, x) => a + +f(x), 0));
  let pronto = null; // { b: arquivo, n: nome }
  const img = async () => { const b = await (await fetch('img/icone-192.png')).blob(); return new Promise((o) => { const r = new FileReader(); r.onload = () => o(r.result); r.readAsDataURL(b); }); };
  const AZ = '#053659', cab = { fillColor: AZ, color: '#fff', bold: true }, d = (t, x = {}) => ({ text: t, alignment: 'right', noWrap: true, ...x });
  const tabela = (tit, cols, linhas, total) => [{ text: tit, bold: true, fontSize: 13, color: AZ, margin: [0, 14, 0, 5] }, { table: { headerRows: 1, dontBreakRows: true, widths: cols.map((_, i) => (i ? 'auto' : '*')), body: [cols.map((c, i) => ({ text: c, ...cab, alignment: i ? 'right' : 'left' })), ...linhas.map((l) => l.map((c, i) => (i ? d(c) : { text: c }))), ...(total ? [total.map((c, i) => (i ? d(c, { bold: true, fillColor: '#f1eee4' }) : { text: c, bold: true, fillColor: '#f1eee4' }))] : [])] }, layout: { hLineWidth: () => 0.5, vLineWidth: () => 0, hLineColor: () => '#cfc9b8', paddingTop: () => 5, paddingBottom: () => 5 } }];
  const monta = async (titulo, sub, corpo, ass) => pdfDe({ info: { title: titulo, author: 'Cavaleiros de Adonhiram nº 204' }, pageMargins: [56, 48, 56, 56], defaultStyle: { font: 'T', fontSize: 11, lineHeight: 1.2 }, footer: (a, b) => ({ text: `Emitido em ${DA(X.hoje())} · ${a} de ${b}`, alignment: 'center', fontSize: 9, color: '#4d5a6e', margin: [0, 18, 0, 0] }),
    content: [{ columns: [{ image: await img(), width: 62 }, { stack: [{ text: 'A∴R∴L∴S∴ Cavaleiros de Adonhiram nº 204', color: '#4d5a6e' }, { text: titulo, bold: true, fontSize: 18, color: AZ }, ...sub.map((t) => ({ text: t }))], margin: [14, 2, 0, 0] }] }, ...corpo, ...(ass ? [{ stack: [{ canvas: [{ type: 'line', x1: 0, y1: 0, x2: 220, y2: 0, lineWidth: 0.7 }] }, { text: 'Ir∴ ' + ass.nome, margin: [0, 4, 0, 0] }, { text: ass.cargo, fontSize: 9.5, color: '#4d5a6e' }], margin: [0, 54, 0, 0], unbreakable: true }] : [])] });
  const assina = (data) => { const g = X.cargo('Mestre de Banquetes', data); return g && { nome: g.nome, cargo: 'Mestre de Banquetes' }; };

  // Números do ágape, sem nomes: o PDF pode ser enviado ao grupo sem expor quem está pendente.
  const doEvento = (e) => {
    const T = X.T, p = parts(e.id).filter((x) => /A/.test(x.resposta)), q = cota(e), pv = (x) => T.priv[x.id] || {}, G = { loja: [], pago: [], conta: [], falta: [] }; if (e.cobranca != 'gratuito') for (const x of p) { const v = pv(x); G[v.pagador == 'loja' ? 'loja' : v.pago_em ? 'pago' : v.na_conta ? 'conta' : 'falta'].push(x); }
    const pago = soma(G.pago, (x) => pv(x).valor_pago ?? q), loja = cent(G.loja.length * q), conta = cent(G.conta.length * q), falta = cent(G.falta.length * q), desp = soma(T.desp, (x) => x.valor), rec = cent(pago + (e.reembolso_em ? loja : 0)), prev = cent(pago + loja + conta + falta);
    const l = [['Recebido por Pix', G.pago.length, pago], [`Cortesias pagas pela Loja${e.reembolso_em ? ', já reembolsadas' : ', a reembolsar'}`, G.loja.length, loja], ['Lançado na conta corrente dos irmãos', G.conta.length, conta], ['A receber', G.falta.length, falta]].filter((x) => x[1]);
    return { p, q, l, prev, rec, desp, res: cent(prev - desp), caixa: cent(rec - desp) };
  };
  const evento = async () => {
    const e = ev(X.V.id), n = doEvento(e), T = X.T, gr = e.cobranca == 'gratuito';
    const corpo = [...(gr ? [{ text: 'Ágape gratuito para os participantes.', margin: [0, 14, 0, 0] }] : tabela('Receitas', ['Origem', 'Pessoas', 'Valor'], n.l.map((x) => [x[0], String(x[1]), R(x[2])]), ['Total', String(n.p.length), R(n.prev)])), ...tabela('Despesas', ['Descrição', 'Valor'], T.desp.length ? T.desp.map((x) => [x.descricao, R(x.valor)]) : [['Nenhuma despesa lançada', R(0)]], ['Total', R(n.desp)]), ...tabela('Resultado', ['', 'Valor'], [['Receitas', R(n.prev)], ['Despesas', R(-n.desp)]], [n.res < 0 ? 'Falta' : 'Sobra', R(n.res)]), ...(n.caixa != n.res ? [{ text: `Em caixa até agora, contando só o que já foi recebido: ${R(n.caixa)}.`, margin: [0, 8, 0, 0] }] : [])];
    const dia = DL(e.data); pronto = { n: `Prestacao de contas ${e.data}`, b: await monta('Prestação de contas', [e.nome, `${dia[0].toUpperCase() + dia.slice(1)} de ${e.data.slice(0, 4)}`, `${n.p.length} participante${n.p.length == 1 ? "" : "s"}${gr ? '' : `, ${R(n.q)} por pessoa`}`], corpo, assina(e.data)) };
  };
  // Mês do Caixa: recebe do caixa.js os lançamentos já agrupados.
  X.contasDoMes = async (nomeMes, k, abre, fim, l) => {
    const dep = l.filter((g) => g.valor > 0), pg = l.filter((g) => g.valor < 0), li = (g) => [`${DA(g.data)}  ${g.t}${g.sub ? `\n${g.sub}` : ''}`, R(Math.abs(g.valor))], ult = `${k}-28`;
    pronto = { n: `Caixa do Agape ${k}`, b: await monta('Caixa do Ágape', [nomeMes[0].toUpperCase() + nomeMes.slice(1)], [...tabela('Resumo', ['', 'Valor'], [['Saldo no início', R(abre)], ['Entradas', R(soma(dep, (g) => g.valor))], ['Saídas', R(soma(pg, (g) => g.valor))]], ['Saldo no fim', R(fim)]), ...(dep.length ? tabela('Entradas', ['Data e origem', 'Valor'], dep.map(li)) : []), ...(pg.length ? tabela('Saídas', ['Data e destino', 'Valor'], pg.map(li)) : [])], assina(ult < X.hoje() ? ult : X.hoje())) };
  };
  X.botoesPDF = () => `<div class="rowb">${navigator.canShare?.({ files: [new File(['x'], 'x.pdf', { type: 'application/pdf' })] }) ? '<button class="btn p" data-a="pdfenvia">Enviar PDF</button>' : ''}<button class="btn" data-a="pdfbaixa">Baixar PDF</button></div>`;
  X.evento.push((e) => (e.tem_agape && /fechado|encerrado/.test(e.status) ? `<div class="rowb"><button class="btn" data-a="ir" data-s="evcontas" data-id="${e.id}">Prestação de contas em PDF</button></div>` : ''));
  return {
    PAI: { evcontas: 'eventos' }, CAR: { evcontas: async () => { X.T.desp = await X.lerDesp(X.V.id); await evento(); } },
    AD: { evcontas() { const e = ev(X.V.id), n = doEvento(e); return `${voltar('evd', e.id)}<h1>Prestação de contas</h1><p>${esc(e.nome)}, ${DA(e.data)}</p>${[...n.l.map((x) => [`${x[0]} (${x[1]})`, x[2]]), ['Despesas', -n.desp], [n.res < 0 ? 'Falta' : 'Sobra', n.res]].map(([t, v], i, a) => `<div class="li"><span>${i == a.length - 1 ? `<b>${t}</b>` : t}</span><b class="v ${i == a.length - 1 ? (v < 0 ? 'bad' : 'ok') : ''}">${R(v)}</b></div>`).join('')}${X.botoesPDF()}<p class="sm mut">O PDF mostra só os totais, sem o nome de quem está pendente.</p>`; } },
    A: {
      async pdfenvia() { const f = new File([pronto.b], pronto.n + '.pdf', { type: 'application/pdf' }); try { await navigator.share({ files: [f] }); } catch (e) { if (e.name != 'AbortError') toast('Não foi possível abrir o compartilhamento. Use Baixar.'); } },
      pdfbaixa() { const a = document.createElement('a'), u = URL.createObjectURL(pronto.b); a.href = u; a.download = pronto.n + '.pdf'; a.click(); setTimeout(() => URL.revokeObjectURL(u), 9e3); },
    },
  };
}
