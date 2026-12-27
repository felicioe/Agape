// Senha inicial (adm) e entrada com Face ID ou digital (passkey). A verificação é feita na função biometria.
import { URL_BANCO, CHAVE } from './config.js';
export function modAcesso(X) {
  const { $, I, rpc, ok, db, draw, toast, ask, faz, voltar, esc } = X;
  const b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), bin = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  const le = () => { try { return localStorage.getItem('bio'); } catch { return null; } }, poe = (v) => { try { v ? localStorage.setItem('bio', v) : localStorage.removeItem('bio'); } catch { /* sem armazenamento */ } };
  let tem = false, on = false;
  const pede = async (o, token) => { const r = await fetch(URL_BANCO + '/functions/v1/biometria', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: CHAVE, ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: JSON.stringify(o) }), j = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(j.erro || 'Não foi possível concluir. Tente de novo.'), { code: 'P0001', status: r.status }); return j; };
  const cancelou = (e) => e.name == 'NotAllowedError' || e.name == 'AbortError';
  const biometria = async () => { try { tem = !!window.PublicKeyCredential && (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()); on = tem && !!le() && (await rpc('minha_biometria', { p_id: le() })); } catch (e) { console.error(e); } };

  X.casa.push(() => (tem ? `<div class="li"><div><b>Face ID ou digital</b><br><span class="sm mut">${on ? 'Ativado neste celular' : 'Entre sem digitar o PIN'}</span></div><button class="btn s" data-a="${on ? 'biotira' : 'bioliga'}">${on ? 'Desativar' : 'Ativar'}</button></div>` : ''));
  X.texto.inicial = () => `Meus irmãos, o app Ágapes 204 está liberado.\n\n1. Abra ${location.origin + location.pathname}\n2. iPhone: no Safari, toque em Compartilhar e em "Adicionar à Tela de Início". Android: no Chrome, toque nos três pontos e em "Instalar app".\n3. Abra pelo ícone novo. Informe o seu CIM e a senha inicial *${X.V.sen}*\n4. Crie o seu PIN de 6 números. A senha inicial deixa de valer para você.\n5. Se quiser, ative o Face ID ou a digital, e os alertas.\n\nFaça o primeiro acesso em até 7 dias.\n\nTFA∴`;
  return {
    biometria,
    botao: () => (le() && window.PublicKeyCredential ? `<button class="btn p w" type="button" data-a="bioentra">Entrar com Face ID ou digital</button>` : ''),
    PAI: { inicial: 'acessos' },
    AD: {
      inicial() {
        const l = X.T.irmaos.filter((i) => i.ativo && !i.user_id), a = l.filter(X.ehAdm), n = l.length - a.length;
        return `${voltar('acessos')}<h1>Senha inicial</h1>${X.V.sen ? `<p class="ok"><b>Liberada para ${X.V.n} ${X.V.n == 1 ? 'irmão' : 'irmãos'} por 7 dias.</b></p><p class="big">${esc(X.V.sen)}</p><button class="btn p w" data-a="copiar" data-k="inicial">Copiar mensagem para os irmãos</button>`
          : `<p>Uma senha só, para o primeiro acesso de quem ainda não entrou. No primeiro acesso, o app obriga a criar um PIN próprio.</p><p><b>${n}</b> ${n == 1 ? 'irmão ainda não entrou' : 'irmãos ainda não entraram'}.</p>${n ? '<form data-f="inicial"><label for="sen">Senha inicial, 6 números</label><input id="sen" inputmode="numeric" autocomplete="off" pattern="[0-9]{6}" maxlength="6" required><button class="btn p w">Liberar por 7 dias</button></form>' : ''}`}
        ${a.length ? `<p class="note">Administradores não usam a senha comum. Gere o código individual de: ${a.map((i) => 'Ir∴ ' + esc(i.nome)).join(', ')}.</p>` : ''}<p class="sm mut">Quem não tem CIM no cadastro não consegue entrar. Se alguém entrar no lugar de outro, gere um código novo para o irmão: ele derruba o acesso anterior.</p>`;
      },
    },
    F: { async inicial() { const s = $('#sen').value.trim(), n = await rpc('liberar_senha_inicial', { p_senha: s }); X.V = { m: 'adm', s: 'inicial', sen: s, n }; draw(1); } },
    A: {
      async bioliga() {
        try {
          const t = ok(await db.auth.getSession()).session.access_token, o = await pede({ acao: 'cadastrar' }, t);
          const c = await navigator.credentials.create({ publicKey: { ...o, challenge: bin(o.challenge), user: { ...o.user, id: bin(o.user.id) }, excludeCredentials: (o.excludeCredentials || []).map((x) => ({ ...x, id: bin(x.id) })) } });
          const r = await pede({ acao: 'gravar', resposta: { id: c.id, rawId: c.id, type: c.type, clientExtensionResults: {}, response: { clientDataJSON: b64(c.response.clientDataJSON), attestationObject: b64(c.response.attestationObject) } } }, t);
          poe(r.id); on = true; draw(); toast('Pronto. Na próxima entrada, use o Face ID ou a digital.');
        } catch (e) { if (cancelou(e)) return toast('A biometria não foi ativada.'); if (e.name == 'InvalidStateError') return toast('Este celular já tem a biometria do app. Saia e entre com ela, ou desative e ative de novo.'); throw e; }
      },
      biotira() { ask('Desativar o Face ID ou a digital? A entrada volta a ser só com CIM e PIN, em todos os seus aparelhos.', 'Desativar', () => faz(async () => { await rpc('remover_biometria'); poe(null); on = false; draw(); toast('Biometria desativada.'); })); },
      async bioentra() {
        try {
          const o = await pede({ acao: 'desafio' }), c = await navigator.credentials.get({ publicKey: { ...o, challenge: bin(o.challenge), allowCredentials: [{ type: 'public-key', id: bin(le()) }] } }), r = c.response;
          const s = await pede({ acao: 'entrar', resposta: { id: c.id, rawId: c.id, type: c.type, clientExtensionResults: {}, response: { clientDataJSON: b64(r.clientDataJSON), authenticatorData: b64(r.authenticatorData), signature: b64(r.signature), userHandle: r.userHandle ? b64(r.userHandle) : undefined } } });
          ok(await db.auth.setSession(s));
        } catch (e) { if (cancelou(e)) return toast('Entrada cancelada. Se preferir, use CIM e PIN.'); if (e.status == 401) { poe(null); X.login(); } throw e; }
      },
    },
  };
}
