// Avaliação do cardápio, presença e relatórios.
export function modVida(X) {
  const { db, $, esc, hoje, D, DL, toast, rpc, ok, pe, ev, voltar, recarrega } = X;
  const barra = (n, t) => `<div class="stp"><i style="width:${t ? (n / t) * 100 : 0}%"></i></div>`;
  const falta = () => X.T.eventos.filter((e) => e.tem_agape && /fechado|encerrado/.test(e.status) && e.data <= hoje() && !X.T.avFeitas.has(e.id) && X.T.priv[X.minha(e.id)?.id]?.veio_agape).pop();
  X.mini.push(() => { const a = X.T.avFeitas && falta(); return a ? { i: 'prato', t: 'Como foi a comida?', b: 'Avalie', a: `data-a="ir" data-s="aval" data-id="${a.id}"` } : null; });
  return {
    CAR: {
      home: async () => { const [, f, p] = await Promise.all([X.enq(), db.from('avaliacoes_feitas').select('evento_id'), rpc('pendencias'), X.datas()]); X.T.avFeitas = new Set(ok(f).map((x) => x.evento_id)); X.T.pend = p; },
      freq: async () => { [X.T.freq] = await Promise.all([rpc('frequencia'), X.meuInter()]); }, relat: async () => { const [f, m] = await Promise.all([rpc('frequencia'), rpc('media_avaliacoes')]); X.T.freq = f; X.T.med = m; },
    },
    IR: {
      aval() { const e = ev(X.V.id); return `${voltar('home')}<h1>Como foi a comida?</h1><p>${esc(e.nome)}, ${DL(e.data)}<br><span class="mut">${esc(e.cardapio.join(', '))}</span></p><div class="nts">${['Ótima', 'Boa', 'Regular', 'Fraca', 'Ruim'].map((t, i) => `<button data-a="nota" data-n="${5 - i}"><b>${5 - i}</b>${t}</button>`).join('')}</div><p class="mut">A avaliação é anônima.</p>`; },
      freq() { const f = X.T.freq[0] || {}, l = (t, n, m) => `<div style="margin:14px 0"><div style="display:flex;justify-content:space-between"><span>${t}</span><b>${n || 0} de ${m || 0}</b></div>${barra(n, m)}</div>`, m = (X.pode('relatorios') ? X.T.freq.find((x) => x.irmao_id == X.eu.id) : f) || {}; return `${voltar('home')}<h1>Minha presença em ${hoje().slice(0, 4)}</h1>${l('Sessões', m.sessoes, m.total_sessoes)}${l('Ágapes', m.agapes, m.total_agapes)}<p class="mut">Só você e os administradores veem estes números. Contam os encontros registrados no app.</p>${X.T.inter.some((r) => r.irmao_id == X.eu.id) ? '<button class="btn p w" data-a="ir" data-s="meuint">Ver o meu interstício</button>' : ''}`; },
    },
    AD: {
      relat: () => `<h1>Relatórios de ${hoje().slice(0, 4)}</h1><h2>Frequência</h2><div class="scroll"><table style="width:100%;border-collapse:collapse"><tr><th style="text-align:left">Irmão</th><th>Sessões</th><th>Ágapes</th></tr>${X.T.freq.slice().sort((a, b) => b.sessoes - a.sessoes || b.agapes - a.agapes || (pe(a.irmao_id)?.nome > pe(b.irmao_id)?.nome ? 1 : -1)).map((f) => `<tr style="border-top:1px solid var(--line)"><td style="padding:9px 0">${esc(pe(f.irmao_id)?.nome)}</td><td style="text-align:center">${f.sessoes}/${f.total_sessoes}</td><td style="text-align:center">${f.agapes}/${f.total_agapes}</td></tr>`).join('')}</table></div><h2>Avaliação dos cardápios</h2>${X.T.med.map((m) => `<div class="li"><div>${esc(ev(m.evento_id)?.nome)}<br><span class="sm mut">${m.quantidade} avaliações anônimas</span></div><b class="v">${String(m.media).replace('.', ',')} de 5</b></div>`).join('') || '<p>A média aparece a partir de 3 avaliações.</p>'}`,
    },
    A: {
      async nota(b) { await rpc('avaliar', { p_evento: X.V.id, p_nota: +b.n }); X.V = { m: 'irmao', s: 'home' }; await recarrega(1); toast('Obrigado pela avaliação.'); },
    },
    F: {},
    C: {},
  };
}
