// Enquetes com ícones: cardápio, data, local, sim ou não e livre. Voto secreto, de uma ou várias opções.
const TIPOS = {
  cardapio: ['🥩', 'Cardápio', 'O que vamos comer no próximo ágape?', [['🥩', 'Churrasco'], ['🍝', 'Massas'], ['🐟', 'Peixe']]],
  data: ['📅', 'Data', 'Qual é a melhor data?', [['📅', ''], ['📅', ''], ['📅', '']]],
  local: ['📍', 'Local', 'Onde vamos nos reunir?', [['🏛️', 'Templo'], ['🍽️', 'Restaurante'], ['🌳', 'Sítio']]],
  simnao: ['👍', 'Sim ou não', '', [['👍', 'Sim'], ['👎', 'Não'], ['🤔', 'Tanto faz']]],
  livre: ['💬', 'Livre', '', [['⭐', ''], ['⭐', '']]],
};
const ICONES = { 'Comida e bebida': '🥩 🍖 🍗 🥓 🐟 🦐 🍣 🍝 🍕 🍔 🌭 🌮 🥘 🍲 🍛 🍚 🥗 🥔 🍞 🧀 🍰 🍨 🍫 🍎 ☕ 🍺 🍷 🥤', 'Data e local': '📅 🌅 ☀️ 🌙 ⏰ 📍 🏛️ 🏠 🍽️ 🌳 🏖️ ⛰️ 🚗 🚌', Outros: '👍 👎 🤔 ✅ ❌ ⭐ ❤️ 🎉 🎁 🎵 ⚽ 🎣 🎓 📖 🤝 👨‍👩‍👧 👔 💰 💬 🔨' };
const PALAVRA = [[/churras|picanha|carne|bife|costel|bovin/, '🥩'], [/porco|su[ií]n|leit[aã]o|joelho/, '🍖'], [/frango|galin|galeto|ave/, '🍗'], [/camar|frutos do mar|lagost/, '🦐'], [/sushi|japon/, '🍣'], [/peix|tainha|salm|bacalh/, '🐟'], [/pizza/, '🍕'], [/mass|macarr|lasanh|nhoq|espagu|ital/, '🍝'], [/hamb|burg|lanche/, '🍔'], [/hot ?dog|cachorro/, '🌭'], [/mexic|taco/, '🌮'], [/feijoad|cozid|ensopad|barread/, '🍲'], [/sopa|caldo/, '🍲'], [/paella|risoto|carreteir|arroz/, '🥘'], [/strogon|curry/, '🍛'], [/salad|vegeta/, '🥗'], [/batata/, '🥔'], [/queijo|frios|fondue/, '🧀'], [/doce|bolo|sobrem/, '🍰'], [/sorvet/, '🍨'], [/caf[eé]/, '☕'], [/cerve|chop/, '🍺'], [/vinho/, '🍷'], [/templo|loja/, '🏛️'], [/restaur/, '🍽️'], [/s[ií]tio|ch[aá]car|parque/, '🌳'], [/praia/, '🏖️'], [/casa/, '🏠'], [/^sim\b/, '👍'], [/^n[aã]o\b/, '👎'], [/fam[ií]lia/, '👨‍👩‍👧'], [/futebol/, '⚽'], [/pesca/, '🎣'], [/viagem|passeio/, '🚌']];
const palpite = (n) => PALAVRA.find(([r]) => r.test(n.toLowerCase()))?.[1];

