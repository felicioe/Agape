// A Loja: dados, nominata da gestão e a importação dos cargos (adm).
export function modLoja(X) {
  const { db, $, esc, hoje, D, DL, I, toast, rpc, ok, pe, voltar, recarrega, draw } = X;
  const ler = async () => { const [l, n] = await Promise.all([db.from('loja').select('*').maybeSingle(), db.from('nominata').select('*').order('inicio', { ascending: false }).order('ordem')]); X.T.loja = ok(l) || {}; X.T.nom = ok(n); };
  const atual = () => { const i = X.T.nom.find((x) => x.inicio <= hoje() && x.fim >= hoje())?.inicio || X.T.nom[0]?.inicio; return X.T.nom.filter((x) => x.inicio == i); };
  const dt = (d) => `${D(d)}/${d.slice(0, 4)}`, nome = (x) => pe(x.irmao_id)?.nome || x.nome, ini = (n) => n.split(' ').filter((p) => p.length > 2).map((p) => p[0]).filter((_, i, a) => !i || i == a.length - 1).join('').toUpperCase();
  const linha = (cargo, n, eu) => `<div class="nom"><span class="av" aria-hidden="true">${esc(ini(n))}</span><div><b>${esc(cargo)}</b><br><span class="mut">Ir∴ ${esc(n)}</span>${eu ? ' <span class="tag g">Você</span>' : ''}</div></div>`;
  const dado = (i, t, v) => (v ? `<div class="nom">${I(i)}<div><span class="sm mut">${t}</span><br>${v}</div></div>` : '');
  const nominata = () => { const l = atual(); if (!l.length) return '<p>A nominata ainda não foi incluída.</p>'; const tem = new Set(l.map((x) => x.cargo)), hj = l[0].inicio <= hoje() && l[0].fim >= hoje(), ex = hj ? X.T.cargos.filter((c) => c.inicio <= hoje() && c.fim >= hoje() && !tem.has(c.cargo)) : []; return `<p class="mut">${dt(l[0].inicio)} a ${dt(l[0].fim)}</p>${[...l.map((x) => [x.cargo, nome(x), x.irmao_id]), ...ex.map((c) => [c.cargo, pe(c.irmao_id)?.nome || '', c.irmao_id])].map(([c, n, i]) => linha(c, n, i == X.eu.id)).join('')}`; };

  // Importação: "Cargo; Nome" por linha. O nome é ligado ao irmão do cadastro quando for igual ou único.
  const n0 = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/^ir\W*\s+/, '').replace(/[^a-z ]/g, '').replace(/\s+/g, ' ').trim();
  const acha = (t) => { const k = n0(t), a = X.T.irmaos.filter((i) => i.ativo), e = a.filter((i) => n0(i.nome) == k); if (e.length == 1) return e[0]; const p = k.split(' '), c = a.filter((i) => { const q = n0(i.nome).split(' '); return p.length > 1 && p.every((w) => q.includes(w)); }); return c.length == 1 ? c[0] : null; };
  const interpreta = (txt) => { const bons = [], ruins = []; for (const l of txt.split('\n').map((x) => x.trim()).filter(Boolean)) { const m = /^(.+?)\s*[;\t|:]\s*(.+)$/.exec(l); if (!m || m[1].length > 80 || m[2].length > 120) { ruins.push(l); continue; } const i = acha(m[2]); bons.push({ cargo: m[1], nome: i?.nome || m[2], irmao: i?.id || null }); } return { bons, ruins }; };

  X.mini.push(() => ({ i: 'templo', t: 'A Loja', a: 'data-a="ir" data-s="loja"' }));
  return {
    PAI: { nomimp: 'lojaadm' }, CAR: { loja: ler, lojaadm: ler, nomimp: ler },
    IR: { loja() { const l = X.T.loja, m = l.endereco && 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(l.endereco); return `${voltar('home')}<div style="text-align:center"><img alt="" src="img/brasao.webp" width="130" height="130"><h1 style="margin:8px 0 0">Cavaleiros de Adonhiram</h1><p class="mut" style="margin-top:2px">nº 204, GOSC</p></div>${dado('livro', 'Rito', esc(l.rito))}${dado('selo', 'Fundação', l.fundacao && DL(l.fundacao) + ' de ' + l.fundacao.slice(0, 4))}${dado('cal', 'Sessões', esc(l.reuniao))}${dado('templo', 'Endereço das sessões', l.endereco && `${esc(l.endereco)}<br><a href="${esc(m)}" target="_blank" rel="noopener">Abrir no mapa</a>`)}${dado('conta', 'E-mail', l.email && `<a href="mailto:${esc(l.email)}" style="overflow-wrap:anywhere">${esc(l.email)}</a>`)}<h2>Nominata</h2>${nominata()}`; } },
    AD: {
      lojaadm() { const l = X.T.loja, f = (id, t, v, x = '') => `<label for="${id}">${t}</label><input id="${id}" value="${esc(v || '')}" ${x}>`; return `<h1>A Loja</h1><h2>Nominata</h2>${nominata()}<div class="rowb"><button class="btn p" data-a="ir" data-s="nomimp" data-k="ed">Editar cargos</button><button class="btn" data-a="ir" data-s="nomimp" data-k="nova">Nova gestão</button></div><p class="sm mut">A nominata é informativa. Quem assina e quem tem acesso de administrador continua definido em Gestões.</p><h2>Dados</h2><form data-f="loja">${f('lr', 'Rito', l.rito)}${f('lf', 'Fundação', l.fundacao, 'type="date"')}${f('lq', 'Dia e horário das sessões', l.reuniao)}${f('le', 'Endereço das sessões', l.endereco, 'maxlength="200"')}${f('lm', 'E-mail', l.email, 'type="email" maxlength="120"')}<button class="btn p w">Salvar dados</button></form>`; },
      nomimp() {
        const nova = X.V.k == 'nova', a = atual(), p = X.V.prev; let [i, f] = X.V.per || (a.length ? [a[0].inicio, a[0].fim] : ['', '']); if (!X.V.per && nova && f) { const d = new Date(f + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + 1); i = d.toISOString().slice(0, 10); f = `${+f.slice(0, 4) + 1}${f.slice(4)}`; }
        if (p) return `${voltar('lojaadm')}<h1>Conferir nominata</h1><p>${dt(i)} a ${dt(f)}, <b>${p.bons.length}</b> ${p.bons.length == 1 ? 'cargo' : 'cargos'}.</p>${p.ruins.length ? `<p class="bad"><b>Não entendi:</b><br>${p.ruins.map(esc).join('<br>')}</p>` : ''}${p.bons.map((x) => `<div class="li"><div><b>${esc(x.cargo)}</b><br><span class="mut">${esc(x.nome)}</span></div>${x.irmao ? '<span class="tag g">No quadro</span>' : '<span class="tag y">Fora do quadro</span>'}</div>`).join('')}<div class="rowb">${p.bons.length ? '<button class="btn p" data-a="gravaNom">Salvar nominata</button>' : ''}<button class="btn" data-a="voltaNom">Corrigir</button></div>`;
        return `${voltar('lojaadm')}<h1>${nova ? 'Nova gestão' : 'Editar cargos'}</h1><form data-f="nomprev"><div class="g2"><div><label for="ni">Início</label><input id="ni" type="date" value="${i}" required${!nova && a.length ? ' readonly' : ''}></div><div><label for="nf">Fim</label><input id="nf" type="date" value="${f}" required></div></div><label for="nt">Cargos, um por linha</label><textarea id="nt" rows="14" required placeholder="Orador; Nome do irmão">${esc(X.V.txt ?? (nova ? a.map((x) => x.cargo + '; ').join('\n') : a.map((x) => `${x.cargo}; ${nome(x)}`).join('\n')))}</textarea><p class="sm mut">Escreva cargo, ponto e vírgula e o nome. Também dá para colar duas colunas de uma planilha. O app liga o nome ao cadastro do irmão.</p><button class="btn p w">Conferir</button></form>`;
      },
    },
    F: {
      nomprev() { const i = $('#ni').value, f = $('#nf').value; if (f <= i) return toast('O fim precisa ser depois do início.'); X.V.per = [i, f]; X.V.txt = $('#nt').value; X.V.prev = interpreta(X.V.txt); draw(1); },
      async loja() { ok(await db.from('loja').update({ rito: $('#lr').value.trim(), fundacao: $('#lf').value || null, reuniao: $('#lq').value.trim(), endereco: $('#le').value.trim(), email: $('#lm').value.trim() }).eq('id', 1)); await recarrega(); toast('Dados salvos.'); },
    },
    A: {
      voltaNom() { X.V.prev = null; draw(1); },
      async gravaNom() { await rpc('gravar_nominata', { p_inicio: X.V.per[0], p_fim: X.V.per[1], p_itens: X.V.prev.bons }); X.V = { m: 'adm', s: 'lojaadm' }; await recarrega(1); toast('Nominata salva.'); },
    },
  };
}
