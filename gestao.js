// Gestões, assinaturas, presença na sessão, certificados, trabalhos e visitantes.
import { LE, emPDFtr, limpa } from './converte.js';

export function modGestao(X) {
  const { db, $, esc, hoje, D, DL, GR, opt, I, toast, ask, rpc, ok, pe, ev, voltar, recarrega, draw, faz, cargo, saida } = X;
  const CG = ['Venerável Mestre', 'Chanceler', 'Mestre de Banquetes'];
  const mesAno = (d) => new Date(d + 'T12:00').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }), longa = (d) => new Date(d + 'T12:00').toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
  const arq = async (b, n) => { const { data } = await db.storage.from(b).download(n); return data; };
  const gestoes = () => { const g = {}; for (const c of X.T.cargos) (g[c.inicio] ??= { ini: c.inicio, fim: c.fim })[c.cargo] = c.irmao_id; return Object.values(g).sort((a, b) => (a.ini < b.ini ? 1 : -1)); };
  const assino = () => X.T.cargos.some((c) => c.irmao_id == X.eu.id && c.cargo != CG[2] && c.fim >= hoje());

  /* trabalhos */
  const sit = (w) => { const l = X.T.trab.find((t) => t.trabalho_id == w.id), e = l && ev(l.evento_id); if (w.apresentado_em) return ['Apresentado em ' + longa(w.apresentado_em), 'g', 1]; if (e && e.status != 'rascunho' && e.data < hoje()) return ['Apresentado em ' + longa(e.data), 'g', 1]; return e ? ['Na programação de ' + D(e.data), 'y', 0] : ['Aguardando data', '', 0]; };
  const lin = (w, extra = '', dono) => { const [t, c] = sit(w); return `<div class="li" style="flex-wrap:wrap"><div style="flex:1 1 190px">${dono ? `Ir∴ ${esc(pe(w.irmao_id)?.nome)}<br>` : ''}<b>${esc(w.titulo)}</b><br><span class="sm mut">Grau de ${w.grau}</span> <span class="tag ${c}">${t}</span></div><button class="btn s" data-a="lerTrab" data-id="${w.id}">Baixar PDF</button>${extra}</div>`; };
  X.mini.push(() => ({ i: 'livro', t: 'Meus trabalhos', a: 'data-a="ir" data-s="mtrab"' }), () => (assino() ? { i: 'caneta', t: 'Minha assinatura', a: 'data-a="ir" data-s="assin"' } : null));

  const linhaPres = (p, e) => `<div class="li" style="flex-wrap:wrap"><div style="flex:1 1 180px"><b>${p.nome.startsWith('Ir∴') || p.grau == 'Não maçom' ? '' : 'Ir∴ '}${esc(p.nome)}</b><br><span class="sm mut">${esc([p.grau, p.loja].filter(Boolean).join(', '))}${p.enviado_em ? ' · certificado enviado' : ''}</span></div><label class="chk"><input type="checkbox" data-c="pres" data-id="${p.participacao_id}"${p.veio ? ' checked' : ''}>Veio</label>${p.visitante && p.veio && p.grau != 'Não maçom' && e.certificado ? `<button class="btn s" data-a="ir" data-s="cert" data-id="${p.participacao_id}" data-k="${e.id}">Certificado</button>` : ''}</div>`;
  return {
    PAI: { irform: 'acessos', gform: 'gestoes', cert1: 'certs', cert: 'certs' },
    CAR: {
      irform: async () => { X.T.irp = X.V.id ? ok(await db.from('irmaos_privado').select('*').eq('irmao_id', X.V.id).maybeSingle()) || {} : {}; },
      gestoes: async () => { X.T.assin = new Set(ok(await db.storage.from('assinaturas').list('', { limit: 1000 })).map((o) => o.name.replace('.png', ''))); },
      assin: async () => { const b = await arq('assinaturas', X.eu.id + '.png'); X.T.minhaAss = b ? URL.createObjectURL(b) : null; },
      cert1: async () => { X.T.pres = await rpc('presencas_sessao', { p_evento: X.V.id }); },
      cert: async () => { X.T.pres = await rpc('presencas_sessao', { p_evento: X.V.k }); },
      visitantes: async () => { const [v, a] = await Promise.all([db.from('visitantes').select('*').order('nome'), db.from('visitante_anfitrioes').select('*')]); X.T.visit = ok(v); X.T.anf = ok(a); },
      conv: async () => { const a = ok(await db.from('visitante_anfitrioes').select('visitante_id').eq('irmao_id', X.eu.id)).map((x) => x.visitante_id); X.T.meusVis = a.length ? ok(await db.from('visitantes').select('*').in('id', a).order('nome')) : []; },
    },
    ARTES: {
      async cert() {
        const e = ev(X.V.k), p = X.T.pres.find((x) => x.participacao_id == X.V.id); if (!e.certificado) return { falta: 'Este evento não dá certificado. Para mudar, edite o evento.' }; if (!p?.veio) return { falta: 'Marque a presença do visitante antes de emitir.' };
        const ass = []; for (const c of CG.slice(0, 2)) { const i = cargo(c, e.data); if (!i) return { falta: `Não há ${c} cadastrado na data da sessão.` }; const b = await arq('assinaturas', i.id + '.png'); if (!b) return { falta: `Falta a assinatura do ${c}, Ir∴ ${i.nome}. Ele envia pelo próprio app, em Minha assinatura.` }; const u = URL.createObjectURL(b); X.V.url.push(u); ass.push({ nome: i.nome, ass: u }); }
        return { nome: 'Certificado ' + p.nome.replace(/[^\p{L}\p{N} ]/gu, '') + ' ' + e.data, d: { tipo: 'cert', nome: p.nome.replace(/^Ir∴\s*/, ''), grau: p.grau, loja: p.loja, sessao: X.sessao(e), externo: e.sessao_grau ? null : { nome: e.nome, local: e.local || '' }, data: e.data, ass } };
      },
    },
    IR: {
      mtrab: () => `${voltar('home')}<h1>Meus trabalhos</h1><button class="btn p w" data-a="ir" data-s="ntrab">${I('mais')}Enviar trabalho</button>${X.T.trabs.filter((w) => w.irmao_id == X.eu.id).map((w) => lin(w, sit(w)[0] == 'Aguardando data' ? `<button class="btn s d" data-a="exTrab" data-id="${w.id}">Excluir</button>` : '')).join('') || '<p>Você ainda não enviou trabalhos.</p>'}`,
      ntrab: () => `${voltar('mtrab')}<h1>Enviar trabalho</h1><form data-f="trab"><label for="wt">Título</label><input id="wt" required maxlength="160"><label for="wa">Arquivo do trabalho</label><input id="wa" type="file" required><p class="mut">Aceita PDF, Word (DOCX), LibreOffice (ODT), RTF, TXT e foto. Tudo vira PDF: confira o resultado depois de enviar. Grau de ${esc(X.eu.grau || 'Aprendiz')}.</p><button class="btn p w">Enviar</button></form>`,
      assin: () => `${voltar('home')}<h1>Minha assinatura</h1>${X.T.minhaAss ? `<img alt="Sua assinatura" src="${X.T.minhaAss}" style="max-width:100%;max-height:150px;background:#fff;padding:12px;border:1px solid var(--line);border-radius:12px">` : '<p>Nenhuma assinatura enviada.</p>'}<label for="fas">${X.T.minhaAss ? 'Trocar' : 'Enviar'} assinatura</label><input id="fas" type="file" accept="image/*" data-c="assina"><p class="mut">Assine em papel branco, com caneta escura, e tire uma foto. O fundo some sozinho. Só você pode trocar a sua assinatura.</p>`,
    },
    AD: {
      irform() {
        const i = X.V.id ? pe(X.V.id) : { nome: '', grau: 'Aprendiz', ativo: true }, p = X.T.irp, cv = X.T.part.filter((x) => x.anfitriao_id && x.convidado_grau != 'Não maçom' && ev(x.evento_id)?.status != 'encerrado'), f = (id, l, v, x = '') => `<div><label for="${id}">${l}</label><input id="${id}" value="${esc(v)}" ${x}></div>`;
        return `${voltar('acessos')}<h1>${X.V.id ? 'Editar irmão' : 'Novo irmão'}</h1><form data-f="irmao"><label for="ino">Nome completo</label><input id="ino" value="${esc(i.nome)}" required maxlength="120"><div class="g2">${f('icim', 'CIM', p.cim, 'inputmode="numeric" maxlength="8"')}<div><label for="igr">Grau</label><select id="igr">${opt(GR.slice(0, 4).map((g) => [g, g]), i.grau)}</select></div>${f('ide', 'Neste grau desde', p.grau_desde, `type="date" max="${hoje()}"`)}${f('ian', 'Aniversário (dia e mês)', i.aniv_dia ? `${String(i.aniv_dia).padStart(2, '0')}/${String(i.aniv_mes).padStart(2, '0')}` : '', 'inputmode="numeric" placeholder="25/12" maxlength="5"')}${f('ite', 'Celular com DDD', p.telefone, 'type="tel"')}</div>
        <p class="sm mut">Sem o CIM, o irmão não consegue entrar no app. O CIM fica visível só para ele e os administradores. O celular aparece em Contatos, se ele permitir.</p><label class="chk"><input type="checkbox" id="ifi"${i.filiado ? ' checked' : ''}>Irmão filiado</label><label class="chk"><input type="checkbox" id="iat"${i.ativo ? ' checked' : ''}>Ativo no quadro</label>
        ${cv.length ? `<label>Já está em alguma lista como convidado?</label><p class="sm mut">Marque para ele passar de convidado a irmão do quadro, sem duplicar.</p>${cv.map((x) => `<label class="chk"><input type="checkbox" class="cvk" value="${x.id}">${esc(x.convidado_nome)}, em ${esc(ev(x.evento_id).nome)} (${D(ev(x.evento_id).data)})</label>`).join('')}` : ''}<button class="btn p w">Salvar irmão</button></form>${X.V.id ? `<button class="btn w" data-a="ir" data-s="fam" data-id="${X.V.id}">Família, casamento e graus</button>` : ''}`;
      },
      gestoes: () => `<h1>Gestões</h1><p class="mut">Convites e certificados saem em nome do Venerável da data da sessão. Venerável e Mestre de Banquetes têm acesso de adm só durante a gestão.</p>${X.pode('gestoes') ? `<div class="rowb"><button class="btn p" data-a="ir" data-s="gform">${I('mais')}Nova gestão</button></div>` : ''}${gestoes().map((g) => `<h2>${mesAno(g.ini)} a ${mesAno(g.fim)}</h2><p>${g.ini > hoje() ? '<span class="tag y">Próxima</span>' : g.fim < hoje() ? '<span class="tag">Encerrada</span>' : '<span class="tag g">Atual</span>'}</p>${CG.map((c, i) => `<div class="li"><div><b>${c}</b><br>Ir∴ ${esc(pe(g[c])?.nome)}</div>${i < 2 && (X.eu.chanceler || X.pode('presenca', 'eventos')) ? (X.T.assin.has(g[c]) ? '<span class="tag g">Assinatura ok</span>' : '<span class="tag r">Sem assinatura</span>') : ''}</div>`).join('')}${X.pode('gestoes') ? `<div class="rowb"><button class="btn s" data-a="ir" data-s="gform" data-id="${g.ini}">Editar</button></div>` : ''}`).join('')}`,
      gform() {
        const l = gestoes(), g = l.find((x) => x.ini == X.V.id) || {}; let { ini, fim } = g;
        if (!ini) { const d = new Date((l[0]?.fim || hoje()) + 'T12:00'); d.setDate(d.getDate() + 1); ini = d.toLocaleDateString('sv-SE'); d.setFullYear(d.getFullYear() + 1); d.setDate(d.getDate() - 1); fim = d.toLocaleDateString('sv-SE'); }
        return `${voltar('gestoes')}<h1>${X.V.id ? 'Editar' : 'Nova'} gestão</h1><form data-f="gestao"><div class="g2"><div><label for="gi">Início</label><input id="gi" type="date" value="${ini}" required></div><div><label for="gf">Fim</label><input id="gf" type="date" value="${fim}" required></div>${CG.map((c, i) => `<div><label for="gc${i}">${c}</label><select id="gc${i}">${opt(X.T.irmaos.filter((p) => p.ativo).map((p) => [p.id, 'Ir∴ ' + p.nome]), g[c])}</select></div>`).join('')}</div><button class="btn p w">Salvar gestão</button></form>`;
      },
      certs() { const l = X.T.eventos.filter((e) => (e.sessao_grau || e.conta_presenca || e.certificado) && e.status != 'rascunho' && e.data <= hoje()).reverse(); return `<h1>Presenças e certificados</h1><p class="mut">Marque quem veio. Se o evento dá certificado, o do visitante fica liberado em seguida.</p>${l.map((e) => `<div class="li"><div><b>${esc(e.nome)}</b><br><span class="mut">${DL(e.data)}, ${esc(X.sessao(e) || 'evento externo')}</span></div><button class="btn s" data-a="ir" data-s="cham" data-id="${e.id}">Abrir</button></div>`).join('') || '<p>As sessões aparecem aqui no dia em que acontecem.</p>'}`; },
      cert1() { const e = ev(X.V.id), v = X.T.pres.filter((p) => p.visitante), q = X.T.pres.filter((p) => !p.visitante); return `${voltar('certs')}<h1>${esc(e.nome)}</h1><p>${DL(e.data)}${e.certificado ? '' : '<br><span class="mut">Este evento não dá certificado. Para mudar, edite o evento.</span>'}</p><h2>Visitantes (${v.length})</h2>${v.map((p) => linhaPres(p, e)).join('') || '<p>Nenhum visitante na sessão.</p>'}<h2>Irmãos do quadro (${q.length})</h2>${q.map((p) => linhaPres(p, e)).join('')}`; },
      cert() { const p = X.T.pres.find((x) => x.participacao_id == X.V.id); return `${voltar('cham', X.V.k)}<h1>Certificado de presença</h1><p>Ir∴ ${esc(p.nome)}${p.loja ? ', ' + esc(p.loja) : ''}</p>${saida('Certificado de presença de ' + p.nome)}<p>${p.enviado_em ? '<span class="tag g">Enviado</span>' : '<button class="btn" data-a="certEnv">Marcar como enviado</button>'}</p>`; },
      trabalhos() {
        const T = X.T, f = T.trabs.filter((w) => sit(w)[0] == 'Aguardando data'), g = T.irmaos.filter((i) => i.ativo && /Aprendiz|Companheiro/.test(i.grau)), bt = (w) => (sit(w)[2] ? '' : `<button class="btn s" data-a="aprTrab" data-id="${w.id}">Marcar apresentado</button>`);
        return `<h1>Trabalhos</h1><p class="mut">Para programar, edite a sessão e marque o trabalho.</p><h2>Aguardando data (${f.length})</h2>${f.map((w) => lin(w, bt(w), 1)).join('') || '<p>Nenhum trabalho na fila.</p>'}<h2>Aprendizes e Companheiros</h2>${g.map((i) => { const m = T.trabs.filter((w) => w.irmao_id == i.id), n = m.filter((w) => sit(w)[2] && w.grau == i.grau).length; return `<details><summary style="cursor:pointer;min-height:48px;padding:10px 0;border-bottom:1px solid var(--line)"><b>Ir∴ ${esc(i.nome)}</b>, ${i.grau} <span class="tag ${n ? 'g' : 'r'}">${n} no grau</span></summary>${m.map((w) => lin(w, bt(w))).join('') || '<p>Nenhum trabalho enviado.</p>'}</details>`; }).join('')}`;
      },
      visitantes: () => `<h1>Visitantes</h1><p class="mut">Entra aqui quem autorizou guardar os dados.</p>${X.T.visit.map((v) => { const n = X.T.part.filter((p) => p.visitante_id == v.id).length; return `<div class="li"><div><b>${esc(v.nome)}</b><br><span class="sm mut">${esc([v.grau, v.loja].filter(Boolean).join(', '))} · ${n} confirmação${n == 1 ? '' : 'ões'} · convidado por ${X.T.anf.filter((a) => a.visitante_id == v.id).map((a) => esc(pe(a.irmao_id)?.nome)).join(', ')}</span></div><button class="btn s d" data-a="exVis" data-id="${v.id}">Excluir</button></div>`; }).join('') || '<p>Nenhum visitante cadastrado.</p>'}`,
    },
    A: {
      async lerTrab(b) { const w = X.T.trabs.find((x) => x.id == b.id), f = await arq('trabalhos', w.arquivo); if (!f) return toast('Arquivo não encontrado.'); const a = document.createElement('a'), u = URL.createObjectURL(f); a.href = u; a.download = w.titulo.replace(/[^\p{L}\p{N} ._-]/gu, '') + '.pdf'; a.click(); setTimeout(() => URL.revokeObjectURL(u), 60000); },
      exTrab(b) { const w = X.T.trabs.find((x) => x.id == b.id); ask(`Excluir "${w.titulo}"?`, 'Excluir', () => faz(async () => { ok(await db.from('trabalhos').delete().eq('id', w.id)); await db.storage.from('trabalhos').remove([w.arquivo]); await recarrega(); })); },
      aprTrab(b) { ask('Em que data foi apresentado?', 'Salvar', (d) => faz(async () => { if (!d || d > hoje()) return toast('Informe uma data até hoje.'); ok(await db.from('trabalhos').update({ apresentado_em: d }).eq('id', b.id)); await recarrega(); }), [{ l: 'Data', t: 'date', v: hoje() }]); },
      exVis(b) { ask('Excluir o cadastro deste visitante? As listas antigas continuam.', 'Excluir', () => faz(async () => { ok(await db.from('visitantes').delete().eq('id', b.id)); await recarrega(); })); },
      async certEnv() { await rpc('registrar_envio_certificado', { p_participacao: X.V.id }); X.T.pres.find((p) => p.participacao_id == X.V.id).enviado_em = 1; draw(); },
    },
    F: {
      async irmao() {
        const v = (i) => $('#' + i).value.trim(), an = v('ian').replace(/\D/g, ''), at = $('#iat').checked, id = X.V.id; if (v('ian') && an.length != 4) return toast('Escreva o aniversário com dia e mês, como 25/12.');
        const gravar = async () => { await rpc('salvar_irmao', { p_id: id, p_nome: v('ino'), p_grau: v('igr'), p_grau_desde: v('ide') || null, p_dia: an ? +an.slice(0, 2) : null, p_mes: an ? +an.slice(2) : null, p_filiado: $('#ifi').checked, p_ativo: at, p_cim: v('icim'), p_telefone: v('ite'), p_convidados: [...document.querySelectorAll('.cvk:checked')].map((c) => c.value) }); X.V = { m: 'adm', s: 'acessos' }; await recarrega(1); toast('Irmão salvo.'); };
        if (id && pe(id).ativo && !at) return ask('Inativar este irmão? Ele perde o acesso ao app. O histórico continua.', 'Inativar', () => faz(gravar)); await gravar();
      },
      async gestao() { await rpc('gravar_gestao', { p_antigo: X.V.id, p_inicio: $('#gi').value, p_fim: $('#gf').value, p_vm: $('#gc0').value, p_chanceler: $('#gc1').value, p_banquetes: $('#gc2').value }); X.V = { m: 'adm', s: 'gestoes' }; await recarrega(1); toast('Gestão salva.'); },
      async trab() {
        const t = $('#wt').value.trim(), f = $('#wa').files[0], x = (/\.(\w+)$/.exec(f?.name || '') || [])[1]?.toLowerCase(), b = $('form .btn'); if (!t || !f) return;
        if (!LE[x] && x != 'pdf') return toast(/^(doc|pages|wps)$/.test(x) ? `No arquivo ${x.toUpperCase()}, use "Salvar como" ou "Exportar" e escolha PDF.` : 'Este formato não é de texto. Envie em PDF.'); if (f.size > 15e6) return toast('O arquivo passa de 15 MB.');
        b.textContent = LE[x] ? 'Convertendo para PDF...' : 'Enviando...'; let p;
        try { if (LE[x]) p = await emPDFtr(f, x, t, X.eu.nome); else { if (!(await f.slice(0, 1024).text()).includes('%PDF')) throw 0; p = new Blob([f], { type: 'application/pdf' }); } } catch (e) { console.error(e); b.textContent = 'Enviar'; return toast(LE[x] ? 'Não foi possível converter este arquivo. Tente em PDF.' : 'Este arquivo não parece ser um PDF.'); }
        try { const id = crypto.randomUUID(), n = `${X.eu.id}/${id}.pdf`; ok(await db.storage.from('trabalhos').upload(n, p, { contentType: 'application/pdf' })); ok(await db.from('trabalhos').insert({ id, titulo: t, arquivo: n })); } finally { b.textContent = 'Enviar'; }
        X.V = { m: 'irmao', s: 'mtrab' }; await recarrega(1); toast(LE[x] ? 'Trabalho convertido e enviado em PDF.' : 'Trabalho enviado.');
      },
    },
    C: {
      async assina(el) { let u; try { u = await limpa(el.files[0]); } catch { return toast('Não consegui ler a assinatura. Tente uma foto mais clara.'); } const bin = atob(u.split(',')[1]), b = new Blob([Uint8Array.from(bin, (c) => c.charCodeAt(0))], { type: 'image/png' }); ok(await db.storage.from('assinaturas').upload(X.eu.id + '.png', b, { upsert: true, contentType: 'image/png' })); X.T.minhaAss = URL.createObjectURL(b); draw(); toast('Assinatura salva.'); },
      async pres(el) { try { await rpc('marcar_presenca_sessao', { p_participacao: el.dataset.id, p_veio: el.checked }); } catch (e) { el.checked = !el.checked; throw e; } const p = X.T.pres?.find((x) => x.participacao_id == el.dataset.id); if (p) p.veio = el.checked; if (X.T.priv[el.dataset.id]) X.T.priv[el.dataset.id].veio_sessao = el.checked; draw(); },
      gvis(el) { const v = X.T.meusVis.find((x) => x.id == el.value); $('#cn').value = v?.nome || ''; $('#cl').value = v?.loja || ''; if (v) $('#cg').value = v.grau; $('#cn').readOnly = !!v; },
    },
  };
}