export function modEnquete(X) {
  const { db, $, esc, hoje, mais, D, I, toast, ask, rpc, ok, voltar, recarrega, faz, draw } = X;
  const aberta = (v) => v.aberta && v.ate >= hoje(), ops = (v) => X.T.ops.filter((x) => x.votacao_id == v.id), meu = (v) => X.T.meuVoto[v.id] || [], ic = (x) => x.icone || palpite(x.nome) || '🍽️', pl = (n, s) => `${n} ${s}${n == 1 ? '' : 's'}`;
  const ler = async () => {
    const [v, o, m, e] = await Promise.all([db.from('votacoes').select('*').order('criado_em', { ascending: false }).limit(50), db.from('votacao_opcoes').select('*').order('ordem'), db.from('votos').select('votacao_id,opcao_id'), rpc('eleitores_votacao')]);
    X.T.vots = ok(v); X.T.ops = ok(o); X.T.meuVoto = {}; for (const x of ok(m)) (X.T.meuVoto[x.votacao_id] ||= []).push(x.opcao_id); X.T.eleit = Object.fromEntries(e.map((x) => [x.votacao_id, x.eleitores]));
  };
  const res = async (l) => { const r = await Promise.all(l.map((v) => rpc('resultado_votacao', { p_votacao: v.id }))); X.T.res = Object.fromEntries(r.flat().map((x) => [x.opcao_id, x.votos])); };
  const pct = (x, v) => (X.T.eleit[v.id] ? Math.round(((X.T.res[x.id] || 0) / X.T.eleit[v.id]) * 100) : 0);
  const placar = (x, v) => `<div class="stp"><i style="width:${pct(x, v)}%"></i></div><b class="sm">${pl(X.T.res[x.id] || 0, 'voto')}, ${pct(x, v)}%</b>`;
  const lidera = (v) => { const o = ops(v), m = Math.max(0, ...o.map((x) => X.T.res[x.id] || 0)); return m ? o.filter((x) => X.T.res[x.id] == m) : []; };
  const cartao = (v) => { const a = aberta(v), l = a ? [] : lidera(v); return `<button class="enq" data-a="ir" data-s="vot" data-id="${v.id}"><span class="fila">${(l.length ? l : ops(v)).slice(0, 6).map(ic).join(' ')}</span><b>${esc(v.titulo)}</b><span class="sm mut">${a ? 'Até ' + D(v.ate) : l.length ? `${l.length > 1 ? 'Empate' : 'Venceu'}: ${esc(l.map((x) => x.nome).join(', '))}` : 'Sem votos'}</span>${a ? (meu(v).length ? '<span class="tag g">Você já votou</span>' : '<span class="tag y">Vote agora</span>') : ''}</button>`; };

  X.mini.push(() => { if (!X.T.vots) return null; const n = X.T.vots.filter((v) => aberta(v) && !meu(v).length).length; return { i: 'voto', t: 'Enquetes', b: n ? pl(n, 'nova') : '', a: 'data-a="ir" data-s="enqs"' }; });
  X.texto.enquete = () => { const v = X.T.vots.find((x) => x.id == X.V.copia); return `*Enquete: ${v.titulo}*\n\n${ops(v).map((x) => `${ic(x)} ${x.nome}`).join('\n')}\n\nVote no app até ${D(v.ate)}: ${location.origin + location.pathname}`; };

  // ---------- formulário da nova enquete ----------
  let nv; const comeca = (t = 'cardapio') => (nv = { tipo: t, titulo: TIPOS[t][2], ate: nv?.ate >= hoje() ? nv.ate : mais(7), multipla: t == 'data', ops: TIPOS[t][3].map(([icone, nome]) => ({ icone, nome, det: '', fixo: false })) });
  const guarda = () => { if (!$('#et')) return; nv.titulo = $('#et').value; nv.ate = $('#ed').value; nv.multipla = $('#em').value == '1'; nv.ops.forEach((o, i) => { o.nome = $('#en' + i).value; if ($('#ex' + i)) o.det = $('#ex' + i).value; }); };
  document.addEventListener('input', (e) => { const m = /^en(\d+)$/.exec(e.target.id || ''); if (!m || !nv) return; const o = nv.ops[m[1]], p = !o.fixo && palpite(e.target.value); if (p) { o.icone = p; $('#ei' + m[1]).textContent = p; } });

  return {
    enq: ler,
    PAI: { vform: 'votacoes' },
    CAR: {
      enqs: async () => { await ler(); await res(X.T.vots.filter((v) => !aberta(v)).slice(0, 10)); },
      vot: async () => { await ler(); const v = X.T.vots.find((x) => x.id == X.V.id); await res(v && !aberta(v) ? [v] : []); },
      votacoes: async () => { await ler(); await res(X.T.vots.filter((v) => !aberta(v))); },
    },
    IR: {
      enqs() { const a = X.T.vots.filter(aberta), f = X.T.vots.filter((v) => !aberta(v)).slice(0, 10); return `${voltar('home')}<h1>Enquetes</h1>${a.map(cartao).join('') || '<p>Nenhuma enquete aberta agora.</p>'}${f.length ? '<h2>Encerradas</h2>' + f.map(cartao).join('') : ''}`; },
      vot() {
        const v = X.T.vots.find((x) => x.id == X.V.id); if (!v) return voltar('enqs') + '<p>Enquete não encontrada.</p>';
        const m = meu(v), a = aberta(v), s = X.V.sel || m, ver = !a, mudou = X.V.sel && (s.length != m.length || s.some((x) => !m.includes(x)));
        return `${voltar('enqs')}<h1>${esc(v.titulo)}</h1><p>${!a ? 'Enquete encerrada.' : m.length ? `Voto registrado. Você pode trocar até ${D(v.ate)}.` : v.multipla ? 'Marque todas as opções que servem para você.' : 'Toque na sua opção.'}</p><div class="ops">${ops(v).map((x) => `<button class="op" data-a="${v.multipla ? 'marca' : 'votar'}" data-id="${x.id}" aria-pressed="${s.includes(x.id)}"${a ? '' : ' disabled'}><span class="em">${ic(x)}</span><b>${esc(x.nome)}</b>${x.pratos.length ? `<span class="sm mut">${esc(x.pratos.join(', '))}</span>` : ''}${ver ? placar(x, v) : ''}</button>`).join('')}</div>
        ${v.multipla && a && (mudou || !m.length) ? `<div class="bar"><button class="btn p w" data-a="confirmaVoto"${s.length ? '' : ' disabled'}>${s.length ? `Confirmar ${s.length == 1 ? '1 opção' : s.length + ' opções'}` : 'Marque pelo menos uma'}</button></div>` : ''}<p class="sm mut">${pl(X.T.eleit[v.id] || 0, 'irmão').replace('irmãos', 'irmãos')} ${X.T.eleit[v.id] == 1 ? 'votou' : 'votaram'}. O voto é secreto.${a && !m.length ? ' O resultado aparece após o encerramento.' : ''}</p>`;
      },
    },
    AD: {
      votacoes: () => `<h1>Enquetes</h1><div class="rowb"><button class="btn p" data-a="novaEnq">${I('mais')}Nova enquete</button></div>${X.T.vots.map((v) => { const a = aberta(v); return `<h2>${esc(v.titulo)}</h2><p>${a ? `<span class="tag g">Aberta até ${D(v.ate)}</span>` : '<span class="tag">Encerrada</span>'} ${X.T.eleit[v.id] || 0} de ${X.T.irmaos.filter((i) => i.ativo).length} votaram</p>${ops(v).map((x) => `<div class="li" style="flex-wrap:wrap"><span class="em2">${ic(x)}</span><div style="flex:1 1 170px"><b>${esc(x.nome)}</b>${x.pratos.length ? `<br><span class="sm mut">${esc(x.pratos.join(', '))}</span>` : ''}${!a ? placar(x, v) : ''}</div>${!a && v.tipo == 'cardapio' && X.pode('eventos') ? `<button class="btn s" data-a="usarOpcao" data-id="${x.id}">Criar evento</button>` : ''}</div>`).join('')}${a ? `<div class="rowb"><button class="btn" data-a="copiaEnq" data-id="${v.id}">Copiar para o grupo</button><button class="btn" data-a="fimVot" data-id="${v.id}">Encerrar</button></div>` : ''}`; }).join('') || '<p>Nenhuma enquete.</p>'}`,
      vform() {
        if (!nv) comeca(); const det = /cardapio|local/.test(nv.tipo);
        return `${voltar('votacoes')}<h1>Nova enquete</h1><div class="tps" role="group" aria-label="Tipo de enquete">${Object.entries(TIPOS).map(([k, t]) => `<button data-a="tipoEnq" data-k="${k}" aria-pressed="${k == nv.tipo}"><span>${t[0]}</span>${t[1]}</button>`).join('')}</div>
        <form data-f="vot"><label for="et">Pergunta</label><input id="et" value="${esc(nv.titulo)}" required maxlength="80" placeholder="Exemplo: Trocamos o dia da sessão?"><div class="g2"><div><label for="ed">Votar até</label><input id="ed" type="date" value="${nv.ate}" min="${hoje()}" required></div><div><label for="em">Cada irmão escolhe</label><select id="em"><option value="0">Uma opção</option><option value="1"${nv.multipla ? ' selected' : ''}>Várias opções</option></select></div></div>
        <h2>Opções</h2><p class="sm mut">Toque no ícone para trocar.</p>${nv.ops.map((o, i) => `<div class="eo"><button type="button" class="eic" id="ei${i}" data-a="abreIcones" data-i="${i}" aria-label="Trocar o ícone da opção ${i + 1}">${o.icone}</button><div><input id="en${i}" aria-label="Opção ${i + 1}" value="${esc(o.nome)}" maxlength="60" placeholder="${nv.tipo == 'data' ? 'Exemplo: sexta, 12/02' : 'Opção ' + (i + 1)}">${det ? `<input id="ex${i}" aria-label="Detalhes da opção ${i + 1}" value="${esc(o.det)}" maxlength="300" placeholder="${nv.tipo == 'cardapio' ? 'Pratos (opcional)' : 'Detalhe (opcional)'}">` : ''}</div>${nv.ops.length > 2 ? `<button type="button" class="ex" data-a="tiraOp" data-i="${i}" aria-label="Remover a opção ${i + 1}">×</button>` : ''}</div>`).join('')}
        ${nv.ops.length < 12 ? `<button type="button" class="btn w" data-a="maisOp">${I('mais')}Adicionar opção</button>` : '<p class="mut">Limite de 12 opções.</p>'}<button class="btn p w">Abrir enquete</button></form>`;
      },
    },
    A: {
      async votar(b) { const v = X.V.id; if ((X.T.meuVoto[v] || []).includes(b.id)) return; await rpc('votar_opcoes', { p_votacao: v, p_opcoes: [b.id] }); await recarrega(); toast('Voto registrado.'); },
      marca(b) { const v = { id: X.V.id }, s = X.V.sel || meu(v).slice(); X.V.sel = s.includes(b.id) ? s.filter((x) => x != b.id) : [...s, b.id]; draw(); },
      async confirmaVoto() { await rpc('votar_opcoes', { p_votacao: X.V.id, p_opcoes: X.V.sel }); X.V.sel = null; await recarrega(1); toast('Voto registrado.'); },
      fimVot(b) { ask('Encerrar a enquete agora?', 'Encerrar', () => faz(async () => { await rpc('encerrar_enquete', { p_votacao: b.id }); await recarrega(); })); },
      usarOpcao(b) { const o = X.T.ops.find((x) => x.id == b.id); X.V = { m: 'adm', s: 'form', id: null, ok: 1, pre: { nome: o.nome, cardapio: o.pratos } }; draw(1); },
      copiaEnq(b) { X.V.copia = b.id; return X.A.copiar({ k: 'enquete' }); },
      novaEnq() { nv = null; X.V = { m: 'adm', s: 'vform' }; draw(1); },
      tipoEnq(b) { guarda(); comeca(b.k); draw(); },
      maisOp() { guarda(); nv.ops.push({ icone: nv.tipo == 'data' ? '📅' : nv.tipo == 'local' ? '📍' : nv.tipo == 'cardapio' ? '🍽️' : '⭐', nome: '', det: '', fixo: false }); draw(); $('#en' + (nv.ops.length - 1)).focus(); },
      tiraOp(b) { guarda(); nv.ops.splice(+b.i, 1); draw(); },
      abreIcones(b) { guarda(); const d = $('#dlg'); d.innerHTML = `<form method="dialog"><h2 style="margin-top:0">Escolha o ícone</h2><div class="icg">${Object.entries(ICONES).map(([t, l]) => `<p class="sm mut">${t}</p><div>${l.split(' ').map((e) => `<button type="button" data-a="poeIcone" data-i="${b.i}" data-e="${e}" aria-label="${e}">${e}</button>`).join('')}</div>`).join('')}</div><button class="btn w">Cancelar</button></form>`; d.onclose = null; d.showModal(); d.scrollTop = 0; },
      poeIcone(b) { Object.assign(nv.ops[b.i], { icone: b.e, fixo: true }); $('#dlg').close(); draw(); },
    },
    F: {
      async vot() {
        guarda(); const o = nv.ops.filter((x) => x.nome.trim()); if (o.length < 2) return toast('Preencha pelo menos duas opções.');
        await rpc('criar_enquete', { p_titulo: nv.titulo, p_tipo: nv.tipo, p_ate: nv.ate, p_multipla: nv.multipla, p_opcoes: o.map((x) => ({ nome: x.nome.trim(), icone: x.icone, pratos: x.det.split(',').map((p) => p.trim()).filter(Boolean) })) });
        nv = null; X.V = { m: 'adm', s: 'votacoes' }; await recarrega(1); toast('Enquete aberta.');
      },
    },
  };
}
