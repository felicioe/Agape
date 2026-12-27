// Alertas no celular (Web Push). Quem envia é a função avisos; aqui só liga, desliga e testa neste aparelho.
export function modAlertas(X) {
  const { $, I, rpc, faz, draw, toast, voltar, db } = X;
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform == 'MacIntel' && navigator.maxTouchPoints > 1), app = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const da = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window, reg = () => navigator.serviceWorker.ready;
  const b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), bin = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  let on = false, chave = null, falha = '';
  const pode = () => da() && !(ios && !app()) && Notification.permission != 'denied';
  const limite = (p, m) => Promise.race([p, new Promise((_, n) => setTimeout(() => n(new Error(m)), 15000))]);
  const atual = async () => (da() ? await Promise.race([reg().then((r) => r.pushManager.getSubscription()), new Promise((k) => setTimeout(k, 2000))]) : null);
  const grava = (s) => rpc('push_ligar', { p_endpoint: s.endpoint, p_p256dh: b64(s.getKey('p256dh')), p_auth: b64(s.getKey('auth')) });

  // A cada abertura do app, confirma no banco o aparelho deste irmão.
  const confere = async () => { try { const s = await atual(); on = !!s && Notification.permission == 'granted'; if (on) await grava(s); chave = await rpc('push_chave'); } catch (e) { on = false; console.error(e); } };
  const desliga = async () => { const s = await atual(); if (s) { await db.from('push_inscricoes').delete().eq('endpoint', s.endpoint); await s.unsubscribe(); } on = false; };

  // Escolha guardada no aparelho: 'nao' = desligou de propósito; número = pedir de novo depois desta data.
  const escolha = (v) => { try { if (v === undefined) return localStorage.getItem('al'); v === null ? localStorage.removeItem('al') : localStorage.setItem('al', v); } catch { return null; } };
  const assina = async () => {
    if (!chave) chave = await rpc('push_chave');
    const r = await limite(reg(), 'o app ainda não terminou de instalar'), s = (await r.pushManager.getSubscription()) || (await limite(r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bin(chave) }), 'o serviço de alertas do celular não respondeu'));
    await grava(s); on = true;
  };
  // Alertas ligados por padrão: com a permissão já dada, liga sozinho; sem ela, pede uma vez ao entrar.
  const sugere = async () => {
    const e = escolha(); if (on || !pode() || e == 'nao') return;
    if (Notification.permission == 'granted') { try { await assina(); } catch (x) { console.error(x); } return; }
    if (!app() || +e > Date.now()) return;
    await new Promise((k) => setTimeout(k, Math.max(0, 2700 - performance.now())));
    const d = $('#dlg'); if (d.open || !X.eu || X.V.s != 'home') return;
    d.innerHTML = '<form method="dialog" class="inst"><img alt="" src="img/icone-192.png" width="84" height="84"><h2>Receba os avisos da Loja</h2><p>Lista aberta, último dia para responder e aniversários dos irmãos.</p><button class="btn p w" type="button" data-a="alligar">Ligar alertas</button><p class="sm mut">Na pergunta do celular, toque em Permitir.</p><button class="btn w" value="depois">Agora não</button></form>';
    d.returnValue = ''; d.onclose = () => { d.onclose = null; if (d.returnValue != 'ligou') escolha(Date.now() + 3 * 864e5); }; d.showModal();
  };

  const situacao = () => (on ? 'Ligados neste celular' : 'Desligados neste celular');
  X.casa.push(() => `<div class="li"><div><b>Alertas</b><br><span class="sm mut">${situacao()}</span></div><button class="btn s" ${!on && pode() ? 'data-a="alligar"' : 'data-a="ir" data-s="alertas"'}>${on ? 'Abrir' : 'Ligar'}</button></div>`);
  return {
    confere, desliga, sugere,
    CAR: { alertas: confere },
    IR: {
      alertas: () => `${voltar('home')}<h1>Alertas no celular</h1><p>Você recebe um aviso quando uma lista abrir, outro um dia antes do prazo, se ainda não tiver respondido, e um nos aniversários dos irmãos.</p>${falha && !on ? `<p class="note"><b>Não foi possível ligar.</b><br>${X.esc(falha)}</p>` : ''}${
        on ? `<p class="ok"><b>${situacao()}.</b></p><button class="btn p w" data-a="altestar">Enviar um teste</button><button class="btn w" data-a="aldesligar">Desligar alertas</button>`
        : ios && !app() ? '<h2>Primeiro, instale o app</h2><p>No iPhone, os alertas só funcionam com o app na Tela de Início.</p><ol><li>Abra este endereço no Safari.</li><li>Toque em Compartilhar.</li><li>Toque em "Adicionar à Tela de Início".</li><li>Abra o app pelo ícone novo e volte a esta tela.</li></ol>'
        : !da() ? `<p><b>Este navegador não recebe alertas.</b> ${ios ? 'Atualize o iPhone para o iOS 16.4 ou mais novo.' : 'Abra o app no Chrome.'}</p>`
        : Notification.permission == 'denied' ? `<p><b>Os alertas estão bloqueados neste celular.</b></p><p>${ios ? 'Abra Ajustes, Notificações, Ágapes 204 e ligue Permitir Notificações.' : 'Nas configurações do Chrome, abra Notificações e permita este endereço.'} Depois, volte aqui.</p>`
        : '<button class="btn p w" data-a="alligar">Ligar alertas</button><p class="sm mut">O celular vai pedir permissão. Toque em Permitir.</p>'}`,
    },
    A: {
      // o pedido de permissão precisa ser a primeira coisa depois do toque (regra do iPhone)
      async alligar() {
        const p = Notification.requestPermission(); falha = ''; if ($('#dlg').open) $('#dlg').close('ligou');
        try {
          if ((await p) != 'granted') falha = 'A permissão não foi dada. Toque em Ligar alertas e depois em Permitir.';
          else { await assina(); escolha(null); }
        } catch (e) { console.error(e); falha = `Feche o app, abra de novo e repita. Motivo: ${e.message || e.name || 'desconhecido'}.`; }
        X.V = { m: 'irmao', s: 'alertas', ok: 1 }; draw(1); if (on) toast('Alertas ligados.');
      },
      altestar() { faz(async () => { await rpc('push_testar'); toast('Teste enviado. Ele chega em alguns segundos.'); }); },
      aldesligar() { faz(async () => { await desliga(); escolha('nao'); draw(); toast('Alertas desligados neste celular.'); }); },
    },
  };
}
