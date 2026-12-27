// Interstício: resumo do irmão no grau e as sessões em detalhe, conforme o último relatório do GOSC.
export function modIntersticio(X) {
  const { db, esc, hoje, ok, pe, voltar } = X;
  const DA = (s) => s.split('-').reverse().join('/'), s = (n, a, b) => `${n} ${n == 1 ? a : b}`;
  // Data em que completa o tempo no grau; dia 31 cai no último dia do mês.
  const soma = (d, m) => { const [a, b, c] = d.split('-').map(Number), u = new Date(Date.UTC(a, b + m, 0)).getUTCDate(); return new Date(Date.UTC(a, b - 1 + m, Math.min(c, u))).toISOString().slice(0, 10); };
  const meses = (d) => { let m = 0; while (soma(d, m + 1) <= hoje()) m++; return m; };
  const calc = (r) => { const tot = r.sessoes + r.camara, m = meses(r.desde), f = r.qtd ? (r.presencas / r.qtd) * 100 : 0, fim = soma(r.desde, r.meta_meses); return { tot, m, f, fim, okF: f >= r.meta_freq, okS: tot >= r.meta_sessoes, okT: fim <= hoje() }; };
  const falta = (r) => { const c = calc(r); return [!c.okS && s(r.meta_sessoes - c.tot, 'sessão', 'sessões'), !c.okF && `frequência (${Math.floor(c.f)}%)`, !c.okT && `tempo, até ${DA(c.fim)}`].filter(Boolean); };
  const linha = (t, v, p, b, nota) => `<div style="margin:16px 0"><div style="display:flex;justify-content:space-between;gap:10px;align-items:center"><span><b>${t}</b><br>${v}</span><span class="tag ${b ? 'g' : 'y'}">${b ? 'Cumprido' : 'Falta'}</span></div><div class="stp" style="margin-top:6px"><i style="width:${Math.min(100, p)}%"></i></div><p class="sm mut" style="margin:4px 0 0">${nota}</p></div>`;
  const bloco = (t, l) => (l.length ? `<h2>${t}</h2><p class="mut">Presente em ${l.filter((x) => x.p).length} de ${l.length}</p>${l.map((x) => `<div class="li"><div>${esc(x.n)}<br><span class="sm mut">${DA(x.d)}, ${esc(x.h)}</span></div><span class="tag ${x.p ? 'g' : 'r'}">${x.p ? 'Presente' : 'Faltou'}</span></div>`).join('')}` : '');
  const ficha = (r) => { const c = calc(r), f = falta(r), d = r.detalhe, no = (x) => x.g == r.grau; return `<h1>Ir∴ ${esc(pe(r.irmao_id)?.nome)}</h1><p><b>${r.grau}</b> desde ${DA(r.desde)}<br><span class="mut">Interstício para ${r.grau == 'Aprendiz' ? 'a elevação' : 'a exaltação'}</span></p>
    <p class="${f.length ? '' : 'ok'}"><b>${f.length ? 'Falta: ' + f.join('; ') + '.' : 'Cumpriu os três requisitos.'}</b></p>
    ${linha('Sessões no grau', `${c.tot} de ${r.meta_sessoes}`, (c.tot / r.meta_sessoes) * 100, c.okS, `${r.sessoes} em Loja e ${r.camara} em câmara de estudos`)}
    ${linha('Frequência', `${Math.floor(c.f)}% de ${r.meta_freq}%`, c.f, c.okF, `${r.presencas} presenças em ${s(r.qtd, 'sessão', 'sessões')} nos últimos 18 meses`)}
    ${linha('Tempo no grau', `${c.m} de ${r.meta_meses} meses`, (c.m / r.meta_meses) * 100, c.okT, `${c.okT ? 'Completou' : 'Completa'} em ${DA(c.fim)}`)}
    <p class="sm mut">Presenças conforme o relatório do GOSC de ${DA(r.referencia)}.</p>
    ${bloco(`Sessões de ${r.grau}`, d.filter((x) => no(x) && !x.c))}${bloco('Câmara de estudos', d.filter((x) => x.c))}${bloco('Outras sessões, só para a frequência', d.filter((x) => !no(x) && !x.c))}`; };
  const um = (i) => (X.T.inter || []).find((r) => r.irmao_id == i), ler = (i) => async () => { const q = db.from('intersticio').select('*'); X.T.inter = ok(await (i ? q.eq('irmao_id', i()) : q)); };
  X.meuInter = ler(() => X.eu.id);
  return {
    PAI: { interd: 'inter' },
    CAR: { meuint: X.meuInter, inter: ler(), interd: ler(() => X.V.id) },
    IR: { meuint() { const r = um(X.eu.id); return voltar('freq') + (r ? ficha(r) : '<p>Não há interstício em acompanhamento.</p>'); } },
    AD: {
      inter() { const l = X.T.inter.filter((r) => pe(r.irmao_id)?.ativo).sort((a, b) => (a.desde > b.desde ? 1 : a.desde < b.desde ? -1 : pe(a.irmao_id).nome.localeCompare(pe(b.irmao_id).nome))), ref = l.map((r) => r.referencia).sort().pop();
        return `<h1>Interstício</h1>${ref ? `<p class="mut">Relatório do GOSC de ${DA(ref)}</p>` : '<p>Nenhum relatório lançado.</p>'}${['Aprendiz', 'Companheiro'].map((g) => [g, l.filter((r) => r.grau == g)]).filter(([, a]) => a.length).map(([g, a]) => `<h2>${g == 'Aprendiz' ? 'Aprendizes' : 'Companheiros'} (${a.length})</h2><p class="sm mut">Meta: ${a[0].meta_sessoes} sessões, ${a[0].meta_freq}% de frequência e ${a[0].meta_meses} meses.</p>${a.map((r) => { const c = calc(r), t = (b, x) => `<span class="tag ${b ? 'g' : 'y'}">${x}</span>`; return `<div class="li"><div><b>Ir∴ ${esc(pe(r.irmao_id).nome)}</b><br><span style="display:inline-flex;flex-wrap:wrap;gap:6px;margin:6px 0">${t(c.okS, `${c.tot}/${r.meta_sessoes} sessões`)}${t(c.okF, `${Math.floor(c.f)}%`)}${t(c.okT, `${c.m}/${r.meta_meses} meses`)}</span><br><span class="sm mut">${c.okT ? 'Tempo completo' : 'Completa o tempo em ' + DA(c.fim)}</span></div><button class="btn s" data-a="ir" data-s="interd" data-id="${r.irmao_id}">Abrir</button></div>`; }).join('')}`).join('')}<p class="sm mut">Verde: cumprido. Amarelo: ainda falta.</p>`; },
      interd() { const r = um(X.V.id); return voltar('inter') + (r ? ficha(r) : '<p>Irmão não encontrado.</p>'); },
    },
  };
}
