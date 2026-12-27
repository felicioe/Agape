// Contatos dos irmãos e das cunhadas: um toque abre o WhatsApp ou o e-mail. Cada irmão cuida do seu e escolhe o que aparece.
export function modContatos(X) {
  const { $, esc, I, rpc, pe, voltar, recarrega, toast } = X;
  const ler = async () => { X.T.ctt = await rpc('contatos'); };
  const zap = (t) => 'https://wa.me/' + (t.length <= 11 ? '55' + t : t), num = (t) => (/^\d{10,11}$/.test(t) ? `(${t.slice(0, 2)}) ${t.slice(2, -4)}-${t.slice(-4)}` : t);
  const bt = (nome, tel, mail) => (tel ? `<a class="ct zap" href="${zap(tel)}" target="_blank" rel="noopener" aria-label="WhatsApp de ${esc(nome)}">${I('zap')}<span>WhatsApp</span></a>` : '<i class="ct"></i>') + (mail ? `<a class="ct" href="mailto:${esc(mail)}" aria-label="E-mail para ${esc(nome)}">${I('carta')}<span>E-mail</span></a>` : '<i class="ct"></i>');
  const quem = (t, nome, tel, mail, cl = '') => `<div class="cl ${cl}"><div>${t}${tel ? `<a class="sm mut" href="tel:${tel}">${num(tel)}</a>` : ''}</div>${bt(nome, tel, mail)}</div>`;
  // Duas abas: irmãos e cunhadas, cada uma em ordem alfabética.
  const oculto = (v) => (v ? '' : ' <span class="tag">Oculto</span>'), semCtt = '<span class="sm mut" style="display:block">Contato não informado</span>';
  const lista = (adm) => {
    const cu = X.V.k == 'cunhadas', l = X.T.ctt.filter((c) => pe(c.irmao_id) && (!cu || c.esposa || c.esposa_celular || c.esposa_email)).map((c) => { const n = pe(c.irmao_id).nome; return { c, n, t: cu ? c.esposa || 'Cunhada' : n }; }).sort((a, b) => a.t.localeCompare(b.t));
    const card = ({ c, n, t }) => { const tel = cu ? c.esposa_celular : c.celular, mail = cu ? c.esposa_email : c.email; return `<div class="cto" data-busca="${esc(cu ? t + ' ' + n : n)}">${quem(`<b>${cu ? '' : 'Ir∴ '}${esc(t)}</b>${oculto(cu ? c.mostra_esposa : c.mostra_contato)}${cu ? `<span class="sm mut" style="display:block">Esposa do Ir∴ ${esc(n)}</span>` : ''}${tel || mail ? '' : semCtt}`, t, tel, mail)}${adm ? `<button class="btn s" data-a="ir" data-s="ctedit" data-id="${c.irmao_id}" data-k="${cu ? 'cunhadas' : ''}">Editar</button>` : ''}</div>`; };
    return `<div class="seg tabs">${[['', 'Irmãos'], ['cunhadas', 'Cunhadas']].map(([k, r]) => `<button data-a="abaCtt" data-k="${k}" aria-pressed="${(k == 'cunhadas') == cu}">${r}</button>`).join('')}</div><label for="bq">Buscar</label><input id="bq" type="search" autocomplete="off" placeholder="${cu ? 'Nome da cunhada ou do irmão' : 'Nome do irmão'}"><p class="sm mut">${l.length} ${cu ? 'cunhadas' : 'irmãos'}. Toque no número para ligar.</p>${l.map(card).join('')}`;
  };
  const form = (id) => {
    const c = X.T.ctt.find((x) => x.irmao_id == id) || {}, f = (i, t, v, y, m) => `<label for="${i}">${t}</label><input id="${i}" type="${y}" inputmode="${m}" maxlength="120" value="${esc(v || '')}">`, k = (i, on) => `<label class="chk"><input type="checkbox" id="${i}"${on !== false ? ' checked' : ''}>Mostrar aos irmãos</label>`;
    return `<p><b>Ir∴ ${esc(pe(id)?.nome)}</b></p><form data-f="contato">${f('ctc', 'Celular com DDD', num(c.celular || ''), 'tel', 'tel')}${f('cte', 'E-mail', c.email, 'email', 'email')}${k('ctm', c.mostra_contato)}<h2>Cunhada</h2>${c.esposa ? `<p>${esc(c.esposa)}</p>` : '<p class="sm mut">O nome é preenchido em Minha família.</p>'}${f('ctx', 'Celular com DDD', num(c.esposa_celular || ''), 'tel', 'tel')}${f('cty', 'E-mail', c.esposa_email, 'email', 'email')}${k('ctn', c.mostra_esposa)}<button class="btn p w">Salvar contato</button></form>`;
  };
  X.mini.unshift(() => ({ i: 'gente', t: 'Contatos', a: 'data-a="ir" data-s="contatos"' }));
  return {
    PAI: { ctedit: 'contatos' }, CAR: { contatos: ler, mctt: ler, ctedit: ler },
    IR: {
      contatos: () => `${voltar('home')}<h1>Contatos</h1>${lista()}<button class="btn w" data-a="ir" data-s="mctt">Atualizar o meu contato</button>`,
      mctt: () => `${voltar('contatos')}<h1>Meu contato</h1>${form(X.eu.id)}`,
    },
    AD: { contatos: () => `<h1>Contatos dos irmãos</h1>${lista(1)}`, ctedit: () => `${voltar('contatos')}<h1>Editar contato</h1>${form(X.V.id)}` },
    A: { abaCtt(b) { X.V.k = b.k; X.draw(); } },
    F: { async contato() { const m = X.V.m, v = (i) => $('#' + i).value.trim(); await rpc('salvar_contato', { p_irmao: m == 'adm' ? X.V.id : X.eu.id, p_celular: v('ctc'), p_email: v('cte'), p_esposa_celular: v('ctx'), p_esposa_email: v('cty'), p_mostra_contato: $('#ctm').checked, p_mostra_esposa: $('#ctn').checked }); X.V = { m, s: 'contatos', k: X.V.k }; await recarrega(1); toast('Contato salvo.'); } },
  };
}
