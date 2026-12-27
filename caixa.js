// Caixa do Ágape: extrato da conta bancária, com saldo inicial, depósitos, pagamentos e conferência com o banco.
export function modCaixa(X) {
  const { db, $, esc, R, num, hoje, I, opt, toast, ask, rpc, ok, pe, voltar, recarrega, faz } = X;
  const DA = (d) => d.split('-').reverse().join('/'), soma = (l) => Math.round(l.reduce((a, x) => a + +x.valor, 0) * 100) / 100, CAT = { refeicoes: 'Ágape', geladeira: 'Geladeira', outros: 'Outros' };
  const mesN = (k) => new Date(k + '-15T12:00').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  const ler = async () => {
    const l = []; for (let i = 0; ; i += 1000) { const p = ok(await db.from('caixa').select('*').order('data').order('criado_em').order('id').range(i, i + 999)); l.push(...p); if (p.length < 1000) break; }
    X.T.caixa = l; X.T.cxc = ok(await db.from('caixa_conferencias').select('*').order('criado_em', { ascending: false }).limit(12));
  };
  const ini = () => X.T.caixa.find((x) => x.categoria == 'saldo');
  // Um Pix que quita mais de um item vira uma linha só no extrato. O saldo inicial abre o dia.
  const grupos = () => { const m = new Map(); for (const x of X.T.caixa) { if (x.categoria == 'saldo') continue; const g = m.get(x.grupo); if (g) { g.l.push(x); g.valor = soma(g.l); } else m.set(x.grupo, { id: x.grupo, data: x.data, l: [x], valor: +x.valor }); } let s = +(ini()?.valor || 0); return [...m.values()].map((g) => ({ ...g, saldo: (s = Math.round((s + g.valor) * 100) / 100) })); };
  const quem = (x) => (x.irmao_id ? 'Ir∴ ' + (pe(x.irmao_id)?.nome || '') : x.terceiro || ''), titulo = (g) => quem(g.l[0]) || g.l[0].descricao, sub = (g) => (quem(g.l[0]) ? [...new Set(g.l.map((x) => x.descricao))].join(' + ') : '');
  const valor = (v) => `<b class="v ${v < 0 ? 'bad' : 'ok'}">${v < 0 ? '−' : '+'} ${R(Math.abs(v))}</b>`;
  const linha = (g) => `<button class="cx" data-a="ir" data-s="cxd" data-id="${g.id}"><span class="cxt"><b>${esc(titulo(g))}</b><span class="sm mut">${esc(sub(g))}</span><span class="sm mut">${DA(g.data)}${g.l[0].conferido_em ? ' · <span class="ok">Conferido</span>' : ''}</span></span><span class="cxv">${valor(g.valor)}<span class="sm mut">Saldo ${R(g.saldo)}</span></span></button>`;
  const acao = async (msg, fn, p, s = 'caixa') => { await rpc(fn, p); X.V = { m: 'adm', s, mes: X.V.mes }; await recarrega(1); toast(msg); };
  const data = (id, v) => `<label for="${id}">Data no extrato do banco</label><input id="${id}" type="date" required max="${hoje()}"${ini() ? ` min="${ini().data}"` : ''} value="${v || hoje()}">`;
  return {
    PAI: { cxnovo: 'caixa', cxd: 'caixa', cxconf: 'caixa', cxsaldo: 'caixa' }, CAR: { caixa: ler, cxnovo: ler, cxd: ler, cxconf: ler, cxsaldo: ler },
    AD: {
      caixa() {
        const s0 = ini(), g = grupos(), h = hoje().slice(0, 7); if (!s0) return `<h1>Caixa do Ágape</h1><p>Comece pelo saldo da conta do Ágape em uma data. Depois, lance os depósitos e os pagamentos a partir dela.</p><button class="btn p w" data-a="ir" data-s="cxsaldo">Informar saldo inicial</button>${g.length ? `<h2>Já lançados</h2>${g.slice().reverse().map(linha).join('')}` : ''}`;
        const ms = [...new Set([s0.data.slice(0, 7), ...g.map((x) => x.data.slice(0, 7)), h])].sort().reverse(), m = ms.includes(X.V.mes) ? X.V.mes : h, l = g.filter((x) => x.data.slice(0, 7) == m), antes = g.filter((x) => x.data.slice(0, 7) < m).pop(), abre = antes ? antes.saldo : +s0.valor, fim = l.length ? l.at(-1).saldo : abre, ent = soma(l.filter((x) => x.valor > 0)), sai = soma(l.filter((x) => x.valor < 0)), pend = g.filter((x) => !x.l[0].conferido_em).length;
        return `<h1>Caixa do Ágape</h1><p class="mut">Saldo hoje</p><p class="big${(g.at(-1)?.saldo ?? +s0.valor) < 0 ? ' bad' : ''}">${R(g.at(-1)?.saldo ?? s0.valor)}</p>
        <div class="rowb"><button class="btn p" data-a="ir" data-s="cxnovo" data-k="deposito">${I('mais')}Depósito</button><button class="btn p" data-a="ir" data-s="cxnovo" data-k="pagamento">${I('menos')}Pagamento</button></div>
        <div class="rowb"><button class="btn" data-a="ir" data-s="cxconf">Conferir com o banco${pend ? ` (${pend})` : ''}</button><button class="btn" data-a="ir" data-s="cxsaldo">Saldo inicial</button></div>
        <label for="cxm">Extrato de</label><select id="cxm" data-c="cxmes">${opt(ms.map((k) => [k, mesN(k)]), m)}</select>
        <div class="kp"><div><b class="ok">${R(ent)}</b>entradas</div><div><b class="bad">${R(-sai || 0)}</b>saídas</div><div><b>${R(fim)}</b>saldo final</div></div>
        ${l.slice().reverse().map(linha).join('') || '<p>Nenhum lançamento neste mês.</p>'}<div class="li"><span>${s0.data.slice(0, 7) == m ? `Saldo inicial em ${DA(s0.data)}` : 'Saldo do mês anterior'}</span><b class="v">${R(abre)}</b></div>`;
      },
      cxsaldo() { const s = ini(); return `${voltar('caixa')}<h1>Saldo inicial</h1><p>Informe o saldo que a conta do Ágape tinha no banco no início do dia escolhido. Os lançamentos contam a partir dessa data.</p><form data-f="cxsaldo"><label for="csd">Data</label><input id="csd" type="date" required max="${hoje()}" value="${s?.data || hoje()}"><label for="csv">Saldo</label><input id="csv" inputmode="decimal" required value="${s ? String((+s.valor).toFixed(2)).replace('.', ',') : ''}"><button class="btn p w">Salvar saldo inicial</button></form>`; },
      cxnovo() {
        const dep = X.V.k != 'pagamento', at = X.T.irmaos.filter((i) => i.ativo), ev = X.T.eventos.filter((e) => e.tem_agape && /aberto|fechado/.test(e.status));
        return `${voltar('caixa')}<h1>${dep ? 'Depósito recebido' : 'Pagamento feito'}</h1><form data-f="cxnovo">${data('cnd', X.V.dt)}<label for="cnq">${dep ? 'Quem depositou' : 'Para quem'}</label><select id="cnq" data-c="cxquem" required>${opt([['', 'Escolha'], ['x', dep ? 'Outra pessoa ou empresa' : 'Estabelecimento ou outra pessoa'], ...at.map((i) => [i.id, 'Ir∴ ' + i.nome])])}</select><div id="cnt" hidden><label for="cnn">Nome</label><input id="cnn" maxlength="120" placeholder="${dep ? 'Nome de quem depositou' : 'Mercado, açougue, padaria'}"></div><div id="cnp"></div>
        <label for="cnv">Valor</label><input id="cnv" inputmode="decimal" required placeholder="0,00">${dep ? '' : `<label for="cne">Despesa de um ágape</label><select id="cne">${opt([['', 'Não'], ...ev.map((e) => [e.id, `${DA(e.data)}, ${e.nome}`])])}</select>`}<label for="cnc">Refere-se a</label><select id="cnc">${opt(Object.entries(CAT), 'refeicoes')}</select><label for="cns">${dep ? 'Observação (opcional)' : 'O que foi pago'}</label><input id="cns" maxlength="120"${dep ? '' : ' required placeholder="Carnes, bebidas, reembolso de compras"'}>
        <label class="chk"><input type="checkbox" id="cno"${X.V.outro ? ' checked' : ''}>Lançar outro em seguida</label><button class="btn p w">Salvar ${dep ? 'depósito' : 'pagamento'}</button></form><p class="sm mut">${dep ? 'Se você já deu baixa neste Pix em outra tela, ele já está no extrato. Não lance de novo.' : 'Despesas lançadas no ágape e compras lançadas em Repor já estão no extrato. Não lance de novo.'}</p>`;
      },
      cxd() {
        const g = grupos().find((x) => x.id == X.V.id); if (!g) return voltar('caixa') + '<p>Lançamento não encontrado.</p>'; const x = g.l[0], c = x.conferido_em, sai = g.l.every((y) => y.manual || y.fatura_id || y.participacao_id), quita = g.l.some((y) => y.fatura_id || y.participacao_id);
        return `${voltar('caixa')}<h1>${g.valor < 0 ? 'Pagamento' : 'Depósito'}</h1><p class="big ${g.valor < 0 ? 'bad' : 'ok'}">${R(Math.abs(g.valor))}</p><p><b>${esc(quem(x))}</b><br>${DA(g.data)}</p>${g.l.map((y) => `<div class="li"><div>${esc(y.descricao)}<br><span class="sm mut">${CAT[y.categoria]}</span></div><b class="v">${R(Math.abs(y.valor))}</b></div>`).join('')}
        <label class="chk" style="margin-top:14px"><input type="checkbox" data-c="cxok" data-id="${g.id}"${c ? ' checked' : ''}>Conferido com o extrato do banco</label>${c ? '<p class="mut">Para corrigir ou excluir, desmarque a conferência.</p>' : `<form data-f="cxdata">${data('cdd', g.data)}<button class="btn w">Salvar data</button></form>${sai ? `<button class="btn d w" data-a="cxexclui" data-id="${g.id}" data-k="${quita ? 1 : ''}">Excluir lançamento</button>` : '<p class="mut">Este lançamento veio de outra tela e não pode ser excluído aqui.</p>'}`}`;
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
        await rpc('lancar_caixa', { p_tipo: k, p_data: dt, p_valor: v, p_irmao: q == 'x' ? null : q, p_terceiro: q == 'x' ? $('#cnn').value.trim() : null, p_descricao: $('#cns').value.trim() || null, p_categoria: $('#cnc').value, p_evento: $('#cne')?.value || null, p_itens: [...document.querySelectorAll('.cni:checked')].map((c) => ({ tipo: c.dataset.t, id: c.value })) });
        X.V = outro ? { m: 'adm', s: 'cxnovo', k, dt, outro } : { m: 'adm', s: 'caixa', mes: dt.slice(0, 7) }; await recarrega(1); toast(k == 'deposito' ? 'Depósito lançado.' : 'Pagamento lançado.');
      },
      async cxdata() { const d = $('#cdd').value; await rpc('mudar_data_caixa', { p_grupo: X.V.id, p_data: d }); X.V = { m: 'adm', s: 'caixa', mes: d.slice(0, 7) }; await recarrega(1); toast('Data salva.'); },
      async cxconf() { const d = $('#ccd').value, r = await rpc('conferir_saldo', { p_data: d, p_saldo: num($('#ccv').value) }); X.V = { m: 'adm', s: 'cxconf', dt: d, dif: +r }; await recarrega(1); },
    },
    A: { cxexclui(b) { ask(b.k ? 'Excluir este depósito? O que ele quitou volta a ficar em aberto.' : 'Excluir este lançamento?', 'Excluir', () => faz(() => acao('Lançamento excluído.', 'excluir_caixa', { p_grupo: b.id }))); } },
    C: {
      cxmes(el) { X.V.mes = el.value; X.draw(); },
      async cxok(el) { try { await rpc('conferir_caixa', { p_grupo: el.dataset.id, p_sim: el.checked }); } catch (e) { el.checked = !el.checked; throw e; } await recarrega(); },
      // Depósito de irmão: mostra o que ele deve, para dar baixa com o mesmo Pix.
      async cxquem(el) {
        const q = el.value, p = $('#cnp'); $('#cnt').hidden = q != 'x'; p.innerHTML = ''; if (!q || q == 'x' || X.V.k == 'pagamento') return; const l = await rpc('pendencias', { p_irmao: q }); if ($('#cnq')?.value != q) return;
        p.innerHTML = l.length ? `<label>Este Pix paga</label>${l.map((x) => `<label class="chk"><input type="checkbox" class="cni" data-c="cxitem" data-t="${x.tipo}" data-v="${x.valor}" value="${x.id}">${esc(x.titulo)}: ${R(x.valor)}</label>`).join('')}<p class="sm mut">O que você marcar fica como pago.</p>` : '<p class="sm mut">Este irmão não tem valor em aberto.</p>';
      },
      cxitem() { const t = [...document.querySelectorAll('.cni:checked')].reduce((a, c) => a + +c.dataset.v, 0); if (t) $('#cnv').value = t.toFixed(2).replace('.', ','); },
    },
  };
}
