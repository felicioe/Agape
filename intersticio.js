// Interstício: resumo do irmão no grau e as sessões em detalhe, conforme o último relatório do GOSC.
import { linhasPDF, lerRelatorio } from './gosc.js';
export function modIntersticio(X) {
  const { db, esc, hoje, ok, pe, voltar, rpc, toast, recarrega, draw, $ } = X;
  const DA = (s) => s.split('-').reverse().join('/'), s = (n, a, b) => `${n} ${n == 1 ? a : b}`;
  // O GOSC conta o tempo no grau em meses de 30 dias.
  const soma = (a, m) => new Date(Date.parse(a) + m * 30 * 864e5).toISOString().slice(0, 10), meses = (a) => Math.max(0, Math.floor((Date.parse(hoje()) - Date.parse(a)) / 864e5 / 30));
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
    PAI: { interd: 'inter', interimp: 'inter' },
    CAR: { interimp: async () => { await ler()(); X.T.cims = Object.fromEntries(ok(await db.from('irmaos_privado').select('irmao_id,cim')).filter((c) => c.cim).map((c) => [c.cim, c.irmao_id])); }, meuint: X.meuInter, inter: ler(), interd: ler(() => X.V.id) },
    C: { async gpdf(el) { const f = el.files[0]; if (!f) return; $('#gst').textContent = 'Lendo o relatório...'; try { X.V.rel = lerRelatorio(await linhasPDF(f)); draw(); } catch (e) { console.warn(e); $('#gst').textContent = ''; toast('Este PDF não parece ser o relatório de aumento de salário do GOSC.'); } } },
    A: { async gintgrava() { const r = X.V.rel, l = r.lista.filter((x) => x.ok && pe(X.T.cims[x.cim])).map(({ nome, ok: _, ...x }) => x), n = await rpc('gravar_intersticio', { p_ref: r.ref, p_itens: l }); X.V = { m: 'adm', s: 'inter' }; await recarrega(1); toast(`Interstício atualizado: ${s(n, 'irmão', 'irmãos')}.`); } },
    IR: { meuint() { const r = um(X.eu.id); return voltar('freq') + (r ? ficha(r) : '<p>Não há interstício em acompanhamento.</p>'); } },
    AD: {
      inter() { const l = X.T.inter.filter((r) => { const i = pe(r.irmao_id); return i?.ativo && !/^Mestre/.test(i.grau); }).sort((a, b) => (a.desde > b.desde ? 1 : a.desde < b.desde ? -1 : pe(a.irmao_id).nome.localeCompare(pe(b.irmao_id).nome))), ref = l.map((r) => r.referencia).sort().pop();
        return `<h1>Interstício</h1>${ref ? `<p class="mut">Relatório do GOSC de ${DA(ref)}</p>` : '<p>Nenhum relatório lançado.</p>'}<div class="rowb"><button class="btn p" data-a="ir" data-s="interimp">Enviar relatório novo</button></div>${['Aprendiz', 'Companheiro'].map((g) => [g, l.filter((r) => r.grau == g)]).filter(([, a]) => a.length).map(([g, a]) => `<h2>${g == 'Aprendiz' ? 'Aprendizes' : 'Companheiros'} (${a.length})</h2><p class="sm mut">Meta: ${a[0].meta_sessoes} sessões, ${a[0].meta_freq}% de frequência e ${a[0].meta_meses} meses.</p>${a.map((r) => { const c = calc(r), t = (b, x) => `<span class="tag ${b ? 'g' : 'y'}">${x}</span>`; return `<div class="li"><div><b>Ir∴ ${esc(pe(r.irmao_id).nome)}</b><br><span style="display:inline-flex;flex-wrap:wrap;gap:6px;margin:6px 0">${t(c.okS, `${c.tot}/${r.meta_sessoes} sessões`)}${t(c.okF, `${Math.floor(c.f)}%`)}${t(c.okT, `${c.m}/${r.meta_meses} meses`)}</span><br><span class="sm mut">${c.okT ? 'Tempo completo' : 'Completa o tempo em ' + DA(c.fim)}</span></div><button class="btn s" data-a="ir" data-s="interd" data-id="${r.irmao_id}">Abrir</button></div>`; }).join('')}`).join('')}<p class="sm mut">Verde: cumprido. Amarelo: ainda falta.</p>`; },
      interimp() {
        const r = X.V.rel, at = r?.lista.map((x) => ({ x, i: pe(X.T.cims[x.cim]) })), bons = at?.filter((a) => a.x.ok && a.i), ruins = at?.filter((a) => !a.x.ok || !a.i), velho = r && X.T.inter.some((y) => y.referencia > r.ref);
        return `${voltar('inter')}<h1>Enviar relatório novo</h1><p>No sistema do GOSC, abra <b>Relatório para aumento de salário</b>, salve em PDF e escolha o arquivo aqui.</p><label for="gpdf">Relatório em PDF</label><input id="gpdf" type="file" accept=".pdf,application/pdf" data-c="gpdf"><p id="gst" class="mut"></p>
        ${r ? `<h2>Relatório de ${DA(r.ref)}</h2>${velho ? '<p class="bad"><b>Já existe um relatório mais novo que este.</b></p>' : ''}${bons.map(({ x, i }) => { const a = um(i.id), n = x.sessoes + x.camara, v = a ? a.sessoes + a.camara : null, dif = i.grau != x.grau; return `<div class="li"><div><b>Ir∴ ${esc(i.nome)}</b><br><span class="sm mut">${x.grau}, ${n} de ${x.meta_sessoes} sessões${v != null && v != n ? ` (antes ${v})` : ''}</span>${dif ? `<br><span class="sm bad">No cadastro do app está como ${esc(i.grau)}. Corrija em Irmãos e acessos.</span>` : ''}</div></div>`; }).join('')}
        ${ruins.length ? `<p class="bad"><b>Não serão gravados:</b><br>${ruins.map(({ x, i }) => `${esc(x.nome)}: ${i ? 'as sessões não batem com o resumo' : 'CIM fora do cadastro ou irmão inativo'}`).join('<br>')}</p>` : ''}${bons.length && !velho ? `<button class="btn p w" data-a="gintgrava">Gravar ${s(bons.length, 'irmão', 'irmãos')}</button>` : ''}` : ''}`;
      },
      interd() { const r = um(X.V.id); return voltar('inter') + (r ? ficha(r) : '<p>Irmão não encontrado.</p>'); },
    },
  };
}
