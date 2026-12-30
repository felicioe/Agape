// Legislação e publicações do GOSC, nas mesmas seções do site. A busca corre no banco, no texto inteiro (buscar_publicacoes).
export function modLegislacao(X) {
  const { db, $, esc, I, ok, rpc, toast, ask, voltar, recarrega, draw, faz } = X, B = () => db.storage.from('publicacoes'), POR = 20;
  const DA = (d) => (d ? d.split('-').reverse().join('/') : 'Sem data'), MIN = /^(de|do|da|dos|das|e|para|em|a|o)$/, Cap = (s) => s.toLowerCase().replace(/[^\s/]+/g, (w, i) => (i && MIN.test(w) ? w : w[0].toUpperCase() + w.slice(1))).replace(/\bGosc\b/g, 'GOSC').replace(/\bFuntemplo\b/g, 'FUNTEMPLO');
  const FIL = ['q', 'secao', 'tipo', 'tema', 'de', 'ate', 'ordem'], vazio = () => ({ ordem: 'relevancia', pag: 0 });
  // Os filtros ficam guardados: abrir uma publicação e voltar não perde a busca.
  let S = vazio(), R = null, DOC = null, vez = 0;
  const usa = () => FIL.some((k) => k != 'ordem' && S[k]);
  // Pastas: seção do site > tipo > assunto > documentos. Pasta pequena ou com um item só abre direto a lista.
  const PL = { Ata: 'Atas', Ato: 'Atos', Comunicado: 'Comunicados', Decreto: 'Decretos', Documento: 'Documentos', Lei: 'Leis', 'Orientação': 'Orientações', 'Prancha-circular': 'Pranchas-circulares', 'Projeto de lei': 'Projetos de lei', Ritual: 'Rituais', 'Texto principal': 'Constituição, códigos e regulamentos' }, ORD = ['Texto principal', 'Lei', 'Decreto', 'Ato'];
  const soma = (m) => Object.values(m).reduce((a, b) => a + b, 0), busco = () => S.todas || S.q || S.de || S.ate;
  const pastas = () => {
    if (busco() || S.tema) return null; if (!S.secao && !S.tipo) return { k: 'secao', m: conta('secao') };
    const f = { secao: S.secao, tipo: S.tipo }, m = conta('tipo', f); if (soma(m) <= 12) return null; if (!S.tipo && Object.keys(m).length > 1) return { k: 'tipo', m };
    const t = conta('tema', f); return Object.keys(t).length > 1 ? { k: 'tema', m: t } : null;
  };
  const lista = () => usa() && !pastas();
  const nomeP = (k, v) => (k == 'secao' ? Cap(v) : k == 'tipo' ? PL[v] || v : v);
  const ordena = (k, l) => { const p = (v) => (k == 'secao' ? (v == 'LEGISLAÇÃO' ? 0 : 1) : k == 'tipo' ? (ORD.indexOf(v) + 1 || 9) : v == 'Outros' ? 1 : 0); return l.sort((a, b) => p(a) - p(b) || nomeP(k, a).localeCompare(nomeP(k, b), 'pt-BR')); };
  const sub = (k, v) => { if (k != 'secao') return ''; const t = ordena('tipo', Object.keys(conta('tipo', { secao: v }))); return t.length > 1 ? t.slice(0, 4).map((x) => (x == 'Texto principal' ? 'códigos' : (PL[x] || x).toLowerCase())).join(', ') : ''; };
  const pastaHtml = (g) => ordena(g.k, Object.keys(g.m)).map((v) => { const x = sub(g.k, v); return `<button class="li sec" data-a="pubpasta" data-n="${g.k}" data-k="${esc(v)}"><span><b>${esc(nomeP(g.k, v))}</b>${x ? `<br><span class="sm mut">${esc(x)}</span>` : ''}</span><b class="v">${g.m[v].toLocaleString('pt-BR')}</b></button>`; }).join('');
  const conta = (k, f = {}) => { const m = {}; for (const r of X.T.pubs || []) if (r[k] != null && Object.entries(f).every(([c, v]) => !v || r[c] == v)) m[r[k]] = (m[r[k]] || 0) + +r.n; return m; };
  const opc = (k, todos, f) => { const m = conta(k, f); if (S[k] && !m[S[k]]) m[S[k]] = 0; return `<option value="">${todos}</option>${Object.keys(m).sort((a, b) => a.localeCompare(b, 'pt-BR')).map((v) => `<option value="${esc(v)}"${S[k] == v ? ' selected' : ''}>${esc(k == 'secao' ? Cap(v) : v)} (${m[v]})</option>`).join('')}`; };
  // h traz o trecho sem acento, com as palavras achadas entre \x01 e \x02; t é o mesmo trecho no texto original.
  const marca = (t, h) => { if (!h) return ''; let i = 0, o = '', on = 0; for (const c of h) { if (c == '\x01') { o += '<mark>'; on = 1; } else if (c == '\x02') { o += '</mark>'; on = 0; } else o += esc(t[i++] ?? ''); } return o + (on ? '</mark>' : ''); };
  async function busca(mais) {
    const n = ++vez; if (!mais) { S.pag = 0; R = null; draw(); }
    const l = await rpc('buscar_publicacoes', { p_texto: S.q || null, p_secao: S.secao || null, p_tipo: S.tipo || null, p_tema: S.tema || null, p_de: S.de || null, p_ate: S.ate || null, p_ordem: S.ordem, p_pagina: S.pag });
    if (n != vez) return; R = mais ? [...R, ...l] : l; if (X.V.s == 'legis') draw();
  }
  const pega = (f) => { for (const k of FIL) { const e = f.querySelector(`[name=${k}]`); if (e) S[k] = e.value.trim(); } };
  const cartao = (p) => `<article class="pub"><button class="pubt" data-a="ir" data-s="publ" data-id="${p.id}"><b>${esc(p.titulo)}</b></button>${p.ementa ? `<p class="sm">${esc(p.ementa)}</p>` : ''}<p class="sm mut">${DA(p.publicado_em)} · ${esc(Cap(p.secao))} · ${esc(p.tema)}${p.grau != 'Aprendiz' ? ` · <span class="tag y">Grau de ${p.grau}</span>` : ''}</p>${p.marcas ? `<p class="trecho">… ${marca(p.trecho, p.marcas)} …</p>` : ''}<div class="rowb"><button class="btn s p" data-a="ir" data-s="publ" data-id="${p.id}">Ler</button><button class="btn s" data-a="pubpdf" data-id="${p.id}">Baixar PDF</button></div></article>`;
  // Realça no texto as palavras buscadas, sem depender de acento.
  const sa = (t) => t.replace(/[\u00C0-\u017F]/g, (c) => c.normalize('NFD')[0]).toLowerCase();
  const realca = (t) => { const w = [...new Set(sa(S.q || '').match(/[a-z0-9]{3,}/g) || [])].map((x) => (x.length > 5 ? x.slice(0, -2) : x)); if (!w.length) return esc(t); const n = sa(t), re = new RegExp(`\\b(?:${w.join('|')})[a-z0-9]*`, 'g'); let o = '', i = 0, m; while ((m = re.exec(n))) { o += esc(t.slice(i, m.index)) + `<mark>${esc(t.slice(m.index, m.index + m[0].length))}</mark>`; i = m.index + m[0].length; } return o + esc(t.slice(i)); };
  X.mini.splice(2, 0, () => ({ i: 'lei', t: 'Legislação', a: 'data-a="ir" data-s="legis" data-k="ini"' }));
  const lerRes = async () => { X.T.pubs = await rpc('resumo_publicacoes'); if (lista() && !R) busca().catch((e) => toast(e.message)); };
  const falta = (t) => (t || '').length < 80;
  const lerZip = async (f) => { if (!window.JSZip) await new Promise((o, n) => { const s = document.createElement('script'); s.src = 'lib/jszip-3.10.1.js'; s.onload = o; s.onerror = n; document.head.append(s); }); const z = await window.JSZip.loadAsync(f), i = Object.values(z.files).find((x) => /(^|\/)indice\.json$/.test(x.name)); return i ? { z, l: JSON.parse(await i.async('string')) } : null; };
  const mod = {
    PAI: { publ: 'legis', pubimp: 'legis' }, CAR: { legis: lerRes, pubimp: lerRes, publ: async () => { DOC = ok(await db.from('publicacoes').select('id,secao,tipo,numero,titulo,ementa,tema,publicado_em,grau,arquivo,tamanho,paginas,texto').eq('id', X.V.id).maybeSingle()); if (!X.T.pubs) X.T.pubs = await rpc('resumo_publicacoes'); } },
    IR: {
      legis() {
        // Vindo do ícone ou do menu, começa pelas pastas. Voltando de uma publicação, mantém o lugar.
        if (X.V.k == 'ini') { S = vazio(); R = null; X.V.k = null; }
        const g = pastas(), tr = ['secao', 'tipo', 'tema'].filter((k) => S[k]).map((k) => nomeP(k, S[k])), nivel = tr[tr.length - 1], tot = soma(conta('secao')), f = S.de || S.ate;
        const topo = usa() ? `<button class="back" data-a="pubsobe">${I('volta')}Voltar</button>` : X.V.m == 'adm' ? '' : voltar('home');
        return `${topo}<h1>${esc(nivel == 'Legislação' ? 'Leis, decretos e atos' : nivel || 'Legislação')}</h1>${nivel ? `<p class="mut">${['Legislação', ...tr.slice(0, -1)].filter((x, n, l) => x != l[n - 1]).map(esc).join(' › ')}</p>` : ''}<form data-f="pubbusca" role="search"><label for="pbq">${nivel ? `Buscar em ${esc(nivel)}` : 'Buscar no título e no texto'}</label><div class="busq"><input id="pbq" name="q" type="search" autocomplete="off" enterkeyhint="search" value="${esc(S.q || '')}" placeholder="Ex.: lei 176"><button class="btn p">Buscar</button></div><details${f ? ' open' : ''}><summary><b>Filtrar por seção, tema e data</b></summary><p class="sm mut">Para uma frase exata, use aspas. Para tirar uma palavra, ponha um traço antes dela.</p><label for="pbs">Seção</label><select id="pbs" name="secao">${opc('secao', 'Todas as seções')}</select><label for="pbt">Tipo</label><select id="pbt" name="tipo">${opc('tipo', 'Todos os tipos', { secao: S.secao })}</select><label for="pbm">Tema</label><select id="pbm" name="tema">${opc('tema', 'Todos os temas', { secao: S.secao, tipo: S.tipo })}</select><div class="g2"><div><label for="pbd">Publicado de</label><input id="pbd" name="de" type="date" value="${S.de || ''}"></div><div><label for="pba">Até</label><input id="pba" name="ate" type="date" value="${S.ate || ''}"></div></div><label for="pbo">Ordem</label><select id="pbo" name="ordem">${[['relevancia', 'Mais relevantes'], ['recentes', 'Mais recentes'], ['antigas', 'Mais antigas']].map(([k, t]) => `<option value="${k}"${S.ordem == k ? ' selected' : ''}>${t}</option>`).join('')}</select><button class="btn p w">Aplicar filtros</button></details></form>${g ? (tot ? `<h2>${{ secao: 'Pastas', tipo: 'Por tipo', tema: 'Por assunto' }[g.k]}</h2>${pastaHtml(g)}${g.k == 'secao' ? `<p class="sm mut">${tot.toLocaleString('pt-BR')} publicações, separadas como no site do GOSC. O que é de Companheiro ou de Mestre só aparece para quem tem o grau.</p>` : `<button class="btn w" data-a="pubtodas">Ver todas (${soma(g.m).toLocaleString('pt-BR')})</button>`}` : '<p>Nenhuma publicação ainda.</p>') : (!R ? '<p class="mut" role="status">Buscando…</p>' : R.length ? `<h2 role="status">${(+R[0].total).toLocaleString('pt-BR')} ${R[0].total == 1 ? 'publicação' : 'publicações'}</h2>${R.map(cartao).join('')}${R.length < R[0].total ? `<button class="btn w" data-a="pubmais">Mostrar mais ${Math.min(POR, R[0].total - R.length)}</button>` : ''}` : '<h2 role="status">Nada encontrado</h2><p>Tente menos palavras, ou limpe os filtros.</p>')}${X.pode('adm') && !usa() ? '<div class="rowb"><button class="btn s" data-a="ir" data-s="pubimp">Incluir publicações</button></div>' : ''}`;
      },
      publ() {
        const p = DOC?.id == X.V.id ? DOC : null; if (!p) return `${voltar('legis')}<p>${X.V.ok ? 'Publicação não encontrada.' : 'Carregando…'}</p>`; const secs = Object.keys(conta('secao')), tms = Object.keys(conta('tema'));
        return `${voltar('legis')}<h1 class="pubh">${esc(p.titulo)}</h1>${p.ementa ? `<p>${esc(p.ementa)}</p>` : ''}<p class="mut">${p.publicado_em ? 'Publicado em ' + DA(p.publicado_em) : 'Sem data de publicação'}<br>${esc(Cap(p.secao))} · ${esc(p.tipo)} · ${esc(p.tema)}${p.grau != 'Aprendiz' ? `<br>Grau de ${p.grau}` : ''}</p><button class="btn p w" data-a="pubpdf" data-id="${p.id}">Baixar PDF${p.tamanho ? ` (${p.tamanho > 1048576 ? (p.tamanho / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(p.tamanho / 1024)) + ' KB'})` : ''}</button>${falta(p.texto) ? '<p class="mut">Este arquivo não tem texto para ler aqui. Alguns PDFs do site trazem só a capa: o conteúdo completo está no site do GOSC.</p>' : `<h2>Texto</h2><p class="sm mut">Texto tirado do PDF para leitura e busca. Para citar, confira o PDF.</p><div class="leitura">${realca(p.texto)}</div>`}${X.pode('adm') ? `<details><summary><b>Corrigir dados</b></summary><form data-f="pubed"><label for="pet">Título</label><input id="pet" maxlength="400" value="${esc(p.titulo)}" required><label for="pes">Seção</label><select id="pes">${[...new Set([p.secao, ...secs])].map((s) => `<option value="${esc(s)}"${s == p.secao ? ' selected' : ''}>${esc(Cap(s))}</option>`).join('')}</select><label for="pem">Tema</label><select id="pem">${[...new Set([p.tema, ...tms])].sort().map((s) => `<option${s == p.tema ? ' selected' : ''}>${esc(s)}</option>`).join('')}</select><label for="ped">Data de publicação</label><input id="ped" type="date" value="${p.publicado_em || ''}"><label for="peg">Quem pode ver</label><select id="peg">${[['Aprendiz', 'Todos os irmãos'], ['Companheiro', 'Companheiros e Mestres'], ['Mestre', 'Só Mestres']].map(([g, t]) => `<option value="${g}"${g == p.grau ? ' selected' : ''}>${t}</option>`).join('')}</select><button class="btn p w">Salvar</button></form><button class="btn d w" data-a="pubex">Tirar do app</button></details>` : ''}`;
      },
      pubimp: () => `${voltar('legis')}<h1>Incluir publicações</h1><p>Escolha os pacotes ZIP preparados, com o índice e os PDFs. O que já está no app não é duplicado.</p><label for="pbz">Pacotes ZIP</label><input id="pbz" type="file" accept=".zip,application/zip" multiple data-c="pbz"><p id="pbst" role="status"></p>`,
    },
    F: {
      pubbusca() { pega($('[data-f=pubbusca]')); document.activeElement?.blur(); S.todas = usa() ? 1 : 0; return usa() ? busca() : (R = null, draw()); },
      async pubed() { await rpc('editar_publicacao', { p_id: DOC.id, p_titulo: $('#pet').value, p_secao: $('#pes').value, p_tema: $('#pem').value, p_data: $('#ped').value || null, p_grau: $('#peg').value }); R = null; await recarrega(); toast('Publicação atualizada.'); },
    },
    C: {
      async pbz(el) {
        const v = X.V, st = (t) => { const e = $('#pbst'); if (e) e.textContent = t; }; let n = 0, ja = 0; const erros = []; if (!el.files.length) return; el.disabled = true;
        const tem = new Set(); for (let i = 0; ; i += 1000) { const l = ok(await db.from('publicacoes').select('arquivo').order('arquivo').range(i, i + 999)); l.forEach((x) => tem.add(x.arquivo)); if (l.length < 1000) break; }
        for (const f of el.files) {
          st(`Abrindo ${f.name}…`); const p = await lerZip(f).catch((e) => { console.warn(e); return null; }); if (!p) { erros.push(f.name); continue; } const fila = p.l.slice(); let feitos = 0;
          const leva = async () => { for (let x; (x = fila.shift()); ) { try { if (tem.has(x.arquivo)) ja++; else { const b = new Blob([await p.z.file(x.arquivo).async('uint8array')], { type: 'application/pdf' }), { error } = await B().upload(x.arquivo, b, { contentType: 'application/pdf' }); if (error && !/exists|duplicate/i.test(error.message)) throw error; if (await rpc('importar_publicacao', { p: x })) n++; else ja++; } } catch (e) { console.warn(x.titulo, e); erros.push(x.titulo); } feitos++; st(`${f.name}: ${feitos} de ${p.l.length}. Não feche o app.`); if (X.V != v) return; } };
          await Promise.all(Array.from({ length: 6 }, leva)); if (X.V != v) return;
        }
        el.disabled = false; el.value = ''; st(`Pronto. ${n} incluídas, ${ja} já estavam no app${erros.length ? `, ${erros.length} com erro: ${erros.slice(0, 5).join('; ')}. Envie os mesmos pacotes de novo para completar.` : '.'}`);
      },
    },
    A: {
      pubpasta(b) { S[b.n] = b.k; R = null; S.ordem = 'recentes'; draw(1); if (lista()) faz(() => busca()); },
      pubtodas() { S.todas = 1; S.ordem = 'recentes'; R = null; draw(1); faz(() => busca()); },
      // Sai da busca, depois do assunto, do tipo e da pasta, um nível por vez.
      pubsobe() { R = null; if (busco()) { S = { ...vazio(), secao: S.secao, tipo: S.tipo, tema: S.tema }; if (lista()) for (const k of ['tema', 'tipo', 'secao']) if (S[k]) { S[k] = ''; break; } } else for (const k of ['tema', 'tipo', 'secao']) if (S[k]) { S[k] = ''; break; } draw(1); if (lista()) faz(() => busca()); },
      pubmais() { S.pag++; return busca(1); },
      async pubpdf(b) { const p = R?.find((x) => x.id == b.id) || DOC, { data } = await B().download(p.arquivo); if (!data) return toast('Arquivo não encontrado.'); const a = document.createElement('a'), u = URL.createObjectURL(data); a.href = u; a.download = p.titulo.replace(/[^\p{L}\p{N} ._-]/gu, '').slice(0, 120) + '.pdf'; a.click(); setTimeout(() => URL.revokeObjectURL(u), 60000); },
      pubex() { ask(`Tirar "${DOC.titulo}" do app? No site do GOSC, nada muda.`, 'Tirar', () => faz(async () => { const f = await rpc('excluir_publicacao', { p_id: DOC.id }); await B().remove([f]); R = null; X.V = { m: X.V.m, s: 'legis' }; await recarrega(1); toast('Publicação retirada.'); })); },
    },
  };
  // As mesmas telas nas visões Irmão e Adm.
  mod.AD = mod.IR; return mod;
}
