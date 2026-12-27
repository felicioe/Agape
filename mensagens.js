// Mensagens dos alertas do celular: o administrador edita título e texto, vê como fica e manda um teste para si.
export function modMensagens(X) {
  const { db, $, esc, ok, rpc, I, ask, toast, faz, voltar, recarrega } = X;
  const GRUPOS = [['Para o aniversariante', 'Vai só para o irmão, às 9h, no dia dele.', { aniversario: 'Aniversário', casamento: 'Aniversário de casamento', iniciacao: 'Aniversário de iniciação', assinatura: 'Frase final das três mensagens' }],
    ['Para os demais irmãos', 'Vai para todos, às 9h, quando há alguma data no dia.', { lembrete: 'Lembrete para parabenizar' }],
    ['Listas de presença', 'Vai para quem ainda não respondeu.', { abertura: 'Lista aberta', prazo: 'Véspera do prazo' }],
    ['Geladeira', 'Vai para quem entrou na divisão de uma garrafa.', { divisao: 'Bebida dividida' }]];
  const NOME = Object.assign({}, ...GRUPOS.map((g) => g[2])), CAMPO = { irmao: ['Nome do irmão', 'Ir∴ João'], anos: ['Quantos anos', '10 anos'], datas: ['Quem faz aniversário', 'Ir∴ João da Silva; cunhada Maria (Ir∴ Pedro Souza)'], evento: ['Nome do evento', 'Sessão e ágape'], data: ['Data do evento', '18/03'], prazo: ['Prazo', '16/03'], quem: ['Quem dividiu', 'Ir∴ João da Silva'], bebida: ['Bebida', 'Refrigerante 2 L'], valor: ['Parte de cada um', 'R$ 5,00'] };
  const msg = (k) => (X.T.msgs || []).find((m) => m.chave == k), troca = (t) => String(t || '').replace(/\{([a-z]+)\}/g, (a, k) => CAMPO[k]?.[1] ?? a);
  const previa = (k, ti, tx) => { const fim = /^(aniversario|casamento|iniciacao)$/.test(k) ? msg('assinatura')?.texto : ''; return `<div class="pus"><img alt="" src="img/icone-192.png"><div><b>${esc(troca(ti) || 'Ágapes 204')}</b><span>${esc([troca(tx), fim].filter(Boolean).join(' '))}</span></div></div>`; };
  const muda = (m) => m.texto != m.padrao_texto || m.titulo != m.padrao_titulo, mostra = () => { $('#mpv').innerHTML = previa(X.V.id, $('#mti')?.value, $('#mtx').value); $('#mct').textContent = `${$('#mtx').value.length} de 300 letras`; };
  let foco; // último campo tocado, onde entra o botão {campo}
  document.addEventListener('focusin', (e) => { if (/^(mti|mtx)$/.test(e.target.id)) foco = e.target.id; });
  document.addEventListener('input', (e) => { if (/^(mti|mtx)$/.test(e.target.id)) mostra(); });
  const ler = async () => { X.T.msgs = ok(await db.from('mensagens_push').select('*').order('ordem')); };
  return {
    PAI: { msged: 'mensagens' }, CAR: { mensagens: ler, msged: ler },
    AD: {
      mensagens: () => `<h1>Mensagens dos alertas</h1><p>Toque em uma mensagem para mudar o texto. O nome abaixo é só um exemplo.</p>${GRUPOS.map(([t, s, l]) => `<h2>${t}</h2><p class="sm mut">${s}</p>${Object.keys(l).map((k) => { const m = msg(k); return m ? `<button class="msg" data-a="ir" data-s="msged" data-id="${k}"><span class="msgt"><b>${l[k]}</b>${muda(m) ? '<span class="tag y">Editada</span>' : ''}${I('caneta')}</span>${k == 'assinatura' ? `<span class="mut">${esc(m.texto) || 'Sem frase final'}</span>` : previa(k, m.titulo, m.texto)}</button>` : ''; }).join('')}`).join('')}`,
      msged() {
        const k = X.V.id, m = msg(k); if (!m) return voltar('mensagens') + '<p>Mensagem não encontrada.</p>'; foco = 'mtx';
        return `${voltar('mensagens')}<h1>${NOME[k]}</h1><form data-f="mensagem">${m.padrao_titulo == null ? '' : `<label for="mti">Título</label><input id="mti" maxlength="80" required value="${esc(m.titulo)}">`}<label for="mtx">Mensagem</label><textarea id="mtx" rows="4" maxlength="300"${k == 'assinatura' ? '' : ' required'}>${esc(m.texto)}</textarea><p class="sm mut" id="mct">${m.texto.length} de 300 letras</p>
        ${m.variaveis.length ? `<p class="sm">O app troca o que está entre chaves pelo dado certo. Toque para incluir:</p><div class="rowb">${m.variaveis.map((v) => `<button type="button" class="btn s" data-a="msgcampo" data-k="${v}">${CAMPO[v][0]} {${v}}</button>`).join('')}</div>` : ''}
        ${k == 'assinatura' ? '<p class="sm mut">Aparece no fim das mensagens de aniversário, casamento e iniciação. Deixe em branco para não usar.</p>' : `<h2>Como fica no celular</h2><div id="mpv">${previa(k, m.titulo, m.texto)}</div>`}<button class="btn p w">Salvar mensagem</button></form>
        ${k == 'assinatura' ? '' : '<button class="btn w" data-a="msgteste">Enviar um teste para mim</button><p class="sm mut">O teste usa o texto já salvo e chega só no seu celular.</p>'}${muda(m) ? '<button class="btn w" data-a="msgpadrao">Voltar ao texto original</button>' : ''}`;
      },
    },
    F: { async mensagem() { const k = X.V.id; await rpc('salvar_mensagem', { p_chave: k, p_titulo: $('#mti')?.value ?? null, p_texto: $('#mtx').value }); await recarrega(); toast('Mensagem salva. Vale para os próximos alertas.'); } },
    A: {
      msgcampo(b) { const c = $('#' + foco) || $('#mtx'), t = `{${b.k}}`; c.setRangeText(t, c.selectionStart, c.selectionEnd, 'end'); c.focus(); mostra(); },
      async msgteste() { await rpc('testar_mensagem', { p_chave: X.V.id }); toast('Teste enviado. Ele chega em alguns segundos.'); },
      msgpadrao() { ask('Voltar ao texto original desta mensagem?', 'Voltar ao original', () => faz(async () => { await rpc('salvar_mensagem', { p_chave: X.V.id, p_titulo: null, p_texto: null }); await recarrega(); toast('Texto original de volta.'); })); },
    },
  };
}
