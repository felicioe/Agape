// Aniversários da Loja: irmãos, cunhadas, sobrinhos, casamentos e iniciações. A família fica vinculada ao cadastro do irmão.
export function modAniver(X) {
  const { db, $, esc, hoje, I, opt, toast, ask, ok, pe, voltar, recarrega, faz, draw } = X;
  const TIPOS = { esposa: 'Esposa', filho: 'Filho ou filha', genitor: 'Pai ou mãe', outro: 'Outro familiar' }, FILTRO = { t: 'Todos', i: 'Irmãos', f: 'Família', c: 'Bodas', n: 'Iniciação' };
  const d2 = (n) => String(n).padStart(2, '0'), ano = () => +hoje().slice(0, 4), anos = (n) => `${n} ano${n == 1 ? '' : 's'}`, mesN = (k, o = 'long') => new Date(2024, k - 1, 1).toLocaleDateString('pt-BR', { month: o }).replace('.', '');
  const ler = async () => { const [f, d, j] = await Promise.all([db.from('familiares').select('*').order('nome'), db.from('irmaos_datas').select('*'), db.from('loja').select('fundacao').maybeSingle()]); X.T.fams = ok(f); X.T.datas = ok(d); X.T.fund = ok(j)?.fundacao; };
  const todos = () => {
    const at = new Map(X.T.irmaos.filter((i) => i.ativo).map((i) => [i.id, i])), l = [...at.values()].filter((i) => i.aniv_dia).map((i) => ({ k: 'i', d: i.aniv_dia, m: i.aniv_mes, t: 'Ir∴ ' + i.nome, s: 'Irmão' }));
    for (const f of X.T.fams) { const i = at.get(f.irmao_id); if (i && f.dia && f.mostrar) l.push({ k: 'f', d: f.dia, m: f.mes, t: f.nome, s: (f.tipo == 'esposa' ? 'Cunhada, esposa do Ir∴ ' : f.tipo == 'filho' ? 'Sobrinho(a), filho(a) do Ir∴ ' : 'Família do Ir∴ ') + i.nome }); }
    for (const x of X.T.datas) { const i = at.get(x.irmao_id); if (!i) continue; const e = X.T.fams.find((f) => f.irmao_id == i.id && f.tipo == 'esposa'), p = (dt, k, t, g) => { if (dt) l.push({ k, d: +dt.slice(8), m: +dt.slice(5, 7), a: +dt.slice(0, 4), t, s: g }); }; p(x.casamento, 'c', `Ir∴ ${i.nome}${e ? ' e ' + e.nome : ''}`, 'Casamento'); p(x.iniciacao, 'n', 'Ir∴ ' + i.nome, 'Iniciação' + (x.loja_iniciacao ? ', ' + x.loja_iniciacao : '')); }
    if (X.T.fund) l.push({ k: 'l', d: +X.T.fund.slice(8), m: +X.T.fund.slice(5, 7), a: +X.T.fund.slice(0, 4), t: 'Fundação da nossa Loja', s: 'Cavaleiros de Adonhiram nº 204' });
    return l.sort((a, b) => a.m - b.m || a.d - b.d || 'ifcn'.indexOf(a.k) - 'ifcn'.indexOf(b.k) || a.t.localeCompare(b.t));
  };
  const bis = (a) => (a % 4 == 0 && a % 100 != 0) || a % 400 == 0, ehHoje = (x) => { const [, m, d] = hoje().split('-').map(Number); return x.m == m && (x.d == d || (x.m == 2 && x.d == 29 && d == 28 && !bis(ano()))) && !(x.a && x.a >= ano()); };

  X.mini.push(() => { const n = X.T.fams ? todos().filter(ehHoje).length : 0; return { i: 'bolo', t: 'Aniversários', b: n ? 'Hoje' : '', a: 'data-a="ir" data-s="aniv"' }; });

  const de = () => (X.V.m == 'adm' ? X.V.id : X.eu.id);
  const familia = () => {
    const i = pe(de()), x = X.T.datas.find((y) => y.irmao_id == i.id) || {}, l = X.T.fams.filter((f) => f.irmao_id == i.id).sort((a, b) => Object.keys(TIPOS).indexOf(a.tipo) - Object.keys(TIPOS).indexOf(b.tipo)), adm = X.V.m == 'adm', id = adm ? ` data-id="${i.id}"` : '';
    return `${voltar(adm ? 'acessos' : 'aniv')}<h1>${adm ? 'Família e datas' : 'Minha família'}</h1><p>Ir∴ ${esc(i.nome)}</p><div class="rowb"><button class="btn p" data-a="ir" data-s="fform"${id}>${I('mais')}Incluir familiar</button></div>${l.map((f) => `<div class="li"><div><b>${esc(f.nome)}</b><br><span class="sm mut">${TIPOS[f.tipo]}, ${f.dia ? `${d2(f.dia)}/${d2(f.mes)}` : 'sem data'}</span>${f.mostrar && f.dia ? '' : ' <span class="tag">Não aparece</span>'}</div><button class="btn s" data-a="ir" data-s="fform"${id} data-k="${f.id}">Editar</button></div>`).join('') || '<p>Nenhum familiar incluído.</p>'}
    <h2>Datas do irmão</h2><form data-f="datas"><label for="dc">Casamento</label><input id="dc" type="date" max="${hoje()}" value="${x.casamento || ''}"><label for="di">Iniciação</label><input id="di" type="date" max="${hoje()}" value="${x.iniciacao || ''}"><label for="dl">Loja da iniciação</label><input id="dl" maxlength="80" value="${esc(x.loja_iniciacao || '')}">${[['del', 'Elevação', x.elevacao], ['dex', 'Exaltação', x.exaltacao], ['dinst', 'Instalação', x.instalacao]].map(([i, t, v]) => `<label for="${i}">${t}</label><input id="${i}" type="date" max="${hoje()}" value="${v || ''}">`).join('')}<button class="btn p w">Salvar datas</button></form><p class="sm mut">Os irmãos veem os nomes e o dia e mês de quem está marcado para aparecer. Os avisos do celular não mostram o nome dos filhos.</p>`;
  };
  const form = () => {
    const f = X.T.fams.find((y) => y.id == X.V.k) || { nome: '', tipo: 'filho', mostrar: true };
    return `<button class="back" data-a="voltaFam">${I('volta')}Voltar</button><h1>${f.id ? 'Editar familiar' : 'Novo familiar'}</h1><form data-f="fam"><label for="fn">Nome</label><input id="fn" value="${esc(f.nome)}" required maxlength="120"><label for="ft">Parentesco</label><select id="ft">${opt(Object.entries(TIPOS).map(([k, t]) => [k, t]), f.tipo)}</select><label for="fa">Aniversário (dia e mês)</label><input id="fa" inputmode="numeric" maxlength="5" placeholder="25/12" value="${f.dia ? `${d2(f.dia)}/${d2(f.mes)}` : ''}"><label class="chk"><input type="checkbox" id="fm"${f.mostrar ? ' checked' : ''}>Aparecer nos aniversários e nos avisos</label><button class="btn p w">Salvar</button></form>${f.id ? `<button class="btn w" data-a="tiraFam" data-id="${f.id}">Excluir familiar</button>` : ''}`;
  };
  const fim = async (t) => { X.V = { m: X.V.m, s: 'fam', id: X.V.id }; await recarrega(1); toast(t); };
  return {
    datas: ler, PAI: { fam: 'acessos', fform: 'acessos' }, CAR: { aniv: ler, fam: ler, fform: ler },
    IR: {
      aniv() {
        const f = X.V.k || 't', l = todos().filter((x) => f == 't' || x.k == f), m = +hoje().slice(5, 7), dia = +hoje().slice(8), ms = X.V.ano ? [...Array(12)].map((_, i) => ((m - 1 + i) % 12) + 1) : [m, (m % 12) + 1], hj = l.filter(ehHoje);
        const lin = (x) => { const y = x.m < m ? ano() + 1 : ano(), n = x.a ? y - x.a : 0; return n < 0 || (x.a && !n) ? '' : `<div class="ag${ehHoje(x) ? ' hj' : ''}"><span class="dia"><b>${d2(x.d)}</b>${mesN(x.m, 'short')}</span><span class="agt"><b>${esc(x.t)}</b><span class="mut">${esc(x.s)}${n ? ', ' + anos(n) : ''}</span></span></div>`; };
        return `${voltar('home')}<h1>Aniversários</h1><div class="chips" role="group" aria-label="Mostrar">${Object.entries(FILTRO).map(([k, t]) => `<button data-a="filAn" data-k="${k}" aria-pressed="${k == f}">${t}</button>`).join('')}</div>${hj.length ? `<h2>Hoje</h2>${hj.map(lin).join('')}` : ''}${ms.map((k, i) => { const z = l.filter((x) => x.m == k && (k != m || ((X.V.ano || x.d >= dia) && !ehHoje(x)))).map(lin).join(''); return `<h2 class="mes">${mesN(k)}</h2>${z || `<p class="mut">${k == m && !i ? 'Nenhuma outra data até o fim do mês.' : 'Nenhuma data.'}</p>`}`; }).join('')}${X.V.ano ? '' : '<button class="btn w" data-a="anoAn">Ver o ano todo</button>'}<button class="btn p w" data-a="ir" data-s="fam">Minha família e minhas datas</button>`;
      },
      fam: familia, fform: form,
    },
    AD: { fam: familia, fform: form },
    A: {
      filAn(b) { X.V.k = b.k; draw(); }, anoAn() { X.V.ano = 1; draw(); },
      voltaFam() { X.V = { m: X.V.m, s: 'fam', id: X.V.id, ok: 1 }; draw(1); },
      tiraFam(b) { ask('Excluir este familiar do cadastro?', 'Excluir', () => faz(async () => { ok(await db.from('familiares').delete().eq('id', b.id)); await fim('Familiar excluído.'); })); },
    },
    F: {
      async fam() {
        const a = $('#fa').value.trim(), m = /^(\d{1,2})\D(\d{1,2})$/.exec(a) || /^(\d{2})(\d{2})$/.exec(a); if (a && (!m || +m[2] < 1 || +m[2] > 12 || +m[1] < 1 || +m[1] > new Date(2024, +m[2], 0).getDate())) return toast('Escreva o aniversário com dia e mês, como 25/12.');
        const v = { nome: $('#fn').value.trim(), tipo: $('#ft').value, dia: m ? +m[1] : null, mes: m ? +m[2] : null, mostrar: $('#fm').checked };
        ok(await (X.V.k ? db.from('familiares').update(v).eq('id', X.V.k) : db.from('familiares').insert({ ...v, irmao_id: de() }))); await fim('Familiar salvo.');
      },
      async datas() { ok(await db.from('irmaos_datas').upsert({ irmao_id: de(), casamento: $('#dc').value || null, iniciacao: $('#di').value || null, elevacao: $('#del').value || null, exaltacao: $('#dex').value || null, instalacao: $('#dinst').value || null, loja_iniciacao: $('#dl').value.trim() || null })); await recarrega(); toast('Datas salvas.'); },
    },
  };
}
