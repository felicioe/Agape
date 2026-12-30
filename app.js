import { URL_BANCO, CHAVE, SITE } from './config.js';
import { arte, blob, emPDF } from './arte.js';
import { modGestao } from './gestao.js';
import { modFinancas } from './financas.js';
import { modVida } from './vida.js';
import { modChamada } from './chamada.js';
import { modTablet } from './tablet.js';
import { modContas } from './contas.js';
import { modMensagens } from './mensagens.js';
import { modLegislacao } from './legislacao.js';
import { modTrabalhos } from './trabalhos.js';
import { modPermissoes } from './permissoes.js';
import { modCaixa } from './caixa.js';
import { modContatos } from './contatos.js';
import { modIntersticio } from './intersticio.js';
import { modEnquete } from './enquete.js';
import { modAgenda } from './agenda.js';
import { modLoja } from './loja.js';
import { modAniver } from './aniver.js';
import { modAlertas } from './alertas.js';
import { modAcesso } from './acesso.js';
import { instalado, convidaInstalar } from './instalar.js';

// Na simulação, cada consulta leva o irmão escolhido em x-ver-como: o banco responde como ele e recusa gravações.
let simula = null, dono = null;
const SO_LER = () => Promise.resolve(new Response(JSON.stringify({ code: 'P0001', message: 'Você está simulando um irmão. Saia da simulação para alterar algo.' }), { status: 400, headers: { 'Content-Type': 'application/json' } }));
const db = window.supabase.createClient(URL_BANCO, CHAVE, { global: { fetch: (u, o = {}) => {
  const p = String(u).slice(URL_BANCO.length), m = o.method || 'GET', le = /^(GET|HEAD)$/.test(m); if (!simula || p.startsWith('/auth/')) return fetch(u, o);
  if (!le && !/^\/rest\/v1\/rpc\/|^\/storage\/v1\/object\/(list|sign)\//.test(p)) return SO_LER(); if (!p.startsWith('/rest/')) return fetch(u, o);
  const h = new Headers(o.headers); h.set('x-ver-como', simula); return fetch(u, { ...o, headers: h }); } } });
const $ = (s) => document.querySelector(s), app = $('#app');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const R = (v) => (+v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const num = (s) => { s = String(s).trim(); return +(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s) || 0; };
const hoje = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
const mais = (n) => { const d = new Date(hoje() + 'T12:00'); d.setDate(d.getDate() + n); return d.toLocaleDateString('sv-SE'); };
const dt = (s) => new Date(s + 'T12:00');
const D = (s) => dt(s).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
const DL = (s) => dt(s).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
const H = (h) => String(h || '').slice(0, 5), n2 = (i) => String(i + 1).padStart(2, '0');
const GR = ['Aprendiz', 'Companheiro', 'Mestre', 'Mestre Instalado', 'Não maçom'], BG = { SA: 'S + A', S: 'S', A: 'A' };
const nivel = (g) => Math.min(GR.indexOf(g), 2);
const linhas = (s) => s.split('\n').map((x) => x.trim()).filter(Boolean);
const opt = (o, v) => o.map(([k, t]) => `<option value="${esc(k)}"${k == v ? ' selected' : ''}>${esc(t)}</option>`).join('');
const P = { mundo: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 4 6 4 9s-1 6-4 9c-3-3-4-6-4-9s1-6 4-9z', menos: 'M5 12h14', zap: 'M21 11.5a8.5 8.5 0 0 1-12.6 7.4L3 20.5l1.7-5.2A8.5 8.5 0 1 1 21 11.5zM8.5 11.5h.01M12 11.5h.01M15.5 11.5h.01', carta: 'M3 5h18v14H3zM3 6l9 7 9-7', olho: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', menu: 'M4 6h16M4 12h16M4 18h16', volta: 'M15 4l-8 8 8 8', mais: 'M12 5v14M5 12h14', cal: 'M4 5h16v16H4zM4 10h16M8 2v5M16 2v5', gente: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21c0-5 3-7 7-7s7 2 7 7M16 4a4 4 0 0 1 0 7M18 14c3 1 4 3 4 7', cfg: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 5v4M8 15v4', cel: 'M7 2h10v20H7zM11 18h2', copo: 'M6 3h12l-1.5 18h-9zM6.7 10h10.6M14 3l1-2', pix: 'M3 6h18v12H3zM3 10h18M7 15h4', conta: 'M6 2h9l4 4v16H6zM15 2v4h4M9 11h7M9 15h7', cx: 'M3 7h18v13H3zM3 7l3-4h12l3 4M12 11v5M9.5 13.5h5', graf: 'M4 20V10M10 20V4M16 20v-7M21 20H3', voto: 'M4 11h16v10H4zM8 11V3h8v8M10 6l1.5 1.5L14 5M9 14h6', estr: 'M12 3l2.7 5.8 6.3.7-4.7 4.3 1.3 6.2-5.6-3.2L6.4 20l1.3-6.2L3 9.5l6.3-.7z', selo: 'M12 14a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM9 13l-2 8 5-3 5 3-2-8', lista: 'M5 4h14v17H5zM9 2h6v4H9zM8 11l1.200 1.200L11.500 10M8 16l1.200 1.200L11.500 15M14 11.500h2.500M14 16.500h2.500', templo: 'M3 9l9-6 9 6zM5 9v9M10 9v9M14 9v9M19 9v9M3 21h18M4 18h16', letra: 'M2 19L8 5l6 14M4.300 14h7.400M15 19l3.500-9L22 19M16.200 16h4.600', casa: 'M3 11l9-8 9 8M5 9.500V21h5v-6h4v6h5V9.500', sino: 'M6 17v-6a6 6 0 0 1 12 0v6l2 2H4zM10 22h4M12 2v3', rosto: 'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M9 9v2M15 9v2M12 9v4h-1M9 15.5c2 1.500 4 1.500 6 0', pasta: 'M3 6h7l2 3h9v11H3z', escudo: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM8.500 12l2.500 2.500 4.500-5', ensino: 'M2 9l10-5 10 5-10 5zM6 11v6c3 3 9 3 12 0v-6M22 9v6', compasso: 'M12 3v3M12 6L5 20M12 6l7 14M4 11l8 8 8-8', malhete: 'M5 4h9v6H5zM9.500 10v11M17 21H4', relogio: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l4 2', vela: 'M8 11h8v10H8zM12 11V9M12 9c-2-2-1-4 0-6 1 2 2 4 0 6z', baixar: 'M12 3v12M7 10l5 5 5-5M4 20h16', lua: 'M20 14.500A8.500 8.500 0 1 1 9.500 4a7 7 0 0 0 10.500 10.500z', sol: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M4 12H2M22 12h-2M5 5l1.500 1.500M17.500 17.500L19 19M19 5l-1.500 1.500M6.500 17.500L5 19', lei: 'M12 3v18M7 21h10M5 7h14M5 7l-3 7a3 3 0 0 0 6 0zM19 7l-3 7a3 3 0 0 0 6 0z', livro: 'M12 6C10 4 7 4 3 4v14c4 0 7 0 9 2 2-2 5-2 9-2V4c-4 0-7 0-9 2zM12 6v14', caneta: 'M4 18l1-5L15 3l4 4L9 17zM12 6l4 4M4 22h16', bolo: 'M4 21v-8h16v8M2 21h20M4 16.500c2 2 4 2 5.300 0 1.400 2 4 2 5.400 0 1.300 2 3.300 2 5.300 0M8 13V9M12 13V9M16 13V9M8 6V4M12 6V4M16 6V4', prato: 'M7 3v7M4 3v5a3 3 0 0 0 6 0V3M7 11v10M17 3c-3 1-3 9 0 10v8M17 3v10', sair: 'M10 4H4v16h6M15 8l5 4-5 4M20 12H9' };
const I = (n) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[n]}"/></svg>`;

let eu = null, T = {}, V = { m: 'irmao', s: 'home' }, vez = 0, tm;
const toast = (t) => { const e = $('#toast'); e.textContent = t; e.hidden = false; clearTimeout(tm); tm = setTimeout(() => (e.hidden = true), 5000); };
const ask = (t, b, fn, campos = []) => { const d = $('#dlg'); d.innerHTML = `<form method="dialog"><p style="white-space:pre-wrap"><b>${esc(t)}</b></p>${campos.map((c, i) => `<label for="q${i}">${esc(c.l)}</label><input id="q${i}" type="${c.t || 'text'}" value="${esc(c.v ?? '')}" ${c.m ? `inputmode="${c.m}"` : ''}>`).join('')}<div class="rowb"><button class="btn p" value="ok">${esc(b)}</button><button class="btn" value="no" formnovalidate>Cancelar</button></div></form>`; d.returnValue = ''; d.onclose = () => { if (d.returnValue == 'ok') fn(...campos.map((c, i) => d.querySelector('#q' + i).value.trim())); }; d.showModal(); };
const erro = (e) => { console.error(e); return e?.code == 'P0001' || e?.code == '42501' ? e.message : navigator.onLine === false || /Failed to fetch|Load failed|NetworkError|network/i.test(e?.message || '') ? 'Sem conexão com o servidor. Confira a internet e tente de novo.' : 'Não foi possível concluir. Tente de novo.'; };
const ok = ({ data, error }) => { if (error) throw error; return data; };
const rpc = async (n, a) => ok(await db.rpc(n, a));
const pe = (id) => T.irmaos.find((i) => i.id == id), ev = (id) => T.eventos.find((e) => e.id == id);
const nm = (x) => (x.irmao_id ? 'Ir∴ ' + pe(x.irmao_id)?.nome : (x.convidado_grau == 'Não maçom' ? '' : 'Ir∴ ') + x.convidado_nome);
const parts = (id) => T.part.filter((p) => p.evento_id == id).sort((a, b) => (a.criado_em < b.criado_em ? -1 : 1));
const minha = (id) => T.part.find((p) => p.evento_id == id && p.irmao_id == eu.id);
const cargo = (c, d) => pe(T.cargos.find((g) => g.cargo == c && g.inicio <= d && g.fim >= d)?.irmao_id), vm = (d) => cargo('Venerável Mestre', d)?.nome || '';
const ehAdm = (i) => i.adm || T.cargos.some((g) => g.irmao_id == i.id && g.cargo != 'Chanceler' && g.inicio <= hoje() && g.fim >= hoje());
const TIPOS_SESSAO = ['Econômica', 'Magna', 'Administrativa', 'Branca'];
const sessao = (e) => (!e.sessao_grau ? '' : e.sessao_tipo == 'Branca' ? 'Sessão branca' : `${e.sessao_tipo == 'Câmara de estudos' ? e.sessao_tipo : 'Sessão ' + (e.sessao_tipo == 'Ordinária' ? 'econômica' : e.sessao_tipo.toLowerCase())}${e.sessao_publica ? ' pública' : ' de ' + e.sessao_grau}`);
const quem = (t) => [...(t == 'Magna' ? [['publica', 'Pública: irmãos, família e convidados']] : []), ...['Aprendiz', 'Companheiro', 'Mestre'].map((x) => [x, x])];
// graus que não entram na sessão e podem ficar em câmara de estudos
const abaixo = (g) => ({ Companheiro: 'Aprendizes', Mestre: 'Aprendizes e Companheiros' }[g] || '');
const naCamara = (e, g) => !!e.camara && !!g && g != 'Não maçom' && nivel(g) < nivel(e.sessao_grau);
const CAMARA = [['', 'A definir'], ['1', 'Sim, em câmara de estudos'], ['0', 'Não haverá câmara de estudos']];
// sem ágape, o evento é só lista de confirmação; as letras S e A só fazem sentido quando há os dois
const duplo = (e) => !!e.sessao_grau && e.tem_agape;
const cota = (e) => (e.cobranca == 'gratuito' ? 0 : +(e.cota ?? e.valor));
const preco = (e) => (e.cobranca == 'gratuito' ? 'Gratuito' : e.cobranca == 'fixo' || e.cota != null ? R(cota(e)) + ' por pessoa' : 'Cerca de ' + R(e.valor) + ' por pessoa (rateio)');
const TAG = { rascunho: '<span class="tag">Rascunho</span>', aberto: '<span class="tag g">Lista aberta</span>', fechado: '<span class="tag y">Lista fechada</span>', encerrado: '<span class="tag">Encerrado</span>' };

async function dados() {
  const q = [db.from('irmaos').select('id,nome,grau,filiado,adm,super_adm,ativo,user_id,aniv_dia,aniv_mes').order('nome'), db.from('eventos').select('*').order('data'), db.from('participacoes').select('*').order('criado_em', { ascending: false }).limit(1000), db.from('evento_trabalhos').select('*').order('ordem'), db.from('gestoes').select('*').order('inicio'), db.from('participacoes_privado').select('*').limit(1000), db.from('trabalhos').select('*').order('criado_em', { ascending: false })];
  if (pode('eventos')) q.push(db.from('visualizacoes').select('evento_id,irmao_id').limit(1000), db.from('evento_compras').select('*'));
  const [a, b, c, d, e, f, w, g, h] = (await Promise.all(q)).map(ok);
  T = { ...T, trabs: w, irmaos: a, eventos: b, part: c, trab: d, cargos: e, priv: Object.fromEntries(f.map((x) => [x.participacao_id, x])), vis: g || [], comp: h || [] };
}

/* ---------- telas ---------- */
const voltar = (s, id = '') => `<button class="back" data-a="ir" data-s="${s}" data-id="${id}">${I('volta')}Voltar</button>`;
const contagem = (e) => { const p = parts(e.id), c = (f) => p.filter(f).length; return `<div class="cts">${e.sessao_grau ? `<div><b>${c((x) => /S/.test(x.resposta))}</b>na sessão</div>` : ''}${e.sessao_grau && !e.tem_agape ? '' : `<div><b>${c((x) => /A/.test(x.resposta))}</b>${e.sessao_grau ? 'no ágape' : 'confirmados'}</div>`}<div><b>${c((x) => x.resposta == 'N')}</b>não vão</div></div>`; };
// convite recebido de outra Loja ou Potência: imagem ou PDF guardado no banco
const CONV = {};
async function pegaConvite(e) { const n = e.convite_arquivo; if (!n || CONV[n]) return; const { data } = await db.storage.from('convites').download(n); if (data) CONV[n] = { blob: data, url: URL.createObjectURL(data), t: n.split('.').pop() }; }
const recebido = (e) => { const c = CONV[e.convite_arquivo]; return !c ? '<p>Carregando o convite...</p>' : `<img alt="Convite: ${esc(e.nome)}" src="${c.url}" style="width:100%;border-radius:12px;margin-top:12px">`; };
function lista(e, adm) {
  const p = parts(e.id), sim = p.filter((x) => x.resposta != 'N'), ids = new Set(p.map((x) => x.irmao_id)), falta = T.irmaos.filter((i) => i.ativo && !ids.has(i.id)), viu = new Set(T.vis.filter((v) => v.evento_id == e.id).map((v) => v.irmao_id));
  const g = (h, l) => (l.length ? `<h2>${h} (${l.length})</h2>${l.map((t, i) => `<div class="pn"><b>${n2(i)}</b><div>${esc(t)}</div></div>`).join('')}` : ''), ni = (i) => 'Ir∴ ' + i.nome;
  return `<h2>Confirmados (${sim.length})</h2>${duplo(e) ? '<p class="sm mut">S = sessão. A = ágape. S + A = os dois.</p>' : ''}${sim.map((x, i) => `<div class="pn"><b>${n2(i)}</b><div>${x.irmao_id == eu.id ? `<b>${esc(nm(x))} (você)</b>` : esc(nm(x))}${x.anfitriao_id ? `<br><span class="sm mut">${[x.convidado_grau, x.convidado_loja].filter(Boolean).map(esc).join(', ')} · convidado de ${esc(pe(x.anfitriao_id)?.nome)}</span>` : ''}${/S/.test(x.resposta) && naCamara(e, x.convidado_grau || pe(x.irmao_id)?.grau) ? '<br><span class="sm mut">Câmara de estudos</span>' : ''}${adm && T.priv[x.id]?.restricao ? `<br><span class="sm bad">${esc(T.priv[x.id].restricao)}</span>` : ''}</div>${e.status == 'aberto' && x.anfitriao_id && (x.anfitriao_id == eu.id || adm) ? `<button class="btn s d" data-a="retirar" data-id="${x.id}">Retirar</button>` : ''}${duplo(e) ? `<span class="tag ${x.resposta == 'S' ? '' : 'g'}">${BG[x.resposta]}</span>` : ''}</div>`).join('') || '<p>Ninguém confirmou ainda.</p>'}${e.status == 'aberto' ? (adm ? g('Viram e não decidiram', falta.filter((i) => viu.has(i.id)).map(ni)) + g('Ainda não visualizaram', falta.filter((i) => !viu.has(i.id)).map(ni)) : g('Sem resposta', falta.map(ni))) : ''}${g('Não vão', p.filter((x) => x.resposta == 'N').map(nm))}`;
}
// listas em que ainda dá para responder; com uma só, o botão abre direto
const abertas = () => T.eventos.filter((e) => e.status == 'aberto' && hoje() <= e.prazo).sort((a, b) => a.data.localeCompare(b.data));
const icLista = () => { const l = abertas(), n = l.filter((e) => !minha(e.id)).length; return { i: 'lista', t: 'Listas abertas', b: n ? 'Responda' : l.length || '', a: l.length == 1 ? `data-a="ir" data-s="ev" data-id="${l[0].id}"` : 'data-a="ir" data-s="listas"' }; };
const IR = {
  listas: () => `${voltar('home')}<h1>Listas abertas</h1>${abertas().map((e) => { const r = minha(e.id)?.resposta, n = parts(e.id).filter((p) => p.resposta != 'N').length; return `<button class="ag" data-a="ir" data-s="ev" data-id="${e.id}"><span class="dia"><b>${e.data.slice(8)}</b>${new Date(e.data + 'T12:00').toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')}</span><span class="agt"><b>${esc(e.nome)}</b><span class="mut">${n} ${n == 1 ? 'confirmado' : 'confirmados'}, responda até ${D(e.prazo)}</span><span class="tag ${!r ? 'y' : r == 'N' ? '' : 'g'}">${!r ? 'Responda' : r == 'N' ? 'Você não vai' : 'Você confirmou'}</span></span></button>`; }).join('') || '<p>Nenhuma lista aberta agora.</p>'}`,
  tam: () => `${voltar('home')}<h1>Letras e cores</h1><p>Escolha o que fica melhor para você. Vale só neste celular.</p><h2>Cores</h2>${Object.entries(TEMA).map(([k, [t, d, i]]) => `<button class="tamo" data-a="tema" data-k="${k}" aria-pressed="${k == tema()}"><span aria-hidden="true">${I(i)}</span><span><b>${t}</b><br><span class="mut">${d}</span></span></button>`).join('')}<h2>Tamanho</h2>${Object.entries(TAM).map(([k, [t, d]], i) => `<button class="tamo" data-a="tam" data-k="${k}" aria-pressed="${k == tamanho()}"><span style="font-size:${[22, 32, 44][i]}px" aria-hidden="true">Aa</span><span><b>${t}</b><br><span class="mut">${d}</span></span></button>`).join('')}`,
  home() {
    const l = T.eventos.filter((e) => e.status != 'rascunho' && e.data >= hoje()), e = l[0], r = e && minha(e.id)?.resposta;
    return `<div class="ola"><span>Bem-vindo</span><h1>Ir∴ ${esc(eu.nome)}</h1><span>Cavaleiros de Adonhiram nº 204</span></div>${e ? `<button class="hero" data-a="ir" data-s="ev" data-id="${e.id}"><strong style="max-width:100%">${esc(e.nome)}</strong><span style="max-width:100%">${DL(e.data)}, ${H(e.sessao_hora || e.hora)}</span><em>${r ? (r == 'N' ? 'Você não vai' : duplo(e) ? 'Você confirmou: ' + BG[r] : 'Você confirmou presença') : 'Toque para ver quem vai'}</em></button>` : '<p class="hero" style="margin:0">Nenhum encontro marcado.</p>'}
    ${l.slice(1).map((e) => `<div class="li"><div><b>${esc(e.nome)}</b><br><span class="mut">${DL(e.data)}</span></div><button class="btn s" data-a="ir" data-s="ev" data-id="${e.id}">Ver</button></div>`).join('')}
    <div class="tiles">${[icLista(), ...X.mini.map((f) => f()), { i: 'mundo', t: 'Site da Loja', a: 'data-a="site"' }, { i: 'sair', t: 'Sair', a: 'data-a="sair"' }].filter(Boolean).map((x) => `<button class="tile" ${x.a}>${I(x.i)}<span>${x.t}</span>${x.s ? `<small>${x.s}</small>` : ''}${x.b ? `<i>${x.b}</i>` : ''}</button>`).join('')}</div>`;
  },
  ev() {
    const e = ev(V.id); if (!e) return voltar('home') + '<p>Evento não encontrado.</p>';
    const me = minha(e.id), ab = e.status == 'aberto' && hoje() <= e.prazo, tr = T.trab.filter((t) => t.evento_id == e.id), pode = !e.sessao_grau || !eu.grau || nivel(eu.grau) >= nivel(e.sessao_grau) || !!e.camara, cam = naCamara(e, eu.grau);
    const b = (r, t, l, c = '') => `<button class="btn ${c}" data-a="responder" data-r="${r}">${t ? `<b>${t}</b>` : ''}${l}</button>`, aba = (k, t) => `<button data-a="aba" data-k="${k}" aria-pressed="${(V.aba || '') == k}">${t}</button>`;
    return `${voltar('home')}<h1>${esc(e.nome)}</h1><p>${DL(e.data)}<br>${e.sessao_grau ? `${sessao(e)} às ${H(e.sessao_hora)}${e.tem_agape ? `. Ágape às ${H(e.hora)}` : ''}` : H(e.hora)}${e.camara ? `<br>${abaixo(e.sessao_grau)} ficam em câmara de estudos.` : ''}</p>${contagem(e)}
    ${me ? `<p class="${me.resposta == 'N' ? '' : 'ok'}"><b>${{ SA: 'Você confirmou: sessão e ágape.', S: e.tem_agape ? 'Você confirmou: só a sessão.' : 'Você confirmou presença na sessão.', A: e.sessao_grau ? 'Você confirmou: ágape.' : 'Você confirmou presença.', N: 'Você avisou que não vai.' }[me.resposta]}</b></p>` : ''}
    ${me && me.resposta != 'N' && ab ? `<button class="btn w" data-a="ir" data-s="conv" data-id="${e.id}">${I('mais')}Levar convidado</button>` : ''}
    <div class="seg tabs">${aba('', 'Quem vai')}${aba('c', e.tem_agape && (e.cardapio.length || e.sessao_grau) ? 'Cardápio' : 'Detalhes')}${e.sessao_grau && (e.ordem_do_dia.length || tr.length) ? aba('o', 'Sessão') : ''}${e.convite_arquivo ? aba('v', 'Convite') : ''}</div>
    ${V.aba == 'v' ? recebido(e) : V.aba == 'c' ? `${e.certificado ? '<p><b>Com certificado de presença para visitantes.</b></p>' : ''}${e.descricao ? `<p style="white-space:pre-line">${esc(e.descricao)}</p>` : ''}${!e.tem_agape ? `<p>${esc(e.local) || (e.descricao ? '' : 'Sem outras informações.')}</p>` : `<ul class="menu">${e.cardapio.map((m) => `<li>${esc(m)}</li>`).join('') || (e.sessao_grau ? '<li>Cardápio a definir</li>' : '')}</ul><p><b>${preco(e)}</b><br><span class="mut">${e.sessao_grau || e.cardapio.length ? `Bebidas ${e.bebidas_inclusas ? 'inclusas' : 'à parte'}. ` : ''}${esc(e.local)}</span></p>`}${e.tem_agape && me && /A/.test(me.resposta) && ab ? `<form data-f="restricao"><label for="rt">Restrição alimentar</label><input id="rt" value="${esc(T.priv[me.id]?.restricao)}" placeholder="Exemplo: sem lactose"><p class="sm mut">Só você e quem organiza o ágape veem.</p><button class="btn w">Salvar restrição</button></form>` : ''}` : V.aba == 'o' ? `${e.ordem_do_dia.length ? `<h2>Ordem do dia</h2><ul class="menu">${e.ordem_do_dia.map((o) => `<li>${esc(o)}</li>`).join('')}</ul>` : ''}${tr.length ? `<h2>Apresentação de trabalhos</h2><ul class="menu">${tr.map((t) => `<li>${esc(t.titulo)}<br><span class="sm mut">${esc(t.autor)}</span></li>`).join('')}</ul>` : ''}` : lista(e)}
    ${ab && (!me || V.muda) ? `<div class="bar"><p style="margin-top:0"><b>Você vai?</b> <span class="mut">Responda até ${D(e.prazo)}.</span></p><div class="ans">${e.sessao_grau && !e.tem_agape ? (pode ? b('S', '', cam ? 'Vou à câmara de estudos' : 'Vou participar', 'p') : '') : e.sessao_grau && pode ? b('SA', 'S + A', cam ? 'Câmara de estudos e ágape' : 'Sessão e ágape', 'p') + b('S', 'S', cam ? 'Só câmara de estudos' : 'Só sessão') : b('A', e.sessao_grau ? 'A' : '', e.sessao_grau ? 'Só ágape' : 'Vou participar', 'p')}${b('N', '', 'Não vou', 'd')}</div></div>` : ab ? '<button class="btn w" data-a="muda">Mudar minha resposta</button>' : '<p>A lista está fechada. Para alterar, fale com o Mestre de Banquetes.</p>'}`;
  },
  conv() {
    const e = ev(V.id), soSes = e.sessao_grau && !e.tem_agape, fam = soSes && !e.sessao_publica ? false : V.fam ?? e.sessao_publica, sess = e.sessao_grau && (!fam || e.sessao_publica), vis = (T.meusVis || []).filter((v) => v.grau != 'Não maçom');
    const part = soSes ? '<input type="hidden" id="cr" value="S">' : sess ? `<label for="cr">${fam ? 'Participam' : 'Participa'} de</label><select id="cr">${opt([['SA', 'S + A: sessão e ágape'], ['S', 'S: só sessão'], ['A', 'A: só ágape']])}</select>` : e.sessao_grau ? '<p>Família e amigos participam só do <b>ágape</b>.</p>' : '';
    const paga = !e.tem_agape ? '' : `<p class="mut">${{ loja: 'Neste evento, a Loja paga o ágape do visitante.', anfitriao: `O ágape de cada convidado soma no seu.${cota(e) ? ` ${preco(e)}.` : ''}`, proprio: 'O visitante paga o próprio ágape.' }[e.visitante_paga]}</p>`;
    return `${voltar('ev', e.id)}<h1>Levar convidado</h1><p>${esc(e.nome)}, ${DL(e.data)}</p>${soSes && !e.sessao_publica ? '' : `<div class="seg tabs"><button data-a="tipoConv" data-k="1" aria-pressed="${!!fam}">Família e amigos</button><button data-a="tipoConv" data-k="" aria-pressed="${!fam}">Irmão visitante</button></div>`}
    ${fam ? `<form data-f="familia"><label for="cf">Nomes, um por linha</label><textarea id="cf" rows="6" required placeholder="Maria da Silva&#10;Pedro da Silva"></textarea><p class="sm mut">Não inclua o seu nome: você já está na lista.</p>${part}${paga}<button class="btn p w">Incluir todos na lista</button></form>`
    : `${vis.length ? `<label for="cv">Irmão que você já levou</label><select id="cv" data-c="gvis">${opt([['', 'Novo visitante'], ...vis.map((v) => [v.id, v.nome])])}</select>` : ''}<form data-f="convidado"><label for="cn">Nome</label><input id="cn" required maxlength="120"><label for="cg">Grau</label><select id="cg">${opt(GR.slice(0, 4).map((x) => [x, x]), 'Mestre')}</select><label for="cl">Loja</label><input id="cl" maxlength="120" placeholder="Nome e número da Loja">${part}<label class="chk"><input type="checkbox" id="ck">O visitante autoriza guardar nome, grau e Loja para as próximas visitas</label>${paga}<button class="btn p w">Incluir na lista</button></form>`}`;
  },
};
const MN = [['eventos', 'cal', 'Sessões e eventos'], ['agendas', 'cal', 'Agenda'], ['contatos', 'gente', 'Contatos dos irmãos'], ['legis', 'lei', 'Legislação'], ['bebidas', 'copo', 'Geladeira'], ['contas', 'conta', 'Contas e faturas'], ['caixa', 'cx', 'Caixa'], ['trabalhos', 'conta', 'Trabalhos'], ['certs', 'selo', 'Presenças e certificados'], ['inter', 'graf', 'Interstício'], ['votacoes', 'voto', 'Enquetes'], ['mensagens', 'sino', 'Mensagens dos alertas'], ['visitantes', 'gente', 'Visitantes'], ['relat', 'graf', 'Relatórios'], ['lojaadm', 'templo', 'A Loja e nominata'], ['gestoes', 'selo', 'Gestões'], ['perms', 'cfg', 'Permissões'], ['acessos', 'gente', 'Irmãos e acessos'], ['cfg', 'cfg', 'Configurações'], ['simular', 'olho', 'Ver como um irmão']];
// Permissões por função (tabela permissoes). O administrador tem todas, menos as do super administrador. O banco confere de novo.
const pode = (...l) => l.some((a) => eu.areas?.includes(a) || (/^(simular|gestoes)$/.test(a) ? eu.super_adm : eu.adm));
const AREA = { eventos: 'eventos', trabalhos: 'eventos', visitantes: 'eventos', agendas: 'agenda', contatos: 'contatos', bebidas: 'geladeira', contas: 'caixa', caixa: 'caixa', inter: 'intersticio', votacoes: 'enquetes', mensagens: 'mensagens', relat: 'relatorios', lojaadm: 'loja', simular: 'simular' };
const abre = (s) => { const k = PAI[s] || s; return k == 'legis' ? true : k == 'perms' ? eu.super_adm : k == 'certs' ? eu.chanceler || pode('presenca', 'eventos') : k == 'gestoes' ? eu.adm || pode('gestoes') : AREA[k] ? pode(AREA[k]) : eu.adm; };
const menuDe = () => MN.filter((m) => abre(m[0]));
const AD = {
  eventos: () => `<h1>Sessões e eventos</h1><div class="rowb"><button class="btn p" data-a="ir" data-s="form">${I('mais')}Nova sessão ou evento</button></div>${T.eventos.slice().reverse().map((e) => `<div class="li"><div><b>${esc(e.nome)}</b><br><span class="mut">${DL(e.data)}</span><br>${TAG[e.status]}</div><button class="btn s" data-a="ir" data-s="evd" data-id="${e.id}">Abrir</button></div>`).join('') || '<p>Nenhum evento cadastrado. Comece pela próxima sessão.</p>'}`,
  evd() {
    const e = ev(V.id); if (!e) return voltar('eventos') + '<p>Evento não encontrado.</p>'; const comp = T.comp.filter((c) => c.evento_id == e.id), n = parts(e.id).filter((x) => /A/.test(x.resposta)).length, bt = (k, t) => `<button class="btn" data-a="copiar" data-k="${k}">${t}</button>`;
    return `${voltar('eventos')}<h1>${esc(e.nome)}</h1><p>${DL(e.data)}${e.tem_agape ? ` · ${preco(e)}` : e.conta_presenca ? ', sem ágape. Conta como presença da Loja.' : ', sem ágape'} ${TAG[e.status]}</p>${e.sessao_grau || !e.tem_agape ? `<p class="mut">${e.certificado ? 'Com' : 'Sem'} certificado de presença para visitantes.</p>` : ''}<div class="rowb">${e.status == 'rascunho' ? '<button class="btn p" data-a="abrir">Abrir lista aos irmãos</button>' : ''}${e.status != 'encerrado' ? `<button class="btn" data-a="ir" data-s="form" data-id="${e.id}">Editar</button>` : ''}<button class="btn" data-a="ir" data-s="arte" data-id="${e.id}">Convite em PDF ou imagem</button></div>${e.status == 'rascunho' ? '<p>Os irmãos só veem o evento depois que você abrir a lista.</p>' : `<div class="rowb">${bt('convite', 'Copiar convite')}${e.status == 'aberto' ? bt('falta', 'Copiar lembrete') : ''}${bt('lista', 'Copiar lista')}</div>${contagem(e)}${lista(e, true)}`}${e.tem_agape && comp.length ? `<h2>Lista de compras para ${n}</h2>${comp.map((c) => `<div class="li"><span>${esc(c.item)}</span><b class="v">${(Math.round(c.qtd_pessoa * n * 100) / 100).toLocaleString('pt-BR')} ${esc(c.unidade)}</b></div>`).join('')}` : ''}${X.evento.map((f) => f(e)).join('')}`;
  },
  form() {
    const e = ev(V.id) || { nome: 'Sessão e ágape', tipo: 'Ágape', data: mais(7), sessao_grau: 'Aprendiz', sessao_tipo: 'Econômica', camara: null, sessao_hora: '20:00', hora: '21:30', local: '', prazo: mais(5), vagas: 40, cobranca: 'fixo', valor: 0, visitante_paga: 'loja', tem_agape: true, conta_presenca: false, certificado: true, cardapio: [], ordem_do_dia: [], ordem_no_convite: true, ...V.pre }, tr = T.trab.filter((t) => t.evento_id == e.id && !t.trabalho_id), en = T.trabs.filter((w) => { const l = T.trab.find((t) => t.trabalho_id == w.id); return !w.apresentado_em && !w.gosc_em && (!l || l.evento_id == e.id); }), co = T.comp.filter((c) => c.evento_id == e.id);
    const f = (id, l, v, t = 'text', x = '') => `<div><label for="${id}">${l}</label><input id="${id}" type="${t}" value="${esc(v)}" ${x}></div>`, s = (id, l, o, v, x = '') => `<div><label for="${id}">${l}</label><select id="${id}" ${x}>${opt(o, v)}</select></div>`, ta = (id, l, v, r = 4, p = '') => `<label for="${id}">${l}</label><textarea id="${id}" rows="${r}" placeholder="${p}">${esc(v)}</textarea>`;
    return `${voltar(V.id ? 'evd' : 'eventos', V.id)}<h1>${V.id ? 'Editar' : 'Nova sessão ou evento'}</h1><form data-f="evento"><label for="rec">Convite recebido de outra Loja ou Potência</label><input id="rec" type="file" accept=".pdf,.jpg,.jpeg,.png,image/*,application/pdf" data-c="rec"><p class="sm mut">Opcional. PDF, JPG ou PNG. Ele entra dentro do convite da Loja.</p><div id="recp">${e.convite_arquivo && CONV[e.convite_arquivo] ? `<img alt="Convite atual" src="${CONV[e.convite_arquivo].url}" style="max-width:220px;max-height:280px;border-radius:10px">` : ''}</div>${e.convite_arquivo ? '<label class="chk"><input type="checkbox" id="recx">Remover o convite atual</label>' : ''}<div class="g2">${f('nome', 'Nome', e.nome, 'text', 'required maxlength="80"')}${s('tipo', 'Tipo', ['Ágape', 'Jantar festivo', 'Churrasco', 'Outro'].map((x) => [x, x]), e.tipo)}${f('data', 'Data', e.data, 'date', 'required')}<div><label for="sess">Tipo da sessão</label><select id="sess" data-c="sess">${opt([['', 'Evento (sem sessão)'], ...TIPOS_SESSAO.map((x) => [x, 'Sessão ' + x.toLowerCase()]), ['Câmara de estudos', 'Câmara de estudos']], !e.sessao_grau ? '' : e.sessao_tipo == 'Ordinária' ? 'Econômica' : e.sessao_tipo)}</select></div><div id="gbox"><label for="gmin">Grau da sessão</label><select id="gmin" data-c="gmin">${opt(quem(e.sessao_tipo), e.sessao_publica ? 'publica' : e.sessao_grau || 'Aprendiz')}</select></div><div id="cmbox"><label for="cam" id="camt"></label><select id="cam">${opt(CAMARA, e.camara == null ? '' : e.camara ? '1' : '0')}</select></div>${s('aga', 'Ágape', [['1', 'Com ágape'], ['', 'Sem ágape: só confirmar presença']], e.tem_agape ? '1' : '', 'data-c="aga"')}${f('hs', 'Hora da sessão', H(e.sessao_hora) || '20:00', 'time')}${f('hora', 'Hora do ágape ou evento', H(e.hora), 'time', 'required')}${f('local', 'Local', e.local)}${f('prazo', 'Confirmar até', e.prazo, 'date', 'required')}${f('vagas', 'Vagas no ágape', e.vagas, 'number', 'min="1" required')}${s('cob', 'Cobrança', [['fixo', 'Valor fixo'], ['rateado', 'Rateado'], ['gratuito', 'Gratuito']], e.cobranca)}${f('valor', 'Valor por pessoa', String(e.valor || '').replace('.', ','), 'text', 'inputmode="decimal"')}${s('vis', 'Ágape do visitante', [['loja', 'A Loja paga'], ['anfitriao', 'O anfitrião paga'], ['proprio', 'O visitante paga']], e.visitante_paga)}${s('beb', 'Bebidas', [['', 'À parte'], ['1', 'Inclusas']], e.bebidas_inclusas ? '1' : '')}</div>
    <label class="chk" id="cpbox"><input type="checkbox" id="cpr"${e.conta_presenca ? ' checked' : ''}>Conta como presença da Loja</label><label class="chk" id="cebox"><input type="checkbox" id="cce"${e.certificado ? ' checked' : ''}>Dar certificado de presença aos visitantes</label>${ta('desc', 'Informações do evento', e.descricao, 3, 'Palestra, palestrante, traje')}${ta('ordem', 'Ordem do dia, um item por linha', e.ordem_do_dia.join('\n'))}<label class="chk"><input type="checkbox" id="onc"${e.ordem_no_convite ? ' checked' : ''}>Mostrar a ordem do dia no convite</label>${en.length ? `<label>Trabalhos enviados pelos irmãos</label>${en.map((w) => `<label class="chk"><input type="checkbox" class="tk" value="${w.id}"${T.trab.some((t) => t.trabalho_id == w.id) ? ' checked' : ''}>${esc(w.titulo)}, Ir∴ ${esc(pe(w.irmao_id)?.nome)} (${w.grau})</label>`).join('')}` : ''}${ta('trab', 'Outros trabalhos: título; quem apresenta', tr.map((t) => [t.titulo, t.autor].filter(Boolean).join('; ')).join('\n'), 3, 'O simbolismo da régua; Ir∴ Nome')}<div id="agbox">${ta('card', 'Cardápio, um prato por linha', e.cardapio.join('\n'))}${ta('comp', 'Compras: item; quantidade por pessoa; unidade', co.map((c) => [c.item, String(+c.qtd_pessoa).replace('.', ','), c.unidade].join('; ')).join('\n'), 3, 'Costela; 0,45; kg')}</div><button class="btn p w">Salvar</button></form>`;
  },
  arte() { const e = ev(V.id); return `${voltar('evd', e.id)}<h1>Convite</h1>${e.convite_arquivo ? `<div class="seg tabs"><button data-a="qualConv" data-k="" aria-pressed="${!V.loja}">Da Loja</button><button data-a="qualConv" data-k="1" aria-pressed="${!!V.loja}">Só o recebido</button></div>` : ''}${saida('Convite: ' + e.nome)}`; },
  acessos: () => `<h1>Irmãos e acessos</h1><div class="rowb"><button class="btn p" data-a="ir" data-s="irform">${I('mais')}Novo irmão</button><button class="btn" data-a="ir" data-s="inicial">Senha provisória</button></div><p class="mut">O irmão entra com o CIM e a senha provisória, e o app obriga a criar um PIN.</p><label for="bq">Buscar</label><input id="bq" type="search" autocomplete="off" placeholder="Nome do irmão">${T.irmaos.slice().sort((a, b) => b.ativo - a.ativo).map((i) => `<div class="li" data-busca="${esc(i.nome)}" style="flex-wrap:wrap"><div style="flex:1 1 190px"><b>Ir∴ ${esc(i.nome)}</b><br><span class="sm mut">${esc(i.grau)}${i.filiado ? ', filiado' : ''}</span> ${!i.ativo ? '<span class="tag r">Inativo</span>' : `${ehAdm(i) ? '<span class="tag y">Adm</span> ' : ''}${i.user_id ? '<span class="tag g">Com acesso</span>' : '<span class="tag">Ainda não entrou</span>'}`}</div>${!i.super_adm || eu.super_adm ? `<button class="btn s" data-a="ir" data-s="irform" data-id="${i.id}">Editar</button>` : ''}${i.ativo && i.user_id && i.id != eu.id && (!ehAdm(i) || eu.super_adm) ? `<button class="btn s" data-a="redefine" data-id="${i.id}">Redefinir senha</button>` : ''}</div>`).join('')}`,
  simular: () => `<h1>Ver como um irmão</h1><p>Você vê o app como ele vê, sem poder alterar nada. O voto dele nas enquetes não aparece, porque é secreto. Cada consulta fica registrada.</p><label for="bq">Buscar</label><input id="bq" type="search" autocomplete="off" placeholder="Nome do irmão">${T.irmaos.filter((i) => i.ativo && i.id != eu.id && (eu.super_adm || !ehAdm(i))).map((i) => `<div class="li" data-busca="${esc(i.nome)}"><div><b>Ir∴ ${esc(i.nome)}</b><br><span class="sm mut">${esc(i.grau)}</span> ${ehAdm(i) ? '<span class="tag y">Adm</span> ' : ''}${i.user_id ? '' : '<span class="tag">Ainda não entrou</span>'}</div><button class="btn s" data-a="simular" data-id="${i.id}">Ver</button></div>`).join('')}`,
  cfg: () => `<h1>Configurações</h1><h2>Moldura do convite e do certificado</h2><p>Envie uma vez a imagem da moldura, em JPG. Ela fica guardada no banco e só abre para quem emite.</p><label for="mold">Imagem da moldura</label><input id="mold" type="file" accept="image/jpeg"><p id="mst" class="mut"></p>${X.config.map((f) => f()).join('')}`,
};

const saida = (alt) => `<img class="arte" id="arte" alt="${esc(alt)}"><p id="aviso" class="bad"></p><div class="rowb" id="saida" hidden><button class="btn p" data-a="enviar" data-t="jpg">Enviar imagem</button><button class="btn p" data-a="enviar" data-t="pdf">Enviar PDF</button><button class="btn" data-a="baixar" data-t="pdf">Baixar PDF</button><button class="btn" data-a="baixar" data-t="jpg">Baixar JPG</button><button class="btn" data-a="baixar" data-t="png">Baixar PNG</button></div>`;
function login() {
  if (tablet?.ativo() && !V.novo) return tablet.abre();
  $('#topo').hidden = true; document.body.className = ''; const n = V.novo;
  const pin = (id, l, k) => `<label for="${id}">${l}</label><input id="${id}" class="pin" type="password" inputmode="numeric" autocomplete="${k}-password" required maxlength="6">`;
  app.innerHTML = `<main class="login"><img alt="Brasão da Loja Cavaleiros de Adonhiram 204" src="img/brasao.webp"><h1 style="margin-top:14px">${n ? 'Crie o seu PIN' : 'Ágapes 204'}</h1>${n ? '<p>A senha provisória serviu só para esta etapa. Escolha 6 números que só você saiba.</p>' : acesso.botao()}<form data-f="login"><label for="cim">CIM</label><input id="cim" inputmode="numeric" autocomplete="username" required maxlength="8" value="${esc(V.cim || '')}"${n ? ' readonly' : ''}>${pin('pin', n ? 'PIN novo, 6 números' : 'PIN ou senha provisória', n ? 'new' : 'current')}${n ? pin('pin2', 'Repita o PIN', 'new') : ''}<button class="btn p w">${n ? 'Salvar e entrar' : 'Entrar'}</button></form>${n ? '<button class="btn w" data-a="novo">Voltar</button>' : '<p class="mut">Primeiro acesso? Use a senha provisória que a Loja informou. Esqueceu o PIN? Peça ao administrador para redefinir.</p>'}<button class="btn w" data-a="tamLogin">Aa Letras: ${TAM[tamanho()][0].toLowerCase()}</button><button class="btn w" data-a="tema" data-k="${escuro() ? 'claro' : 'escuro'}">${I(escuro() ? 'sol' : 'lua')}${escuro() ? 'Modo claro' : 'Modo escuro'}</button></main>`;
}
// sem ágape, o cadastro esconde preço, visitante, bebidas, cardápio e compras
function ajusta() {
  if ($('#gbox')) { const t = $('#sess').value, a = t && !/Branca|Câmara/.test(t) ? abaixo($('#gmin').value) : ''; $('#gbox').hidden = !t || t == 'Branca'; $('#cmbox').hidden = !a; $('#camt').textContent = a + ' ficam em câmara de estudos?'; }
  if (!$('#aga')) return; const a = !!$('#aga').value, so = !a && !!$('#sess').value, mostra = (i, v) => { $('#' + i).parentElement.hidden = !v; $('#' + i).disabled = !v; };
  for (const i of ['cob', 'valor', 'vis', 'beb']) mostra(i, a); for (const i of ['hora', 'vagas']) mostra(i, !so); mostra('hs', !!$('#sess').value); $('#cpbox').style.setProperty('display', a || $('#sess').value ? 'none' : 'flex', 'important'); $('#cebox').style.setProperty('display', a && !$('#sess').value ? 'none' : 'flex', 'important'); $('#agbox').hidden = !a;
  $('label[for=hora]').textContent = a ? 'Hora do ágape ou evento' : 'Hora do evento'; $('label[for=vagas]').textContent = a ? 'Vagas no ágape' : 'Vagas';
}
const PAI = { evd: 'eventos', form: 'eventos', arte: 'eventos' }, CAR = { form: async () => { const e = ev(V.id); if (e) await pegaConvite(e); } }, ARTES = {};
const tela = (q) => (CAR[V.s] && !V.ok ? '<p class="cg">Carregando...</p>' : q[V.s]());
// Tamanho da tela, escolhido em cada aparelho: normal (sem rolar), grande ou extra.
const TAM = { normal: ['Normal', 'Tudo na mesma tela'], grande: ['Grande', 'Ícones e letras maiores'], extra: ['Muito grande', 'Para quem enxerga pouco'] };
const tamanho = () => { try { const t = localStorage.getItem('tam'); return TAM[t] ? t : 'normal'; } catch { return document.documentElement.dataset.tam || 'normal'; } };
const poeTamanho = (t) => { document.documentElement.dataset.tam = t; try { localStorage.setItem('tam', t); } catch { /* sem armazenamento */ } };
document.documentElement.dataset.tam = tamanho();
// Tema: claro, escuro ou automático (segue o aparelho). tema.js aplica a escolha antes da tela aparecer.
const TEMA = { auto: ['Automático', 'Igual ao do celular', 'cel'], claro: ['Claro', 'Fundo branco', 'sol'], escuro: ['Escuro', 'Fundo azul-escuro, para lugares com pouca luz', 'lua'] };
const tema = () => document.documentElement.dataset.tema || 'auto', escuro = () => tema() == 'escuro' || (tema() == 'auto' && matchMedia('(prefers-color-scheme:dark)').matches);
const poeTema = (t) => { const d = document.documentElement.dataset; if (t == 'auto') delete d.tema; else d.tema = t; try { t == 'auto' ? localStorage.removeItem('tema') : localStorage.setItem('tema', t); } catch { /* sem armazenamento */ } };
// Troca só o botão: redesenhar a tela apagaria o que o irmão estivesse digitando.
const repinta = () => { if (V.s == 'tam') draw(); else if ($('.rod')) $('.rod').outerHTML = rodape(); if (!$('#gav').hidden) menu(1); };
const temaBotao = () => (escuro() ? { i: 'sol', t: 'Claro', n: 'Mudar para o modo claro', a: 'data-a="tema" data-k="claro"' } : { i: 'lua', t: 'Escuro', n: 'Mudar para o modo escuro', a: 'data-a="tema" data-k="escuro"' });
const NAV = [['home', 'casa', 'Início'], ['listas', 'lista', 'Listas', ['ev', 'conv']], ['gel', 'copo', 'Geladeira', ['dividir']], ['agenda', 'cal', 'Agenda'], ['contatos', 'gente', 'Contatos', ['mctt']], ['pagar', 'pix', 'Pagar', ['pix']]];
// Submenu fixo no rodapé: ajustes do aparelho, em botões menores.
const rodape = () => `<div class="rod" role="group" aria-label="Ajustes">${[...X.rod.map((f) => f()), instalado() ? null : { i: 'cel', t: 'Instalar', n: 'Como instalar', a: 'data-a="instalar"' }, temaBotao(), { i: 'letra', t: 'Letras', n: 'Tamanho das letras e cores', a: 'data-a="ir" data-s="tam"' }].filter(Boolean).map((x) => `<button ${x.a} aria-label="${x.n}">${I(x.i)}${x.t}${x.on == null ? '' : `<i class="${x.on ? 'on' : ''}"></i>`}</button>`).join('')}</div>`;
// Menu retrátil: em cima, a visão (irmão, adm, super adm); embaixo, o menu do administrador. Fecha ao escolher.
const VISAO = { irmao: 'Irmão', adm: 'Adm', chanceler: 'Chanceler', funcoes: 'Funções', super: 'Super adm' };
const gestor = () => (eu.adm ? 'adm' : eu.areas?.length ? 'funcoes' : eu.chanceler ? 'chanceler' : '');
const perfilDe = () => (V.m == 'irmao' ? 'irmao' : eu.super_adm ? 'super' : gestor());
function menu(abre) {
  const g = $('#gav'); $('#bmenu').setAttribute('aria-expanded', !!abre); if (!abre) { g.hidden = true; g.innerHTML = ''; return; }
  const pf = perfilDe(), c = PAI[V.s] || V.s, l = ['irmao', gestor(), ...(dono?.super_adm && !simula ? ['super'] : [])];
  g.innerHTML = `<nav class="side" aria-label="Menu"><div class="sh"><b>Ver como</b><button data-a="ham" aria-label="Fechar o menu">✕</button></div><div class="vz">${l.map((k) => `<button data-a="visao" data-m="${k}" aria-pressed="${k == pf}">${VISAO[k]}</button>`).join('')}</div>${V.m == 'adm' ? menuDe().map((m) => `<button data-a="ir" data-s="${m[0]}"${m[0] == 'legis' ? ' data-k="ini"' : ''} aria-current="${m[0] == c}">${I(m[1])}${m[2]}</button>`).join('') : [['legis', 'lei', 'Legislação'], ['biblio', 'livro', 'Biblioteca']].map(([s, i, t]) => `<button data-a="ir" data-s="${s}" data-k="ini" aria-current="${s == c}">${I(i)}${t}</button>`).join('')}<button ${temaBotao().a}>${I(temaBotao().i)}${escuro() ? 'Modo claro' : 'Modo escuro'}</button></nav>`;
  g.hidden = false; g.querySelector('[aria-pressed=true]').focus();
}
function draw(topo) {
  if (!eu) return login();
  document.body.className = V.m == 'irmao' ? (/^(home|legis)$/.test(V.s) ? 'nb ini' : 'nb') : V.s == 'legis' ? 'ini' : '';
  $('#topo').hidden = false; const gere = !!gestor(), pf = perfilDe(); $('#bmenu').hidden = !gere; $('#perfil').hidden = !gere; $('#perfil').textContent = VISAO[pf];
  $('#sim').hidden = !simula; if (simula) $('#sim').innerHTML = `<span>Vendo como <b>Ir∴ ${esc(eu.nome)}</b>. Só leitura.</span><button class="btn s" data-a="simSair">Sair da simulação</button>`;
  if (V.m == 'irmao') app.innerHTML = `<main class="ph">${tela(IR)}</main><div class="pe">${rodape()}<nav class="nav" aria-label="Atalhos">${NAV.map(([k, i, t, f]) => `<button data-a="ir" data-s="${k}"${V.s == k || f?.includes(V.s) ? ' aria-current="page"' : ''}>${I(i)}${t}</button>`).join('')}</nav></div>`;
  else app.innerHTML = `<main class="main">${tela(AD)}</main>`;
  if (V.s == 'form') ajusta();
  if (topo) scrollTo(0, 0);
  if (ARTES[V.s] && !(CAR[V.s] && !V.ok)) montar();
}
async function recarrega(topo) { const v = ++vez, w = V; await dados(); await CAR[w.s]?.(); if (v == vez && eu && w == V) { V.ok = 1; draw(topo); } }

/* ---------- convite ---------- */
let arqs = null, fundo = null, nomeArq = '';
async function moldura() { if (!fundo) { const { data } = await db.storage.from('arte').download('moldura.jpg'); if (data) fundo = URL.createObjectURL(data); } return fundo; }
let vez2;
const semEnvio = (b) => { if (!navigator.canShare?.({ files: [new File([b], 'a.' + (b.type == 'application/pdf' ? 'pdf' : 'jpg'), { type: b.type })] })) document.querySelectorAll('[data-a=enviar]').forEach((x) => (x.hidden = true)); };
async function montar() {
  const w = V; arqs = null; w.url?.forEach(URL.revokeObjectURL); w.url = [];
  const avisa = (t) => { if (V == w && $('#aviso')) $('#aviso').textContent = t; };
  try {
    const a = await ARTES[w.s](), meu = vez2 = {}; if (a.falta) return avisa(a.falta);
    if (a.arqs) { if (V != w || !$('#arte')) return; arqs = a.arqs; nomeArq = a.nome; const j = arqs.jpg; { const u = URL.createObjectURL(j); w.url.push(u); $('#arte').style.aspectRatio = 'auto'; $('#arte').src = u; } $('#saida').hidden = false; document.querySelectorAll('#saida [data-t]').forEach((b) => (b.hidden = !arqs[b.dataset.t])); return semEnvio(Object.values(arqs)[0]); }
    const f = await moldura(); if (!f) return avisa('Falta enviar a moldura em Configurações.');
    const c = await arte({ ...a.d, fundo: f }), [jpg, png, pdf] = [await blob(c, 'image/jpeg', .9), await blob(c, 'image/png'), await emPDF(c)];
    if (V != w || meu != vez2 || !$('#arte')) return;
    arqs = { jpg, png, pdf }; nomeArq = a.nome; const u = URL.createObjectURL(jpg); w.url.push(u); $('#arte').style.aspectRatio = `${c.width}/${c.height}`; $('#arte').src = u; $('#saida').hidden = false;
    semEnvio(jpg);
  } catch (x) { avisa('Não foi possível montar a imagem.'); toast(erro(x)); }
}
ARTES.arte = async () => { const e = ev(V.id); let ter = null; if (e.convite_arquivo) { await pegaConvite(e); const c = CONV[e.convite_arquivo]; ter = c?.url; if (!c || V.loja) return c ? { nome: 'Convite ' + e.data, arqs: { [c.t]: c.blob } } : { falta: 'Não foi possível abrir o convite recebido.' }; } return { nome: 'Convite ' + e.data, d: { tipo: 'conv', terceiro: ter, vm: vm(e.data), e: { nome: e.nome, data: e.data, hora: H(e.hora), prazo: e.prazo, local: e.local, menu: e.tem_agape ? e.cardapio : [], aga: e.tem_agape, ord: e.ordem_do_dia, ordc: e.ordem_no_convite, trab: T.trab.filter((t) => t.evento_id == e.id).map((t) => [t.titulo, t.autor || '']), sessao: e.sessao_grau ? { titulo: sessao(e) + (/Econômica|Ordinária/.test(e.sessao_tipo) || e.nome.toLowerCase().includes(sessao(e).toLowerCase()) ? '' : ': ' + e.nome), hora: H(e.sessao_hora), local: e.local } : null } } }; };
const texto = {
  convite(e) { const tr = T.trab.filter((t) => t.evento_id == e.id); return `*${e.nome}*\n${DL(e.data)}${e.sessao_grau ? `\n${sessao(e)} às ${H(e.sessao_hora)}${e.camara ? `\n${abaixo(e.sessao_grau)}: câmara de estudos` : ''}${e.tem_agape ? `\nÁgape às ${H(e.hora)}` : ''}` : `, ${H(e.hora)}`}${e.local ? '\n' + e.local : ''}${e.descricao ? '\n\n' + e.descricao : ''}${e.sessao_grau && e.ordem_no_convite && e.ordem_do_dia.length ? '\n\n*Ordem do dia*\n' + e.ordem_do_dia.map((o) => '- ' + o).join('\n') : ''}${tr.length ? '\n\n*Trabalhos*\n' + tr.map((t) => '- ' + t.titulo + (t.autor ? ', ' + t.autor : '')).join('\n') : ''}${e.tem_agape && e.cardapio.length ? '\n\n*Cardápio*\n' + e.cardapio.map((o) => '- ' + o).join('\n') : ''}\n\n${e.tem_agape ? preco(e) + '\n' : ''}Confirme até ${D(e.prazo)}: ${link()}${ass(e.data)}`; },
  falta(e) { const s = new Set(parts(e.id).map((p) => p.irmao_id)); return `*${e.nome}*, ${DL(e.data)}\n\nAinda faltam responder:\n${T.irmaos.filter((i) => i.ativo && !s.has(i.id)).map((i) => '- Ir∴ ' + i.nome).join('\n')}\n\nResponda até ${D(e.prazo)}: ${link()}${ass(e.data)}`; },
  lista: (e) => `*${e.nome}*, ${DL(e.data)}\n\n${parts(e.id).filter((p) => p.resposta != 'N').map((x, i) => `${n2(i)} ${nm(x)}${x.convidado_loja ? ` (${x.convidado_loja})` : ''}${duplo(e) ? `: ${BG[x.resposta]}` : ''}`).join('\n')}`,
};
const link = () => location.origin + location.pathname, ass = (d) => (vm(d) ? `\n\nIr∴ ${vm(d)}\nVenerável Mestre` : '');

/* ---------- ações ---------- */
const A = {
  tam(b) { poeTamanho(b.k); draw(); toast('Tamanho alterado.'); },
  tema(b) { poeTema(b.k); if (eu) return repinta(); V.cim = $('#cim')?.value || V.cim; login(); },
  tamLogin() { const k = Object.keys(TAM), c = $('#cim').value; poeTamanho(k[(k.indexOf(tamanho()) + 1) % 3]); V.cim = V.novo ? V.cim : c; login(); },
  novo() { V = { m: 'irmao', s: 'home' }; login(); },
  async sair() { if (simula) return A.simSair(); await alertas.desliga().catch(console.error); await db.auth.signOut({ scope: 'local' }); },
  visao(b) { menu(); if (!simula) eu = { ...dono, super_adm: dono.super_adm && b.m != 'adm' }; V = b.m == 'irmao' ? { m: 'irmao', s: 'home' } : { m: 'adm', s: b.m == 'super' ? 'simular' : menuDe()[0][0] }; draw(1); recarrega().catch((e) => toast(erro(e))); },
  ham() { menu($('#gav').hidden); },
  async simular(b) {
    await rpc('registrar_simulacao', { p_irmao: b.id });
    try { simula = b.id; const p = await rpc('meu_perfil'); if (!p.length) throw new Error('perfil vazio'); eu = p[0]; T = {}; V = { m: 'irmao', s: 'home' }; await recarrega(1); } catch (e) { await A.simSair(); throw e; }
  },
  async simSair() { simula = null; eu = dono; T = {}; V = { m: 'adm', s: 'simular' }; await recarrega(1); },
  async ir(b) { menu(); $('#toast').hidden = true; if (V.m == 'adm' && !abre(b.s)) return toast('Você não tem permissão para esta função.'); V = { m: V.m, s: b.s, id: b.id || null, k: b.k || null }; draw(1); if (V.m == 'irmao' && b.s == 'ev' && !simula) rpc('ver_evento', { p_evento: b.id }).catch(console.error); if (CAR[b.s] || ['home', 'ev', 'listas', 'eventos', 'evd', 'acessos'].includes(b.s)) await recarrega(); if (b.s == 'cfg') { const f = await moldura(); if ($('#mst')) $('#mst').textContent = f ? 'Moldura já enviada. Uma nova substitui a atual.' : 'Nenhuma moldura enviada.'; } },
  tipoConv(b) { V.fam = !!b.k; draw(); },
  async aba(b) { V.aba = b.k; draw(); if (b.k == 'v') { await pegaConvite(ev(V.id)); if (V.aba == 'v') draw(); } },
  qualConv(b) { V.loja = !!b.k; draw(); }, muda() { V.muda = 1; draw(); },
  async responder(b) { const f = async () => { await rpc('responder', { p_evento: V.id, p_resposta: b.r }); V.muda = 0; await recarrega(1); toast(b.r == 'N' ? 'Resposta registrada: não vai.' : duplo(ev(V.id)) ? 'Presença confirmada: ' + BG[b.r] + '.' : 'Presença confirmada.'); }; if (b.r == 'N' && T.part.some((p) => p.evento_id == V.id && p.anfitriao_id == eu.id)) return ask('Seus convidados também saem da lista. Confirma?', 'Sim, não vou', () => faz(f)); await f(); },
  retirar(b) { ask('Retirar este convidado da lista?', 'Retirar', () => faz(async () => { await rpc('retirar_convidado', { p_participacao: b.id }); await recarrega(); })); },
  abrir() { ask('Abrir a lista para todos os irmãos? Quem ligou os alertas será avisado no celular.', 'Abrir lista', () => faz(async () => { await rpc('abrir_evento', { p_evento: V.id }); await recarrega(); toast('Lista aberta.'); })); },
  async copiar(b) { const t = texto[b.k](ev(V.id)); try { await navigator.clipboard.writeText(t); toast('Copiado. Agora é só colar no WhatsApp.'); } catch { ask(t, 'Entendi', () => {}); } },
  redefine(b) { const i = pe(b.id); ask(`Redefinir a senha do Ir∴ ${i.nome}? O PIN atual para de valer agora. Ele entra com a senha provisória e cria outro.`, 'Redefinir', () => faz(async () => { await rpc('redefinir_senha', { p_irmao: b.id }); toast('Pronto. Avise o irmão para usar a senha provisória.'); })); },
  async enviar(b) { const f = new File([arqs[b.t]], `${nomeArq}.${b.t}`, { type: arqs[b.t].type }); try { await navigator.share({ files: [f] }); await X.aposEnviar?.(); } catch (e) { if (e.name != 'AbortError') toast('Não foi possível abrir o compartilhamento. Use Baixar.'); } },
  baixar(b) { const a = document.createElement('a'), u = URL.createObjectURL(arqs[b.t]); a.href = u; a.download = `${nomeArq}.${b.t}`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 60000); },
};
// JPG, PNG ou a primeira página do PDF viram uma imagem só
async function lerConvite(f) {
  const ruim = (m) => { throw { code: 'P0001', message: m }; }, c = document.createElement('canvas'), g = c.getContext('2d'), tela = (w, h) => { c.width = w; c.height = h; g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); }; let paginas = 1;
  if (f.size > 2e7) ruim('O arquivo passa de 20 MB.');
  if (f.type == 'application/pdf' || /\.pdf$/i.test(f.name)) {
    try { const p = await import('./lib/pdfjs-4.10.38.js'); p.GlobalWorkerOptions.workerSrc = new URL('lib/pdfjs-worker-4.10.38.js', location.href).href; const d = await p.getDocument({ data: await f.arrayBuffer(), isEvalSupported: false }).promise, pg = await d.getPage(1), v = pg.getViewport({ scale: 1 }), q = pg.getViewport({ scale: Math.min(6, 2000 / Math.max(v.width, v.height)) }); paginas = d.numPages; tela(Math.round(q.width), Math.round(q.height)); await pg.render({ canvasContext: g, viewport: q }).promise; await d.destroy(); } catch (e) { console.error(e); ruim(e?.name == 'PasswordException' ? 'Este PDF tem senha. Envie um sem senha.' : 'Não foi possível abrir este PDF. Envie em JPG ou PNG.'); }
  } else { const i = new Image(), u = URL.createObjectURL(f); i.src = u; try { await i.decode(); } catch { ruim('Não foi possível abrir este arquivo. Envie PDF, JPG ou PNG.'); } const k = Math.min(1, 2000 / Math.max(i.width, i.height)); tela(Math.round(i.width * k), Math.round(i.height * k)); g.drawImage(i, 0, 0, c.width, c.height); URL.revokeObjectURL(u); }
  return { b: await blob(c, 'image/jpeg', .92), paginas };
}
async function subirConvite(b) { const n = crypto.randomUUID() + '.jpg'; ok(await db.storage.from('convites').upload(n, b, { contentType: 'image/jpeg' })); return n; }
let entrando = false;
const F = {
  async login() {
    const cim = $('#cim').value.trim(), pin = $('#pin').value, novo = !!V.novo; if (!/^\d{6}$/.test(pin)) return toast('O PIN tem 6 números.'); if (novo && pin != $('#pin2').value) return toast('Os dois PINs não são iguais.');
    if (entrando) return; entrando = true;
    try {
      // só a entrada é repetida sozinha: criar o PIN usa a senha provisória uma única vez
      const pede = () => fetch(URL_BANCO + '/functions/v1/acesso', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: CHAVE }, body: JSON.stringify({ acao: novo ? 'criar' : 'entrar', cim, pin, codigo: novo ? V.cod : undefined }) });
      const r = await pede().catch(async (e) => { if (novo) throw e; await new Promise((k) => setTimeout(k, 1500)); return pede(); }), j = await r.json().catch(() => ({}));
      if (!r.ok) return toast(j.erro || 'Não foi possível entrar agora. Tente de novo.'); if (j.trocar) { V = { novo: 1, cim, cod: pin }; return login(); } ok(await db.auth.setSession(j));
    } finally { entrando = false; }
  },
  async restricao() { await rpc('responder', { p_evento: V.id, p_resposta: minha(V.id).resposta, p_restricao: $('#rt').value }); await recarrega(); toast('Restrição salva.'); },
  async familia() { const e = ev(V.id), n = await rpc('levar_familia', { p_evento: e.id, p_nomes: linhas($('#cf').value), p_resposta: $('#cr')?.value || 'A' }); V = { m: 'irmao', s: 'ev', id: e.id }; await recarrega(1); toast(n == 1 ? '1 pessoa incluída na lista.' : `${n} pessoas incluídas na lista.`); },
  async convidado() { const e = ev(V.id); await rpc('levar_convidado', { p_evento: V.id, p_nome: $('#cn').value, p_grau: $('#cg').value, p_loja: $('#cl').value, p_resposta: $('#cr')?.value || 'A', p_guardar: $('#ck').checked, p_visitante: $('#cv')?.value || null }); V = { m: 'irmao', s: 'ev', id: e.id }; await recarrega(1); toast('Convidado incluído na lista.'); },
  async evento() {
    const v = (i) => $('#' + i).value.trim(), aga = !!v('aga'), ts = v('sess'), pub = ts == 'Branca' || (ts == 'Magna' && v('gmin') == 'publica'), g = ts && (pub ? 'Aprendiz' : v('gmin')), o = { nome: v('nome'), tipo: v('tipo'), data: v('data'), hora: !aga && v('sess') ? v('hs') || '20:00' : v('hora'), local: v('local') || null, prazo: v('prazo'), vagas: +v('vagas'), tem_agape: aga, conta_presenca: !aga && !g && $('#cpr').checked, certificado: (!!g || !aga) && $('#cce').checked, cobranca: aga ? v('cob') : 'gratuito', valor: aga ? num(v('valor')) : 0, visitante_paga: v('vis'), bebidas_inclusas: aga && !!v('beb'), sessao_grau: g || null, sessao_tipo: ts || 'Econômica', sessao_publica: pub, camara: ts && !/Branca|Câmara/.test(ts) && abaixo(g) && v('cam') ? v('cam') == '1' : null, sessao_hora: g ? v('hs') || '20:00' : null, ordem_do_dia: linhas(v('ordem')), ordem_no_convite: $('#onc').checked, cardapio: linhas(v('card')), descricao: v('desc') || null };
    if (o.prazo > o.data) return toast('O prazo precisa ser até a data do evento.'); if (o.cobranca == 'fixo' && o.valor <= 0) return toast('Informe o valor por pessoa.');
    const tr = linhas(v('trab')).map((l, i) => { const [t, a] = l.split(';').map((x) => x.trim()); return { titulo: t, autor: a || null, ordem: i, trabalho_id: null }; }).filter((t) => t.titulo), co = linhas(v('comp')).map((l) => { const [i, q, u] = l.split(';').map((x) => x.trim()); return { item: i, qtd_pessoa: num(q || 0), unidade: u || 'un' }; }).filter((c) => c.item);
    const mk = [...document.querySelectorAll('.tk:checked')].map((c) => T.trabs.find((w) => w.id == c.value)), alto = mk.find((w) => !g || GR.indexOf(w.grau) > GR.indexOf(g));
    if (alto) return toast(g ? `"${alto.titulo}" é do grau de ${alto.grau} e não cabe em sessão aberta ao grau de ${g}.` : 'Trabalho só entra em evento com sessão.');
    tr.unshift(...mk.map((w) => ({ titulo: w.titulo, autor: 'Ir∴ ' + pe(w.irmao_id).nome, trabalho_id: w.id })), ...T.trab.filter((t) => V.id && t.evento_id == V.id && t.trabalho_id && !document.querySelector(`.tk[value="${t.trabalho_id}"]`)).map(({ titulo, autor, trabalho_id }) => ({ titulo, autor, trabalho_id }))); /* mantém o que não aparece no formulário: já apresentado ou de grau acima */ tr.forEach((t, i) => (t.ordem = i));
    const arq = V.rec, ant = ev(V.id)?.convite_arquivo;
    if (arq) o.convite_arquivo = await subirConvite(arq); else if ($('#recx')?.checked) o.convite_arquivo = null;
    const novo = !V.id; let id = V.id; if (novo) id = ok(await db.from('eventos').insert(o).select('id').single()).id; else ok(await db.from('eventos').update(o).eq('id', id)); V.id = id;
    for (const [t, l, ant] of [['evento_trabalhos', tr, T.trab], ['evento_compras', co, T.comp]]) { const velhos = ant.filter((x) => x.evento_id == id).map((x) => x.id); if (l.length) ok(await db.from(t).insert(l.map((x) => ({ ...x, evento_id: id })))); if (velhos.length) ok(await db.from(t).delete().in('id', velhos)); }
    if (ant && 'convite_arquivo' in o) await db.storage.from('convites').remove([ant]);
    if (V.ag) { await rpc('vincular_agenda', { p_id: V.ag, p_evento: id }); V.ag = null; } // lista criada a partir de uma data da agenda
    V = { m: 'adm', s: 'evd', id }; await recarrega(1); toast(novo ? 'Salvo como rascunho. Confira e abra a lista.' : 'Alterações salvas.');
  },
};
async function faz(fn, bt) { if (bt?.disabled) return; if (bt) bt.disabled = true; try { await fn(); } catch (e) { toast(erro(e)); } finally { if (bt) bt.disabled = false; } }
document.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (b && simula && /^(al|bio)[a-z]+$/.test(b.dataset.a)) return toast('Na simulação, os alertas e a biometria deste aparelho não mudam.'); if (b) faz(() => A[b.dataset.a](b.dataset, b), /^(ir|aba|visao|ham|simSair)$/.test(b.dataset.a) ? null : b); });
document.addEventListener('submit', (e) => { const f = e.target.dataset.f; if (f) { e.preventDefault(); faz(() => F[f](), e.target.querySelector('button.p, button.w')); } });
document.addEventListener('change', (e) => { const c = e.target.dataset.c; if (c) faz(() => C[c](e.target)); if (e.target.id == 'mold' && e.target.files[0]) faz(async () => { const f = e.target.files[0]; if (f.type != 'image/jpeg' || f.size > 3e6) return toast('Envie um JPG de até 3 MB.'); ok(await db.storage.from('arte').upload('moldura.jpg', f, { upsert: true, contentType: 'image/jpeg' })); fundo = null; $('#mst').textContent = 'Moldura enviada.'; toast('Moldura enviada.'); }); });
document.addEventListener('input', (e) => { if (e.target.id != 'bq') return; const n = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), q = n(e.target.value); document.querySelectorAll('[data-busca]').forEach((x) => (x.hidden = !n(x.dataset.busca).includes(q))); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && eu && ['home', 'ev', 'eventos', 'evd'].includes(V.s) && !V.muda && !$('#dlg').open && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) recarrega().catch(console.error); });

