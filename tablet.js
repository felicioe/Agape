// Tablet da geladeira: sem ninguém logado. Bebidas, depois o nome, depois o PIN. Volta ao começo sozinho.
export function modTablet(X) {
  const { db, $, esc, R, I, ask, toast, rpc, ok, voltar, recarrega, faz } = X, app = $('#app');
  const chave = () => { try { return localStorage.getItem('tablet'); } catch { return null; } }, poe = (k) => { try { k ? localStorage.setItem('tablet', k) : localStorage.removeItem('tablet'); } catch { throw new Error('sem armazenamento'); } };
  const novo = () => ({ p: 'bebidas', cart: {}, irmao: null, pin: '' }), PARADO = 45e3; let S = novo(), D = null, relogio, busca;
  const total = () => D.bebidas.reduce((a, b) => a + (S.cart[b.id] || 0) * b.preco, 0), qtd = () => Object.values(S.cart).reduce((a, b) => a + b, 0), zera = () => { S = novo(); };
  const itens = () => D.bebidas.filter((b) => S.cart[b.id]).map((b) => `${S.cart[b.id]} × ${b.nome}`).join(', ');
  const ini = (n) => n.normalize('NFD')[0].toUpperCase();
  const telas = {
    bebidas: () => `<h1>Geladeira</h1><p>Toque no que você pegou.</p><div class="dr">${D.bebidas.map((b) => { const q = S.cart[b.id] || 0; return `<div class="dk${q ? ' on' : ''}"><button data-a="tbmais" data-id="${b.id}"${b.estoque <= q ? ' disabled' : ''} aria-label="Adicionar ${esc(b.nome)}"><div class="pic">${X.imgBeb(b)}</div><span><b>${esc(b.nome)}</b></span><span class="sm mut">${esc(b.volume)}</span><span><b>${b.estoque ? R(b.preco) : 'Em falta'}</b></span></button>${q ? `<div class="n">${q}</div><button class="less" data-a="tbmenos" data-id="${b.id}">Tirar um</button>` : ''}</div>`; }).join('') || '<p>Nenhuma bebida cadastrada.</p>'}</div>${qtd() ? `<div class="bar"><button class="btn p w" data-a="tbvai" data-k="nome">Continuar: ${R(total())}</button></div>` : ''}`,
    nome: () => `<button class="back" data-a="tbvai" data-k="bebidas">${I('volta')}Voltar</button><h1>Quem é você?</h1><p>${esc(itens())}: <b>${R(total())}</b></p><div class="tbn">${D.irmaos.map((i, k, l) => `${!k || ini(l[k - 1].nome) != ini(i.nome) ? `<h2>${ini(i.nome)}</h2>` : ''}<button class="btn" data-a="tbeu" data-id="${i.id}">Ir∴ ${esc(i.nome)}</button>`).join('')}</div>`,
    pin: () => { const i = D.irmaos.find((x) => x.id == S.irmao); return `<button class="back" data-a="tbvai" data-k="nome">${I('volta')}Voltar</button><div class="tbp"><h1>Ir∴ ${esc(i.nome)}</h1><p>${esc(itens())}: <b>${R(total())}</b></p>${i.pin ? `<p><b>Digite o seu PIN do app</b></p><p class="tbd" role="status" aria-label="${S.pin.length} de 6 números">${'●'.repeat(S.pin.length)}${'○'.repeat(6 - S.pin.length)}</p><div class="tbt">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, 'x'].map((n) => (n === '' ? '<span></span>' : `<button data-a="tbpin" data-n="${n}" aria-label="${n == 'x' ? 'Apagar' : n}">${n == 'x' ? '⌫' : n}</button>`)).join('')}</div>` : '<p class="bad"><b>Você ainda não criou o PIN.</b></p><p>Entre no app pelo seu celular, crie o PIN e volte aqui. Se preferir, peça ao Mestre de Banquetes para lançar.</p>'}</div>`; },
    fim: () => `<div class="tbp"><p class="tbo ok">✓</p><h1>Anotado!</h1><p>${esc(S.txt)}</p><p class="mut">Está na sua conta. Para desfazer, use o app no celular em até 5 minutos.</p><button class="btn p w" data-a="tbzera">Pronto</button></div>`,
  };
  const pinta = () => { clearTimeout(relogio); if (S.p != 'bebidas' || qtd()) relogio = setTimeout(() => { zera(); abre(); }, S.p == 'fim' ? 6e3 : PARADO); app.innerHTML = `<main class="tb tb-${S.p}">${D ? telas[S.p]() : '<p class="cg">Carregando...</p>'}</main><footer class="tbf"><span>Ágapes 204</span><button data-a="tbsai">Sair do modo tablet</button></footer>`; };
  async function ler() {
    try { const { data, error } = await db.rpc('tablet_dados', { p_chave: chave() }); if (error) throw error; if (!data) return desligado(); D = data; if (S.p == 'bebidas' && !qtd()) pinta(); }
    catch (e) { console.error(e); if (!D) app.innerHTML = '<div class="cg"><p>Sem conexão com o servidor.</p><button class="btn p" data-a="tbzera">Tentar de novo</button></div>'; }
  }
  const desligado = () => { fecha(); X.login(); toast('Este aparelho foi desligado do modo tablet.'); };
  const fecha = () => { clearTimeout(relogio); clearInterval(busca); busca = null; poe(null); D = null; zera(); document.documentElement.classList.remove('kiosk'); };
  // Aparece no lugar da entrada quando o aparelho está autorizado.
  function abre() { $('#topo').hidden = true; document.body.className = ''; document.documentElement.classList.add('kiosk'); pinta(); ler(); busca ??= setInterval(() => { if (!document.hidden && S.p == 'bebidas' && !qtd()) ler(); }, 6e4); }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && busca) { zera(); abre(); } });
  return {
    ativo: () => !!chave(), abre,
    PAI: { tablets: 'bebidas' }, CAR: { tablets: async () => { X.T.tabs = ok(await db.from('tablets').select('*').eq('ativo', true).order('criado_em')); } },
    AD: { tablets: () => `${voltar('bebidas')}<h1>Tablet da geladeira</h1><p>Deixe um tablet ou celular ao lado da geladeira. O irmão toca na bebida, no nome dele e digita o PIN. Ninguém fica logado: o aparelho só registra consumo.</p><h2>Usar este aparelho</h2><p>Abra esta tela no próprio tablet. Ao ligar, você sai da sua conta nele.</p><form data-f="tablet"><label for="tbn">Nome do aparelho</label><input id="tbn" required minlength="2" maxlength="60" value="Tablet da geladeira"><button class="btn p w">Ligar o modo tablet aqui</button></form><h2>Aparelhos ligados (${X.T.tabs.length})</h2>${X.T.tabs.map((t) => `<div class="li"><div><b>${esc(t.nome)}</b><br><span class="sm mut">${t.usado_em ? 'Último uso em ' + new Date(t.usado_em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : 'Ainda não usado'}</span></div><button class="btn s d" data-a="tbdesl" data-id="${t.id}">Desligar</button></div>`).join('') || '<p>Nenhum aparelho.</p>'}` },
    F: { tablet() { const n = $('#tbn').value.trim(); ask('Ligar o modo tablet neste aparelho? Você vai sair da sua conta aqui.', 'Ligar', () => faz(async () => { const k = await rpc('criar_tablet', { p_nome: n }); poe(k); await db.auth.signOut({ scope: 'local' }); })); } },
    A: {
      tbmais(b) { S.cart[b.id] = (S.cart[b.id] || 0) + 1; pinta(); }, tbmenos(b) { if (!--S.cart[b.id]) delete S.cart[b.id]; pinta(); }, tbvai(b) { S.p = b.k; S.pin = ''; pinta(); scrollTo(0, 0); }, tbeu(b) { S.irmao = b.id; S.p = 'pin'; S.pin = ''; pinta(); scrollTo(0, 0); }, tbzera() { zera(); abre(); },
      async tbpin(b) {
        if (S.envia) return; S.pin = b.n == 'x' ? S.pin.slice(0, -1) : (S.pin + b.n).slice(0, 6); pinta(); if (S.pin.length < 6) return; S.envia = 1; const s = S;
        try { const r = await rpc('tablet_consumir', { p_chave: chave(), p_irmao: S.irmao, p_pin: S.pin, p_itens: Object.entries(S.cart).map(([bebida, n]) => ({ bebida, qtd: n })) }); if (r.desligado) return desligado(); if (s != S) return; if (r.erro) return toast(r.erro); $('#toast').hidden = true; S.txt = `${itens()}: ${R(total())}`; S.p = 'fim'; }
        finally { S.envia = 0; S.pin = ''; if (chave()) { pinta(); if (S.p == 'fim') ler(); } }
      },
      tbsai() { ask('Sair do modo tablet? Só um administrador consegue ligar de novo.', 'Sair', () => { fecha(); X.login(); }); },
      tbdesl(b) { ask('Desligar este aparelho? Ele para de registrar consumo na hora.', 'Desligar', () => faz(async () => { await rpc('desligar_tablet', { p_id: b.id }); await recarrega(); toast('Aparelho desligado.'); })); },
    },
  };
}
