// Permissões por função: o super administrador escolhe o que cada irmão pode fazer. O banco confere cada uma em app.pode().
export function modPermissoes(X) {
  const { db, $, esc, I, ok, pe, rpc, toast, ask, voltar, recarrega, ehAdm, hoje } = X;
  const AREAS = [['eventos', 'Sessões e eventos', 'Listas, convites, presença, ágape, trabalhos e visitantes'], ['presenca', 'Presença e certificados', 'Só presença na sessão e certificados'], ['geladeira', 'Geladeira', 'Bebidas, preços, estoque e tablet'], ['caixa', 'Caixa e contas', 'Extrato, faturas e baixas de todos'], ['agenda', 'Agenda', 'Datas da Loja e do GOSC'], ['enquetes', 'Enquetes', 'Criar e encerrar'], ['intersticio', 'Interstício', 'Ver todos e enviar o relatório do GOSC'], ['mensagens', 'Mensagens dos alertas', 'Editar os textos'], ['loja', 'A Loja e nominata', 'Dados da Loja e cargos'], ['contatos', 'Contatos', 'Editar os contatos de todos'], ['relatorios', 'Relatórios', 'Frequência e avaliação dos cardápios']];
  const SUPER = [['simular', 'Ver como um irmão', 'Só leitura. Não abre a visão de administradores'], ['gestoes', 'Editar gestões', 'Atenção: quem é nomeado Venerável ou Mestre de Banquetes vira administrador']];
  const nome = Object.fromEntries([...AREAS, ...SUPER]), tem = (id) => X.T.perms.filter((p) => p.irmao_id == id).map((p) => p.area), cargo = (id) => X.T.cargos.find((g) => g.irmao_id == id && g.inicio <= hoje() && g.fim >= hoje())?.cargo;
  const ler = async () => { X.T.perms = ok(await db.from('permissoes').select('irmao_id,area')); };
  const papel = (i) => (i.super_adm ? 'Super administrador' : i.adm ? 'Administrador' : ehAdm(i) ? `Administrador pela gestão (${cargo(i.id)})` : cargo(i.id) == 'Chanceler' ? 'Chanceler: presença e certificados' : '');
  const linha = (i) => { const l = tem(i.id), p = papel(i); return `<div class="li" data-busca="${esc(i.nome)}"><div><b>Ir∴ ${esc(i.nome)}</b><br><span class="sm mut">${[p, l.map((a) => nome[a]).join(', ')].filter(Boolean).map(esc).join('<br>') || 'Só as funções de irmão'}</span></div>${i.super_adm ? '' : `<button class="btn s" data-a="ir" data-s="permed" data-id="${i.id}" aria-label="Editar permissões de ${esc(i.nome)}">Editar</button>`}</div>`; };
  const caixas = (l, on) => l.map(([k, t, d]) => `<label class="chk li"><input type="checkbox" class="pma" style="flex:none" value="${k}"${on.includes(k) ? ' checked' : ''}><span style="flex:1"><b>${t}</b><br><span class="sm mut">${d}</span></span></label>`).join('');
  return {
    PAI: { permed: 'perms' }, CAR: { perms: ler, permed: ler },
    AD: {
      perms() { const at = X.T.irmaos.filter((i) => i.ativo), c = at.filter((i) => papel(i) || tem(i.id).length), s = at.filter((i) => !c.includes(i)); return `<h1>Permissões</h1><p>Escolha o que cada irmão pode fazer além do uso normal do app.</p><label for="bq">Buscar</label><input id="bq" type="search" autocomplete="off" placeholder="Nome do irmão"><h2>Com funções (${c.length})</h2>${c.map(linha).join('')}<h2>Demais irmãos (${s.length})</h2>${s.map(linha).join('')}`; },
      permed() {
        const i = pe(X.V.id), on = tem(i.id), g = !i.adm && ehAdm(i);
        return `${voltar('perms')}<h1>Permissões</h1><p><b>Ir∴ ${esc(i.nome)}</b>${papel(i) ? `<br><span class="mut">${esc(papel(i))}</span>` : ''}</p>${g ? '<p class="mut">Durante a gestão, este irmão já tem todas as funções de administrador. O que você marcar aqui continua valendo depois dela.</p>' : ''}<form data-f="perm"><label class="chk li"><input type="checkbox" id="pmadm" style="flex:none"${i.adm ? ' checked' : ''}><span style="flex:1"><b>Administrador</b><br><span class="sm mut">Todas as funções abaixo, mais cadastro de irmãos, senhas e chave Pix</span></span></label><h2>Funções</h2>${caixas(AREAS, on)}<h2>Funções do super administrador</h2>${caixas(SUPER, on)}<button class="btn p w">Salvar permissões</button></form>`;
      },
    },
    F: {
      async perm() {
        const i = pe(X.V.id), adm = $('#pmadm').checked, l = [...document.querySelectorAll('.pma:checked')].map((x) => x.value);
        const grava = async () => { await rpc('salvar_permissoes', { p_irmao: i.id, p_areas: l, p_adm: adm }); X.V = { m: 'adm', s: 'perms' }; await recarrega(1); toast('Permissões salvas. Valem quando o irmão abrir o app de novo.'); };
        if (adm && !i.adm) return ask(`Tornar o Ir∴ ${i.nome} administrador? Ele poderá cadastrar irmãos, redefinir senhas e mudar a chave Pix.`, 'Tornar administrador', () => X.faz(grava));
        await grava();
      },
    },
  };
}