async function entrar(sessao) {
  if (!sessao) { eu = dono = simula = null; menu(); T = {}; fundo = null; V = { m: 'irmao', s: 'home' }; return login(); }
  try { const p = await rpc('meu_perfil'); if (!p.length) { await db.auth.signOut({ scope: 'local' }); return toast('Acesso não encontrado. Fale com o administrador.'); } eu = dono = p[0]; await dados(); V = { m: 'irmao', s: 'home' }; await CAR.home?.(); V.ok = 1; $('#toast').hidden = true; draw(1); Promise.all([alertas.confere(), acesso.biometria()]).then(alertas.sugere).then(() => { if (V.s == 'home' && !$('#dlg').open) draw(); }); const q = new URLSearchParams(location.search); abreEvento(q.get('evento'), q.get('tela')); } catch (e) { app.innerHTML = '<div class="cg"><p>Não foi possível carregar.</p><button class="btn p" data-a="tentar">Tentar de novo</button></div>'; console.error(e); }
}
// Toque no alerta: abre direto o evento.
function abreEvento(id, tela) { if (location.search) history.replaceState(null, '', location.pathname); if (id && eu && ev(id)) return A.ir({ s: 'ev', id }); if (eu && /^(aniv|conta)$/.test(tela)) return A.ir({ s: tela }); }
navigator.serviceWorker?.addEventListener('message', (e) => { if ((e.data?.evento || e.data?.tela) && eu && !$('#dlg').open) faz(async () => { V = { m: 'irmao', s: 'home' }; await recarrega(); abreEvento(e.data.evento, e.data.tela); }); });
A.instalar = convidaInstalar;
A.site = () => { window.open(SITE, '_blank', 'noopener'); };
A.tentar = () => location.reload();
$('#gav').addEventListener('click', (e) => { if (e.target.id == 'gav') menu(); });
document.addEventListener('keydown', (e) => { if (e.key == 'Escape' && !$('#gav').hidden) { menu(); $('#bmenu').focus(); } });
const C = { async rec(el) { V.rec = null; const f = el.files[0], p = $('#recp'); p.innerHTML = f ? '<p>Abrindo o convite...</p>' : ''; if (!f) return; try { const { b, paginas } = await lerConvite(f); V.rec = b; const u = URL.createObjectURL(b); p.innerHTML = `<img alt="Convite escolhido" src="${u}" style="max-width:220px;max-height:280px;border-radius:10px">`; if (paginas > 1) toast(`O PDF tem ${paginas} páginas. Será usada a primeira.`); } catch (e) { p.innerHTML = ''; el.value = ''; throw e; } }, sess(el) { const g = $('#gmin').value; $('#gmin').innerHTML = opt(quem(el.value), g == 'publica' ? 'Aprendiz' : g); ajusta(); }, gmin: ajusta, aga: ajusta };
const X = { db, login, $, esc, R, num, hoje, mais, D, DL, H, n2, GR, BG, opt, I, linhas, toast, ask, rpc, ok, pe, ev, nm, parts, minha, voltar, recarrega, draw, faz, vm, cargo, sessao, TIPOS_SESSAO, CAMARA, abaixo, cota, saida, preco, ehAdm, pode, texto, A, mini: [], rod: [], evento: [], config: [], get T() { return T; }, get V() { return V; }, set V(v) { V = v; }, get eu() { return eu; } };
let alertas, acesso, tablet;
for (const m of [modGestao, modFinancas, modContas, modCaixa, modContatos, modAgenda, modEnquete, modVida, modIntersticio, modAniver, modLoja, modChamada, modTablet, modMensagens, modPermissoes, modTrabalhos, modLegislacao, modAlertas, modAcesso]) { const x = m(X); if (x.enq) X.enq = x.enq; if (x.datas) X.datas = x.datas; if (x.confere) alertas = x; if (x.biometria) acesso = x; if (x.ativo) tablet = x; Object.assign(IR, x.IR); Object.assign(AD, x.AD); Object.assign(A, x.A); Object.assign(F, x.F); Object.assign(C, x.C); Object.assign(CAR, x.CAR); Object.assign(PAI, x.PAI); Object.assign(ARTES, x.ARTES); }
let usuario;
db.auth.onAuthStateChange((x, s) => { const u = s?.user?.id || null; if (u === usuario) return; usuario = u; setTimeout(() => entrar(s), 0); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(console.error);
matchMedia('(prefers-color-scheme:dark)').addEventListener?.('change', () => { if (eu && tema() == 'auto') repinta(); });
