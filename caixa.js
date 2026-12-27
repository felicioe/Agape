// Caixa do Ágape: extrato da conta bancária, com saldo inicial, depósitos, pagamentos e conferência com o banco.
import { lerOFX } from './ofx.js';
export function modCaixa(X) {
  const { db, $, esc, R, num, hoje, I, opt, toast, ask, rpc, ok, pe, voltar, recarrega, faz } = X;
  const DA = (d) => d.split('-').reverse().join('/'), soma = (l) => Math.round(l.reduce((a, x) => a + +x.valor, 0) * 100) / 100, CAT = { refeicoes: 'Ágape', geladeira: 'Geladeira', outros: 'Outros' };
  const mesN = (k) => new Date(k + '-15T12:00').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  const ler = async () => {
    const l = []; for (let i = 0; ; i += 1000) { const p = ok(await db.from('caixa').select('*').order('data').order('criado_em').order('id').range(i, i + 999)); l.push(...p); if (p.length < 1000) break; }
    X.T.caixa = l; X.T.cxc = ok(await db.from('caixa_conferencias').select('*').order('criado_em', { ascending: false }).limit(12));
    X.T.cxe = ok(await db.from('caixa_extrato').select('*').is('grupo', null).order('data').order('criado_em').limit(1000));
  };
  // Sugestões para uma linha do extrato: primeiro o que já está no Caixa, depois o que algum irmão deve.
  const sem = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), dias = (a, b) => Math.abs(Date.parse(a) - Date.parse(b)) / 864e5;
  const cita = (desc, nome) => { const d = new Set(sem(desc).split(/[^a-z]+/)), p = sem(nome).split(/[^a-z]+/).filter((x) => x.length > 2); return p.length > 1 && d.has(p[0]) && p.slice(1).some((x) => d.has(x)); };
  const sugere = (x) => {
    const lig = grupos().filter((g) => g.valor == +x.valor && !g.l.some((y) => X.T.cxl.has(y.grupo)) && dias(g.data, x.data) <= 7).sort((a, b) => dias(a.data, x.data) - dias(b.data, x.data)).slice(0, 2).map((g) => ({ g }));
    const deve = x.valor > 0 ? X.T.pds.filter((p) => +p.valor == +x.valor).map((p) => ({ p, c: cita(x.descricao, pe(p.irmao_id)?.nome || '') })).sort((a, b) => b.c - a.c) : [], certo = deve.filter((d) => d.c);
    return [...lig, ...(certo.length ? certo : deve).slice(0, 3)];
  };
  const quemCita = (x) => X.T.irmaos.find((i) => i.ativo && cita(x.descricao, i.nome))?.id;
  const lerExt = async () => { await ler(); const [p, l] = await Promise.all([rpc('pendencias_todas'), db.from('caixa_extrato').select('grupo').not('grupo', 'is', null).limit(5000)]); X.T.pds = p; X.T.cxl = new Set(ok(l).map((y) => y.grupo)); };
  const ini = () => X.T.caixa.find((x) => x.categoria == 'saldo');
  // Um Pix que quita mais de um item vira uma linha só no extrato. O saldo inicial abre o dia.
  const grupos = () => { const m = new Map(); for (const x of X.T.caixa) { if (x.categoria == 'saldo') continue; const g = m.get(x.grupo); if (g) { g.l.push(x); g.valor = soma(g.l); } else m.set(x.grupo, { id: x.grupo, data: x.data, l: [x], valor: +x.valor }); } let s = +(ini()?.valor || 0); return [...m.values()].map((g) => ({ ...g, saldo: (s = Math.round((s + g.valor) * 100) / 100) })); };
  const quem = (x) => (x.irmao_id ? 'Ir∴ ' + (pe(x.irmao_id)?.nome || '') : x.terceiro || ''), titulo = (g) => quem(g.l[0]) || g.l[0].descricao, sub = (g) => (quem(g.l[0]) ? [...new Set(g.l.map((x) => x.descricao))].join(' + ') : '');
  const valor = (v) => `<b class="v ${v < 0 ? 'bad' : 'ok'}">${v < 0 ? '−' : '+'} ${R(Math.abs(v))}</b>`;
  const linha = (g) => `<button class="cx" data-a="ir" data-s="cxd" data-id="${g.id}"><span class="cxt"><b>${esc(titulo(g))}</b><span class="sm mut">${esc(sub(g))}</span><span class="sm mut">${DA(g.data)}${g.l[0].conferido_em ? ' · <span class="ok">Conferido</span>' : ''}</span></span><span class="cxv">${valor(g.valor)}<span class="sm mut">Saldo ${R(g.saldo)}</span></span></button>`;
  const acao = async (msg, fn, p, s = 'caixa') => { await rpc(fn, p); X.V = { m: 'adm', s, mes: X.V.mes }; await recarrega(1); toast(msg); };
  const data = (id, v) => `<label for="${id}">Data no extrato do banco</label><input id="${id}" type="date" required max="${hoje()}"${ini() ? ` min="${ini().data}"` : ''} value="${v || hoje()}">`;
  return {
    PAI: { cxnovo: 'caixa', cxd: 'caixa', cxconf: 'caixa', cxsaldo: 'caixa', cxext: 'caixa', cxpdf: 'caixa' }, CAR: { cxext: lerExt, caixa: ler, cxnovo: ler, cxd: ler, cxconf: ler, cxsaldo: ler },
    AD: {
      caixa() {
        const s0 = ini(), g = grupos(), h = hoje().slice(0, 7); if (!s0) return `<h1>Caixa do Ágape</h1><p>Comece pelo saldo da conta do Ágape em uma data. Depois, lance os depósitos e os pagamentos a partir dela.</p><button class="btn p w" data-a="ir" data-s="cxsaldo">Informar saldo inicial</button>${g.length ? `<h2>Já lançados</h2>${g.slice().reverse().map(linha).join('')}` : ''}`;
        const ms = [...new Set([s0.data.slice(0, 7), ...g.map((x) => x.data.slice(0, 7)), h])].sort().reverse(), m = ms.includes(X.V.mes) ? X.V.mes : h, l = g.filter((x) => x.data.slice(0, 7) == m), antes = g.filter((x) => x.data.slice(0, 7) < m).pop(), abre = antes ? antes.saldo : +s0.valor, fim = l.length ? l.at(-1).saldo : abre, ent = soma(l.filter((x) => x.valor > 0)), sai = soma(l.filter((x) => x.valor < 0)), pend = g.filter((x) => !x.l[0].conferido_em).length;
        return `<h1>Caixa do Ágape</h1><p class="mut">Saldo hoje</p><p class="big${(g.at(-1)?.saldo ?? +s0.valor) < 0 ? ' bad' : ''}">${R(g.at(-1)?.saldo ?? s0.valor)}</p>
        <div class="rowb"><button class="btn p" data-a="ir" data-s="cxnovo" data-k="deposito">${I('mais')}Depósito</button><button class="btn p" data-a="ir" data-s="cxnovo" data-k="pagamento">${I('menos')}Pagamento</button></div>
        <div class="rowb"><button class="btn" data-a="ir" data-s="cxconf">Conferir com o banco${pend ? ` (${pend})` : ''}</button><button class="btn" data-a="ir" data-s="cxext">Extrato do banco${X.T.cxe.some((x) => !x.ignorado) ? ` (${X.T.cxe.filter((x) => !x.ignorado).length})` : ''}</button><button class="btn" data-a="ir" data-s="cxsaldo">Saldo inicial</button></div>
        <label for="cxm">Extrato de</label><select id="cxm" data-c="cxmes">${opt(ms.map((k) => [k, mesN(k)]), m)}</select>
        <div class="kp"><div><b class="ok">${R(ent)}</b>entradas</div><div><b class="bad">${R(-sai || 0)}</b>saídas</div><div><b>${R(fim)}</b>saldo final</div></div>
        ${l.slice().reverse().map(linha).join('') || '<p>Nenhum lançamento neste mês.</p>'}<div class="li"><span>${s0.data.slice(0, 7) == m ? `Saldo inicial em ${DA(s0.data)}` : 'Saldo do mês anterior'}</span><b class="v">${R(abre)}</b></div><button class="btn w" data-a="cxpdf">Extrato do mês em PDF</button>`;
      },
      cxpdf: () => `${voltar('caixa')}<h1>Extrato do mês</h1><p>${mesN(X.V.mes)}</p>${X.botoesPDF()}<p class="sm mut">O PDF traz os nomes de quem depositou e recebeu. Pense nisso antes de enviar ao grupo.</p>`,
      cxsaldo() { const s = ini(); return `${voltar('caixa')}<h1>Saldo inicial</h1><p>Informe o saldo que a conta do Ágape tinha no banco no início do dia escolhido. Os lançamentos contam a partir dessa data.</p><form data-f="cxsaldo"><label for="csd">Data</label><input id="csd" type="date" required max="${hoje()}" value="${s?.data || hoje()}"><label for="csv">Saldo</label><input id="csv" inputmode="decimal" required value="${s ? String((+s.valor).toFixed(2)).replace('.', ',') : ''}"><button class="btn p w">Salvar saldo inicial</button></form>`; },
      cxnovo() {
        const xe = X.V.ext && X.T.cxe.find((x) => x.id == X.V.ext), dep = X.V.k != 'pagamento', at = X.T.irmaos.filter((i) => i.ativo), ev = X.T.eventos.filter((e) => e.tem_agape && /aberto|fechado/.test(e.status));
        return `${voltar(xe ? 'cxext' : 'caixa')}<h1>${dep ? 'Depósito recebido' : 'Pagamento feito'}</h1>${xe ? `<p class="note" style="font-size:1rem">Do extrato: <b>${esc(xe.descricao)}</b></p>` : ''}<form data-f="cxnovo">${data('cnd', X.V.dt)}<label for="cnq">${dep ? 'Quem depositou' : 'Para quem'}</label><select id="cnq" data-c="cxquem" required>${opt([['', 'Escolha'], ['x', dep ? 'Outra pessoa ou empresa' : 'Estabelecimento ou outra pessoa'], ...at.map((i) => [i.id, 'Ir∴ ' + i.nome])])}</select><div id="cnt" hidden><label for="cnn">Nome</label><input id="cnn" maxlength="120" placeholder="${dep ? 'Nome de quem depositou' : 'Mercado, açougue, padaria'}"></div><div id="cnp"></div>
        <label for="cnv">Valor</label><input id="cnv" inputmode="decimal" required placeholder="0,00">${dep ? '' : `<label for="cne">Despesa de um ágape</label><select id="cne">${opt([['', 'Não'], ...ev.map((e) => [e.id, `${DA(e.data)}, ${e.nome}`])])}</select>`}<label for="cnc">Refere-se a</label><select id="cnc">${opt(Object.entries(CAT), 'refeicoes')}</select><label for="cns">${dep ? 'Observação (opcional)' : 'O que foi pago'}</label><input id="cns" maxlength="120"${dep ? '' : ' required placeholder="Carnes, bebidas, reembolso de compras"'}>
        <label class="chk"${xe ? ' hidden' : ''}><input type="checkbox" id="cno"${X.V.outro ? ' checked' : ''}>Lançar outro em seguida</label><button class="btn p w">Salvar ${dep ? 'depósito' : 'pagamento'}</button></form><p class="sm mut">${dep ? 'Se você já deu baixa neste Pix em outra tela, ele já está no extrato. Não lance de novo.' : 'Despesas lançadas no ágape e compras lançadas em Repor já estão no extrato. Não lance de novo.'}</p>`;
      },
      cxd() {
        const g = grupos().find((x) => x.id == X.V.id); if (!g) return voltar('caixa') + '<p>Lançamento não encontrado.</p>'; const x = g.l[0], c = x.conferido_em, sai = g.l.every((y) => y.manual || y.fatura_id || y.participacao_id), quita = g.l.some((y) => y.fatura_id || y.participacao_id);
        return `${voltar('caixa')}<h1>${g.valor < 0 ? 'Pagamento' : 'Depósito'}</h1><p class="big ${g.valor < 0 ? 'bad' : 'ok'}">${R(Math.abs(g.valor))}</p><p><b>${esc(quem(x))}</b><br>${DA(g.data)}</p>${g.l.map((y) => `<div class="li"><div>${esc(y.descricao)}<br><span class="sm mut">${CAT[y.categoria]}</span></div><b class="v">${R(Math.abs(y.valor))}</b></div>`).join('')}
        <label class="chk" style="margin-top:14px"><input type="checkbox" data-c="cxok" data-id="${g.id}"${c ? ' checked' : ''}>Conferido com o extrato do banco</label>${c ? '<p class="mut">Para corrigir ou excluir, desmarque a conferência.</p>' : `<form data-f="cxdata">${data('cdd', g.data)}<button class="btn w">Salvar data</button></form>${sai ? `<button class="btn d w" data-a="cxexclui" data-id="${g.id}" data-k="${quita ? 1 : ''}">Excluir lançamento</button>` : '<p class="mut">Este lançamento veio de outra tela e não pode ser excluído aqui.</p>'}`}`;
      },
      cxext() {
        if (!ini()) return voltar('caixa') + '<p>Informe antes o saldo inicial.</p>'; const l = X.T.cxe.filter((x) => !x.ignorado), ig = X.T.cxe.filter((x) => x.ignorado), r = X.V.imp, dif = r?.saldo == null ? 0 : Math.round((r.saldo - soma(X.T.caixa.filter((x) => x.data <= r.ds)) - soma(l.filter((x) => x.data <= r.ds && !sugere(x).some((q) => q.g)))) * 100) / 100;
        const card = (x) => `<div class="cto"><div class="cl"><div><b>${esc(x.descricao)}</b><span class="sm mut" style="display:block">${DA(x.data)}</span></div>${valor(+x.valor)}</div>${sugere(x).map((q) => (q.g ? `<button class="btn p w" data-a="cxliga" data-id="${x.id}" data-k="${q.g.id}">Já lançado: ${esc(titulo(q.g))}, ${DA(q.g.data)}</button>` : `<button class="btn${q.c ? ' p' : ''} w" data-a="cxquita" data-id="${x.id}" data-k="${q.p.id}" data-i="${q.p.irmao_id}">Quitar: ${esc(q.p.titulo)}, Ir∴ ${esc(pe(q.p.irmao_id)?.nome)}</button>`)).join('')}<div class="rowb"><button class="btn s" data-a="cxabre" data-id="${x.id}">Lançar</button><button class="btn s" data-a="cxignora" data-id="${x.id}" data-k="1">Ignorar</button></div></div>`;
        return `${voltar('caixa')}<h1>Extrato do banco</h1><p>Baixe o extrato em OFX no aplicativo ou no site do banco e escolha o arquivo aqui. Pode repetir períodos: o que já entrou não duplica.</p><label for="ofx">Arquivo OFX</label><input id="ofx" type="file" accept=".ofx,.ofc,application/x-ofx,text/plain" data-c="cxofx">
        ${r ? `<p class="note" style="font-size:1rem"><b>${r.novos} ${r.novos == 1 ? 'linha nova' : 'linhas novas'}</b>${r.repetidos ? `, ${r.repetidos} já importadas` : ''}${r.antes ? `, ${r.antes} antes do saldo inicial` : ''}.${r.saldo == null ? '' : `<br>Saldo do banco em ${DA(r.ds)}: <b>${R(r.saldo)}</b>${dif ? `. Mesmo tratando tudo abaixo, sobra diferença de <b class="bad">${R(dif)}</b>.` : `. <b class="ok">${l.length ? 'Vai conferir quando você tratar as linhas abaixo.' : 'Confere com o app.'}</b>`}`}</p>` : ''}
        <h2>Falta tratar (${l.length})</h2>${l.length ? '<p class="mut">Ligue ao que já está lançado, quite o que o irmão deve ou lance como novo.</p>' : '<p class="ok"><b>Nada pendente.</b></p>'}${l.map(card).join('')}${ig.length ? `<h2>Ignoradas (${ig.length})</h2>${ig.map((x) => `<div class="li"><div>${esc(x.descricao)}<br><span class="sm mut">${DA(x.data)}, ${R(x.valor)}</span></div><button class="btn s" data-a="cxignora" data-id="${x.id}">Voltar</button></div>`).join('')}` : ''}`;
      },
      cxconf() {
        const g = grupos().filter((x) => !x.l[0].conferido_em), r = X.V.dif; if (!ini()) return voltar('caixa') + '<p>Informe antes o saldo inicial.</p>';
        return `${voltar('caixa')}<h1>Conferir com o banco</h1><form data-f="cxconf">${data('ccd', X.V.dt)}<label for="ccv">Saldo do banco no fim desse dia</label><input id="ccv" inputmode="decimal" required placeholder="0,00"><button class="btn p w">Comparar</button></form>${r == null ? '' : `<p class="note" style="font-size:1rem"><b class="${r ? 'bad' : 'ok'}">${r ? `Diferença de ${R(Math.abs(r))}` : 'O saldo confere.'}</b>${r ? `<br>${r > 0 ? 'O banco tem mais que o app. Procure um depósito não lançado.' : 'O banco tem menos que o app. Procure um pagamento não lançado.'}` : ''}</p>`}
        <h2>Falta conferir (${g.length})</h2>${g.length ? '<p class="mut">Marque o que você encontrou no extrato do banco.</p>' : '<p class="ok"><b>Tudo conferido.</b></p>'}${g.map((x) => `<label class="chk li"><input type="checkbox" style="flex:none" data-c="cxok" data-id="${x.id}"><span style="flex:1">${esc(titulo(x))}<br><span class="sm mut">${DA(x.data)}</span></span>${valor(x.valor)}</label>`).join('')}
        ${X.T.cxc.length ? `<h2>Últimas comparações</h2>${X.T.cxc.map((c) => { const d = Math.round((c.saldo_banco - c.saldo_app) * 100) / 100; return `<div class="li"><div>${DA(c.data)}<br><span class="sm mut">Banco ${R(c.saldo_banco)}, app ${R(c.saldo_app)}</span></div><span class="tag ${d ? 'r' : 'g'}">${d ? R(d) : 'Conferiu'}</span></div>`; }).join('')}` : ''}`;
      },
    },
    F: {
      async cxsaldo() { await acao('Saldo inicial salvo.', 'registrar_saldo_inicial', { p_valor: num($('#csv').value), p_data: $('#csd').value }); },
      async cxnovo() {
        const k = X.V.k == 'pagamento' ? 'pagamento' : 'deposito', q = $('#cnq').value, v = num($('#cnv').value), dt = $('#cnd').value, outro = $('#cno').checked; if (v <= 0) return toast('Informe o valor.'); if (q == 'x' && !$('#cnn').value.trim()) return toast('Informe o nome.');
        if (X.V.ext) { await rpc('lancar_extrato', { p_id: X.V.ext, p_irmao: q == 'x' ? null : q, p_terceiro: q == 'x' ? $('#cnn').value.trim() : null, p_descricao: $('#cns').value.trim() || null, p_categoria: $('#cnc').value, p_evento: $('#cne')?.value || null, p_itens: [...document.querySelectorAll('.cni:checked')].map((c) => ({ tipo: c.dataset.t, id: c.value })) }); X.V = { m: 'adm', s: 'cxext' }; await recarrega(1); return toast('Lançado e conferido.'); }
        await rpc('lancar_caixa', { p_tipo: k, p_data: dt, p_valor: v, p_irmao: q == 'x' ? null : q, p_terceiro: q == 'x' ? $('#cnn').value.trim() : null, p_descricao: $('#cns').value.trim() || null, p_categoria: $('#cnc').value, p_evento: $('#cne')?.value || null, p_itens: [...document.querySelectorAll('.cni:checked')].map((c) => ({ tipo: c.dataset.t, id: c.value })) });
        X.V = outro ? { m: 'adm', s: 'cxnovo', k, dt, outro } : { m: 'adm', s: 'caixa', mes: dt.slice(0, 7) }; await recarrega(1); toast(k == 'deposito' ? 'Depósito lançado.' : 'Pagamento lançado.');
      },
      async cxdata() { const d = $('#cdd').value; await rpc('mudar_data_caixa', { p_grupo: X.V.id, p_data: d }); X.V = { m: 'adm', s: 'caixa', mes: d.slice(0, 7) }; await recarrega(1); toast('Data salva.'); },
      async cxconf() { const d = $('#ccd').value, r = await rpc('conferir_saldo', { p_data: d, p_saldo: num($('#ccv').value) }); X.V = { m: 'adm', s: 'cxconf', dt: d, dif: +r }; await recarrega(1); },
    },
    A: {
      async cxpdf() { const m = $('#cxm').value, g = grupos(), antes = g.filter((x) => x.data.slice(0, 7) < m).pop(), l = g.filter((x) => x.data.slice(0, 7) == m), abre = antes ? antes.saldo : +ini().valor; await X.contasDoMes(mesN(m), m, abre, l.length ? l.at(-1).saldo : abre, l.map((x) => ({ data: x.data, valor: x.valor, t: titulo(x), sub: sub(x) }))); X.V = { m: 'adm', s: 'cxpdf', mes: m }; X.draw(1); },
      async cxliga(b) { await rpc('ligar_extrato', { p_id: b.id, p_grupo: b.k }); X.V.imp = null; await recarrega(); toast('Conferido com o extrato.'); },
      cxquita(b) { const x = X.T.cxe.find((y) => y.id == b.id), p = X.T.pds.find((y) => y.id == b.k && y.irmao_id == b.i); ask(`Dar baixa em ${p.titulo}, do Ir∴ ${pe(p.irmao_id).nome}?`, 'Dar baixa', () => faz(async () => { await rpc('lancar_extrato', { p_id: x.id, p_irmao: p.irmao_id, p_terceiro: null, p_descricao: null, p_categoria: p.tipo == 'fatura' ? 'geladeira' : 'refeicoes', p_evento: null, p_itens: [{ tipo: p.tipo, id: p.id }] }); X.V.imp = null; await recarrega(); toast('Baixa registrada e conferida.'); })); },
      async cxignora(b) { await rpc('ignorar_extrato', { p_id: b.id, p_sim: !!b.k }); await recarrega(); toast(b.k ? 'Linha ignorada.' : 'Linha de volta.'); },
      async cxabre(b) {
        const x = X.T.cxe.find((y) => y.id == b.id), q = quemCita(x); X.V = { m: 'adm', s: 'cxnovo', k: x.valor > 0 ? 'deposito' : 'pagamento', dt: x.data, ext: x.id }; await recarrega(1);
        $('#cnd').disabled = $('#cnv').disabled = true; $('#cnv').value = Math.abs(x.valor).toFixed(2).replace('.', ','); $('#cnq').value = q || 'x'; if (!q) $('#cnn').value = x.descricao.slice(0, 120); if (x.valor < 0) $('#cns').value = x.descricao.slice(0, 120); $('#cnq').dispatchEvent(new Event('change', { bubbles: true }));
      },
      cxexclui(b) { ask(b.k ? 'Excluir este depósito? O que ele quitou volta a ficar em aberto.' : 'Excluir este lançamento?', 'Excluir', () => faz(() => acao('Lançamento excluído.', 'excluir_caixa', { p_grupo: b.id }))); },
    },
    C: {
      cxmes(el) { X.V.mes = el.value; X.draw(); },
      async cxok(el) { try { await rpc('conferir_caixa', { p_grupo: el.dataset.id, p_sim: el.checked }); } catch (e) { el.checked = !el.checked; throw e; } await recarrega(); },
      // Depósito de irmão: mostra o que ele deve, para dar baixa com o mesmo Pix.
      async cxquem(el) {
        const q = el.value, p = $('#cnp'); $('#cnt').hidden = q != 'x'; p.innerHTML = ''; if (!q || q == 'x' || X.V.k == 'pagamento') return; const l = await rpc('pendencias', { p_irmao: q }); if ($('#cnq')?.value != q) return;
        p.innerHTML = l.length ? `<label>Este Pix paga</label>${l.map((x) => `<label class="chk"><input type="checkbox" class="cni" data-c="cxitem" data-t="${x.tipo}" data-v="${x.valor}" value="${x.id}">${esc(x.titulo)}: ${R(x.valor)}</label>`).join('')}<p class="sm mut">O que você marcar fica como pago.</p>` : '<p class="sm mut">Este irmão não tem valor em aberto.</p>';
      },
      async cxofx(el) {
        const f = el.files[0]; if (!f) return; let o; try { o = await lerOFX(f); } catch (e) { console.error(e); return toast('Este arquivo não parece ser um extrato OFX.'); } if (!o.itens.length) return toast('O extrato não tem lançamentos.');
        const r = await rpc('importar_extrato', { p_itens: o.itens }), d = o.dataSaldo > hoje() ? hoje() : o.dataSaldo; if (o.saldo != null && d && d >= ini().data) Object.assign(r, { saldo: o.saldo, ds: d }); X.V.imp = r; await recarrega(1);
      },
      cxitem() { if (X.V.ext) return; const t = [...document.querySelectorAll('.cni:checked')].reduce((a, c) => a + +c.dataset.v, 0); if (t) $('#cnv').value = t.toFixed(2).replace('.', ','); },
    },
  };
}
