// Aviso para instalar o app: só no celular e só para quem abriu pelo navegador.
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform == 'MacIntel' && navigator.maxTouchPoints > 1), android = /Android/.test(navigator.userAgent);
export const instalado = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const ate = () => { try { return +localStorage.getItem('inst') || 0; } catch { return 0; } }, adia = (dias) => { try { localStorage.setItem('inst', Date.now() + dias * 864e5); } catch { /* sem armazenamento */ } };
let pedido = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); pedido = e; });
addEventListener('appinstalled', () => { pedido = null; adia(3650); const d = document.getElementById('dlg'); if (d.dataset.inst) d.close(); });

export function convidaInstalar() {
  const d = document.getElementById('dlg'), li = (l) => `<ol>${l.map((x) => `<li>${x}</li>`).join('')}</ol>`;
  const passos = () => (pedido ? '' : ios ? li(['Toque em <b>Compartilhar</b>, o quadrado com a seta para cima. Se ele não aparecer, toque antes nos três pontos.', 'Toque em <b>Adicionar à Tela de Início</b>.', 'Abra o app pelo ícone novo.']) : li(['Toque nos <b>três pontos</b> do navegador.', 'Toque em <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>.', 'Abra o app pelo ícone novo.']));
  d.dataset.inst = 1;
  d.innerHTML = `<form method="dialog" class="inst"><img alt="" src="img/icone-192.png" width="84" height="84"><h2>Instale o app no celular</h2><p>Ele abre em tela cheia, direto pelo brasão da Loja, e avisa quando uma lista abrir.</p>${passos()}${pedido ? '<button class="btn p w" value="instalar">Instalar agora</button>' : ''}<button class="btn w" value="ja">Já instalei</button><button class="btn w" value="depois">Agora não</button></form>`;
  d.returnValue = '';
  d.onclose = async () => {
    delete d.dataset.inst; d.onclose = null; if (d.returnValue == 'instalar' && pedido) { const p = pedido; pedido = null; p.prompt(); const r = await p.userChoice.catch(() => ({})); return adia(r.outcome == 'accepted' ? 3650 : 3); }
    adia(d.returnValue == 'ja' ? 3650 : 3);
  };
  d.showModal();
}

// Espera a abertura terminar e não interrompe quem está digitando ou usando outra janela.
if ((ios || android) && !instalado() && ate() < Date.now()) {
  const t = setInterval(() => { const d = document.getElementById('dlg'); if (d.open || document.hidden || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) return; clearInterval(t); convidaInstalar(); }, 2800);
}
