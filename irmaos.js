// Cadastro e histórico de graus. Dados privados são consultados apenas na edição.
export function modIrmaos(X) {
  const { $, esc, opt, GR, pe, rpc, toast, recarrega, draw } = X;
  let ficha = null, filtro = '';
  const AD = {
    cadastroIrmaos() {
      const lista = X.T.irmaos.filter(i => (i.nome + ' ' + (i.grau || '')).toLocaleLowerCase('pt-BR').includes(filtro.toLocaleLowerCase('pt-BR')));
      return `<button class="btn" data-a="ir" data-s="acessos">Voltar a irmãos e acessos</button>
        <h1>Cadastro de irmãos</h1>
        <button class="btn p" data-a="ir" data-s="editarIrmao">Novo irmão</button>
        <form data-f="filtrarIrmaos"><label for="buscaIrmao">Buscar por nome ou grau</label>
        <input id="buscaIrmao" value="${esc(filtro)}"><button class="btn">Buscar</button></form>
        ${lista.map(i => `<div class="li"><div><b>Ir∴ ${esc(i.nome)}</b><br>
          <span class="mut">${esc(i.grau || 'Grau não informado')} · ${i.ativo ? 'Ativo' : 'Inativo'}</span></div>
          <button class="btn s" data-a="ir" data-s="editarIrmao" data-id="${esc(i.id)}">Editar</button></div>`).join('') || '<p>Nenhum irmão encontrado.</p>'}`;
    },
    editarIrmao() {
      const i = X.V.id ? ficha?.irmao : null;
      if (X.V.id && !i) return '<p>Carregando cadastro...</p>';
      const campo = (id, l, v, attrs = '') => `<label for="${id}">${l}</label><input id="${id}" value="${esc(v)}" ${attrs}>`;
      const hist = ficha?.historico || [];
      return `<button class="btn" data-a="ir" data-s="cadastroIrmaos">Voltar ao cadastro</button>
        <h1>${i ? 'Editar irmão' : 'Novo irmão'}</h1>
        <form data-f="salvarIrmao">
        ${campo('irNome', 'Nome completo', i?.nome, 'required maxlength="120"')}
        ${campo('irCim', 'CIM', ficha?.cim && i ? ficha.cim : '', 'required inputmode="numeric" maxlength="8" pattern="[0-9]{1,8}"')}
        <label for="irGrau">Grau atual</label><select id="irGrau" data-c="grauCadastro" required>${opt([['', 'Selecione'], ...GR.slice(0, 4).map(g => [g, g])], i?.grau || '')}</select>
        <label for="irDataGrau">Data de entrada no grau, se conhecida</label><input id="irDataGrau" type="date" max="${esc(X.hoje())}" value="${esc(i ? ficha?.grau_desde : '')}">
        <label class="chk"><input id="irFiliado" type="checkbox"${i?.filiado ? ' checked' : ''}>Filiado à Loja</label>
        <label class="chk"><input id="irAtivo" type="checkbox"${!i || i.ativo ? ' checked' : ''}>Ativo</label>
        <div class="g2">${campo('irDia', 'Dia do aniversário', i?.aniv_dia, 'type="number" min="1" max="31"')}${campo('irMes', 'Mês do aniversário', i?.aniv_mes, 'type="number" min="1" max="12"')}</div>
        <p class="mut">Os cargos e permissões de gestão continuam sendo definidos em Gestões.</p>
        <button class="btn p w">Salvar cadastro</button></form>
        ${i ? `<h2>Histórico de grau</h2>${hist.map(h => `<div class="li"><div><b>${h.anterior === h.atual ? 'Data do grau atualizada' : esc(h.anterior || 'Cadastro') + ' para ' + esc(h.atual)}</b><br><span class="sm mut">${esc(new Date(h.quando).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }))} · ${esc(pe(h.ator)?.nome || 'Sistema')}${h.data_efetiva ? ' · Grau desde ' + esc(h.data_efetiva.split('-').reverse().join('/')) : ''}</span></div></div>`).join('') || '<p>Sem alterações registradas desde a implantação do histórico.</p>'}` : ''}`;
    }
  };
  const CAR = {
    async editarIrmao() {
      ficha = null;
      if (X.V.id) ficha = await rpc('ficha_irmao', { p_id: X.V.id });
    }
  };
  const F = {
    async filtrarIrmaos() { filtro = $('#buscaIrmao').value.trim(); draw(); },
    async salvarIrmao() {
      const val = id => $(id).value.trim();
      const id = X.V.id, dados = {
        p_id: id || null, p_nome: val('#irNome'), p_cim: val('#irCim'), p_grau: val('#irGrau'),
        p_filiado: $('#irFiliado').checked, p_ativo: $('#irAtivo').checked,
        p_dia: val('#irDia') ? Number(val('#irDia')) : null,
        p_mes: val('#irMes') ? Number(val('#irMes')) : null, p_data_grau: val('#irDataGrau') || null
      };
      const salvar = async () => {
        await rpc('gravar_irmao', dados);
        ficha = null; X.V = { m: 'adm', s: 'cadastroIrmaos' };
        await recarrega(1); toast('Cadastro salvo.');
      };
      if (id && (!dados.p_ativo || dados.p_cim !== ficha?.cim)) {
        return X.ask('Esta alteração pode afetar o acesso do irmão. Confirma?', 'Confirmar', () => X.faz(salvar));
      }
      await salvar();
    }
  };
  const C = { grauCadastro() { $('#irDataGrau').value = ''; } };
  return { AD, CAR, F, C, PAI: { cadastroIrmaos: 'acessos', editarIrmao: 'acessos' } };
}
