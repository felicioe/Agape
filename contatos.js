// Contatos dos irmãos e das cunhadas: um toque abre o WhatsApp ou o e-mail. Cada irmão cuida do seu e escolhe o que aparece.
export function modContatos(X) {
  const { $, esc, I, rpc, pe, voltar, recarrega, toast } = X;
  const ler = async () => { X.T.ctt = await rpc('contatos'); };
  const zap = (t) => 'https://wa.me/' + (t.length <= 11 ? '55' + t : t), num = (t) => (/^\d{10,11}$/.test(t) ? `(${t.slice(0, 2)}) ${t.slice(2, -4)}-${t.slice(-4)}` : t);
  const bt = (nome, tel, mail) => (tel ? `<a class="ct zap" href="${zap(tel)}" target="_blank" rel="noopener" aria-label="WhatsApp de ${esc(nome)}">${I('zap')}<span>WhatsApp</span></a>` : '<i class="ct"></i>') + (mail ? `<a class="ct" href="mailto:${esc(mail)}" aria-label="E-mail para ${esc(nome)}">${I('carta')}<span>E-mail</span></a>` : '<i class="ct"></i>');
  const quem = (t, nome, tel, mail, cl = '') => `<div class="cl ${cl}"><div>${t}${tel ? `<a class="sm mut" href="tel:${tel}">${num(tel)}</a>` : ''}</div>${bt(nome, tel, mail)}</div>`;
  const cartao = (c, adm) => { const n = pe(c.irmao_id)?.nome || '', oc = (k) => (c[k] ? '' : ' <span class="tag">Oculto</span>'), e = c.esposa || 'cunhada'; return `<div class="cto" data-busca="${esc(n + ' ' + (c.esposa || ''))}">${quem(`<b>Ir∴ ${esc(n)}</b>${oc('mostra_contato')}`, n, c.celular, c.email)}${c.esposa || c.esposa_celular || c.esposa_email ? quem(`<span class="sm mut">Cunhada</span><span>${esc(c.esposa || '')}</span>${oc('mostra_esposa')}${c.esposa_celular || c.esposa_email ? '' : '<span class="sm mut" style="display:block">Contato não informado</span>'}`, e, c.esposa_celular, c.esposa_email, 'cu') : ''}${adm ? `<button class="btn s" data-a="ir" data-s="ctedit" data-id="${c.irmao_id}">Editar</button>` : ''}</div>`; };
  const lista = (adm) => { const l = X.T.ctt.filter((c) => pe(c.irmao_id)).sort((a, b) => pe(a.irmao_id).nome.localeCompare(pe(b.irmao_id).nome)); return `<label for="bq">Buscar</label><input id="bq" type="search" autocomplete="off" placeholder="Nome do irmão ou da cunhada">${l.map((c) => cartao(c, adm)).join('')}`; };
  const form = (id) => {
    const c = X.T.ctt.find((x) => x.irmao_id == id) || {}, f = (i, t, v, y, m) => `<label for="${i}">${t}</label><input id="${i}" type="${y}" inputmode="${m}" maxlength="120" value="${esc(v || '')}">`, k = (i, on) => `<label class="chk"><input type="checkbox" id="${i}"${on !== false ? ' checked' : ''}>Mostrar aos irmãos</label>`;
    return `<p><b>Ir∴ ${esc(pe(id)?.nome)}</b></p><form data-f="contato">${f('ctc', 'Celular com DDD', num(c.celular || ''), 'tel', 'tel')}${f('cte', 'E-mail', c.email, 'email', 'email')}${k('ctm', c.mostra_contato)}<h2>Cunhada</h2>${c.esposa ? `<p>${esc(c.esposa)}</p>` : '<p class="sm mut">O nome é preenchido em Minha família.</p>'}${f('ctx', 'Celular com DDD', num(c.esposa_celular || ''), 'tel', 'tel')}${f('cty', 'E-mail', c.esposa_email, 'email', 'email')}${k('ctn', c.mostra_esposa)}<button class="btn p w">Salvar contato</button></form>`;
  };
  X.mini.unshift(() => ({ i: 'gente', t: 'Contatos', a: 'data-a="ir" data-s="contatos"' }));
  return {
    PAI: { ctedit: 'contatos' }, CAR: { contatos: ler, mctt: ler, ctedit: ler },
    IR: {
      contatos: () => `${voltar('home')}<h1>Contatos</h1>${X.abasAg('contatos')}<div class="rowb"><button class="btn" data-a="ir" data-s="mctt">Atualizar o meu contato</button></div>${lista()}<p class="sm mut">Toque no número para ligar.</p>`,
      mctt: () => `${voltar('contatos')}<h1>Meu contato</h1>${form(X.eu.id)}`,
    },
    AD: { contatos: () => `<h1>Contatos dos irmãos</h1>${lista(1)}`, ctedit: () => `${voltar('contatos')}<h1>Editar contato</h1>${form(X.V.id)}` },
    F: { async contato() { const m = X.V.m, v = (i) => $('#' + i).value.trim(); await rpc('salvar_contato', { p_irmao: m == 'adm' ? X.V.id : X.eu.id, p_celular: v('ctc'), p_email: v('cte'), p_esposa_celular: v('ctx'), p_esposa_email: v('cty'), p_mostra_contato: $('#ctm').checked, p_mostra_esposa: $('#ctn').checked }); X.V = { m, s: 'contatos' }; await recarrega(1); toast('Contato salvo.'); } },
  };
}
