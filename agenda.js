// Agenda: eventos da Loja (com lista) mais as datas importadas da Loja e do GOSC. A data do GOSC compartilhada aparece nas duas agendas.
export function modAgenda(X) {
  const { db, $, esc, hoje, D, H, I, toast, ask, rpc, ok, voltar, recarrega, faz, draw } = X;
  const ORI = { loja: 'Loja', gosc: 'GOSC' }, dt = (d) => new Date(d + 'T12:00:00'), mes = (d, o) => dt(d).toLocaleDateString('pt-BR', o).replace('.', '');
  const ler = async () => { X.T.ag = ok(await db.from('agenda').select('*').gte('data', hoje()).order('data').order('hora').limit(1000)); };
  const itens = (o) => [...X.T.ag.filter((x) => x.origem == o || (o == 'loja' && x.compartilhar)).map((x) => ({ ...x, gosc: o == 'loja' && x.origem == 'gosc' })), ...(o == 'loja' ? X.T.eventos.filter((e) => e.status != 'rascunho' && e.data >= hoje()).map((e) => ({ ev: e.id, data: e.data, hora: e.sessao_hora || e.hora, titulo: e.nome, local: e.local })) : [])].sort((a, b) => (a.data + (a.hora || '')).localeCompare(b.data + (b.hora || '')));
  const linha = (x, fim = '') => `<span class="dia"><b>${x.data.slice(8)}</b>${mes(x.data, { month: 'short' })}</span><span class="agt"><b>${esc(x.titulo)}</b><span class="mut">${[mes(x.data, { weekday: 'long' }), x.hora && H(x.hora)].filter(Boolean).join(', ')}</span>${x.local ? `<span class="mut">${esc(x.local)}</span>` : ''}${x.gosc ? '<span class="tag">GOSC</span>' : ''}${x.ev ? '<span class="tag y">Ver quem vai</span>' : ''}</span>${fim}`;
  const porMes = (l, f) => { let m = ''; return l.map((x) => { const k = x.data.slice(0, 7), t = k == m ? '' : `<h2 class="mes">${mes(x.data, { month: 'long' })} de ${k.slice(0, 4)}</h2>`; m = k; return t + f(x); }).join(''); };

  const marca = (at, on) => `<label class="chk" style="flex:1 1 100%"><input type="checkbox" ${at}${on ? ' checked' : ''}>Mostrar na agenda da Loja</label>`;

  // Uma data por linha: "25/01/2027; 20:00; Título; Local". Aceita também colar de planilha (tabulação).
  const data = (t) => { const m = /^(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2,4}))?$/.exec(t); if (!m) return null; const f = (a) => `${a}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; let a = m[3] ? (m[3].length == 2 ? '20' + m[3] : m[3]) : hoje().slice(0, 4); if (!m[3] && f(a) < hoje()) a = String(+a + 1); const d = new Date(f(a) + 'T12:00:00Z'); return !isNaN(d) && d.toISOString().slice(0, 10) == f(a) ? f(a) : null; };
  const hora = (t) => { const m = /^(\d{1,2})(?::(\d{2})|h(\d{2})?)$/i.exec(t.replace(/\s/g, '')); return m && +m[1] < 24 && +(m[2] || m[3] || 0) < 60 ? `${m[1].padStart(2, '0')}:${m[2] || m[3] || '00'}` : null; };
  const interpreta = (txt) => { const bons = [], ruins = []; for (const l of txt.split('\n').map((x) => x.trim()).filter(Boolean)) { const p = l.split(/\s*[;\t|]\s*/).filter(Boolean), d = data(p.shift() || ''), h = p.length ? hora(p[0]) : null; if (h) p.shift(); if (d && p[0]?.length > 1) bons.push({ data: d, hora: h || '', titulo: p[0].slice(0, 200), local: p.slice(1).join(', ').slice(0, 200) }); else ruins.push(l); } return { bons, ruins }; };

  X.mini.unshift(() => ({ i: 'cal', t: 'Agenda', a: 'data-a="ir" data-s="agenda"' }));
  return {
    PAI: { agimp: 'agendas', agedit: 'agendas' }, CAR: { agenda: ler, agendas: ler },
    IR: { agenda() { const o = X.V.k || 'loja', l = itens(o); return `${voltar('home')}<h1>Agenda</h1><div class="seg tabs">${Object.entries(ORI).map(([k, t]) => `<button data-a="abaAg" data-k="${k}" aria-pressed="${k == o}">${t}</button>`).join('')}</div>${X.eu?.adm ? `<div class="rowb"><button class="btn" data-a="geriAg" data-k="${o}">${I('cal')}${o == 'gosc' ? 'Editar e compartilhar datas' : 'Editar agenda'}</button></div>` : ''}${porMes(l, (x) => (x.ev ? `<button class="ag" data-a="ir" data-s="ev" data-id="${x.ev}">${linha(x)}</button>` : `<div class="ag">${linha(x)}</div>`)) || `<p>${o == 'loja' ? 'Nenhum encontro marcado.' : 'A agenda do GOSC ainda não foi incluída.'}</p>`}`; } },
    AD: {
      agendas() { const o = X.V.k || 'loja', l = itens(o).filter((x) => !x.ev); return `<h1>Agenda</h1><div class="rowb"><button class="btn p" data-a="ir" data-s="agimp" data-k="${o}">${I('mais')}Incluir datas</button></div><div class="seg tabs">${['loja', 'gosc'].map((k) => `<button data-a="abaAg" data-k="${k}" aria-pressed="${k == o}">${ORI[k]}</button>`).join('')}</div>${o == 'loja' ? '<p class="mut">Os eventos com lista já aparecem sozinhos na agenda. Aqui ficam só as outras datas e as do GOSC compartilhadas.</p>' : '<p class="mut">Marque as datas que também devem aparecer na agenda da Loja.</p>'}${porMes(l, (x) => `<div class="ag" style="flex-wrap:wrap">${linha(x, `<button class="btn s" data-a="ir" data-s="agedit" data-id="${x.id}" data-k="${o}" aria-label="Editar ${esc(x.titulo)}">Editar</button>`)}${x.origem == 'gosc' ? marca(`data-c="compAg" data-id="${x.id}"`, x.compartilhar) : ''}</div>`) || '<p>Nenhuma data.</p>'}`; },
      agedit() {
        const x = X.T.ag?.find((y) => y.id == X.V.id), v = `<button class="back" data-a="abaAgs">${I('volta')}Voltar</button>`; if (!x) return `${v}<p>Esta data não está mais na agenda.</p>`;
        return `${v}<h1>Editar data ${x.origem == 'gosc' ? 'do GOSC' : 'da Loja'}</h1><form data-f="agedit"><label for="aet">Título</label><input id="aet" value="${esc(x.titulo)}" required minlength="2" maxlength="200"><label for="aed">Data</label><input id="aed" type="date" value="${x.data}" min="${hoje()}" required><label for="aeh">Hora (opcional)</label><input id="aeh" type="time" value="${(x.hora || '').slice(0, 5)}"><label for="ael">Local (opcional)</label><input id="ael" value="${esc(x.local || '')}" maxlength="200">${x.origem == 'gosc' ? marca('id="aec"', x.compartilhar) : ''}<button class="btn p w">Salvar</button></form><button class="btn d w" data-a="tiraAg" data-id="${x.id}">Excluir da agenda</button>${x.compartilhar ? '<p class="sm mut">Excluir tira a data das duas agendas. Para tirar só da Loja, desmarque a caixa e salve.</p>' : ''}`;
      },
      agimp() {
        const p = X.V.prev; return `${voltar('agendas')}<h1>Incluir datas</h1>${p ? `<p><b>${p.bons.length}</b> ${p.bons.length == 1 ? 'data pronta' : 'datas prontas'} para a agenda ${X.V.o == 'loja' ? 'da Loja' : 'do GOSC'}.</p>${p.ruins.length ? `<p class="bad"><b>Não entendi ${p.ruins.length == 1 ? 'esta linha' : 'estas linhas'}:</b><br>${p.ruins.map(esc).join('<br>')}</p>` : ''}${X.V.o == 'gosc' && p.bons.length ? '<p>Marque as que também devem aparecer na agenda da Loja.</p>' : ''}${p.bons.map((x, i) => `<div class="ag" style="flex-wrap:wrap">${linha(x)}${X.V.o == 'gosc' ? marca(`data-c="compPrev" data-i="${i}"`, x.compartilhar) : ''}</div>`).join('')}<div class="rowb">${p.bons.length ? '<button class="btn p" data-a="gravaAg">Incluir na agenda</button>' : ''}<button class="btn" data-a="voltaAg">Corrigir</button></div>`
          : `<form data-f="agprev"><label for="ago">Agenda</label><select id="ago">${X.opt([['loja', 'Loja'], ['gosc', 'GOSC']], X.V.o || X.V.k || 'loja')}</select><label for="agt">Datas, uma por linha</label><textarea id="agt" rows="9" required placeholder="25/01/2027; 20:00; Sessão magna; Florianópolis">${esc(X.V.txt || '')}</textarea><p class="sm mut">Escreva data, hora, título e local, separados por ponto e vírgula. Hora e local são opcionais. Também dá para copiar as colunas de uma planilha e colar aqui.</p><button class="btn p w">Conferir</button></form>`}`;
      },
    },
    F: { agprev() { const txt = $('#agt').value, o = $('#ago').value; X.V.txt = txt; X.V.o = o; X.V.prev = interpreta(txt); draw(1); },
      async agedit() {
        const k = X.V.k; await rpc('editar_agenda', { p_id: X.V.id, p_data: $('#aed').value, p_hora: $('#aeh').value || null, p_titulo: $('#aet').value.trim(), p_local: $('#ael').value.trim(), p_compartilhar: !!$('#aec')?.checked });
        X.V = { m: 'adm', s: 'agendas', k }; await recarrega(1); toast('Data salva.');
      },
    },
    C: {
      compPrev(el) { X.V.prev.bons[el.dataset.i].compartilhar = el.checked; },
      async compAg(el) {
        const on = el.checked; try { await rpc('compartilhar_agenda', { p_id: el.dataset.id, p_sim: on }); } catch (e) { el.checked = !on; throw e; }
        await recarrega(); toast(on ? 'Agora aparece na agenda da Loja.' : 'Saiu da agenda da Loja. Continua na do GOSC.');
      },
    },
    A: {
      abaAg(b) { X.V.k = b.k; draw(); },
      // atalho do adm: sai da visão de irmão direto para a edição da mesma agenda
      geriAg(b) { X.V = { m: 'adm', s: 'agendas', k: b.k }; draw(1); },
      abaAgs() { X.V = { m: 'adm', s: 'agendas', k: X.V.k }; draw(1); },
      voltaAg() { X.V.prev = null; draw(1); },
      async gravaAg() { const n = await rpc('importar_agenda', { p_origem: X.V.o, p_itens: X.V.prev.bons }); X.V = { m: 'adm', s: 'agendas', k: X.V.o }; await recarrega(1); toast(n == 1 ? '1 data incluída.' : `${n} datas incluídas.`); },
      tiraAg(b) { const x = X.T.ag.find((y) => y.id == b.id); ask(`Excluir "${x.titulo}", de ${D(x.data)}?`, 'Excluir', () => faz(async () => { ok(await db.from('agenda').delete().eq('id', b.id)); X.V = { m: 'adm', s: 'agendas', k: X.V.k }; await recarrega(1); toast('Data excluída.'); })); },
    },
  };
}
