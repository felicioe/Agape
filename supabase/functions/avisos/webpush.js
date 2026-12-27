// Web Push só com WebCrypto: VAPID (RFC 8292) e cifra aes128gcm (RFC 8291).
const te = new TextEncoder(), EC = { name: 'ECDH', namedCurve: 'P-256' }, ES = { name: 'ECDSA', namedCurve: 'P-256' };
export const b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const bin = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const junta = (...p) => { const r = new Uint8Array(p.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of p) { r.set(x, i); i += x.length; } return r; };
const hkdf = async (sal, chave, info, n) => new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: sal, info }, await crypto.subtle.importKey('raw', chave, 'HKDF', false, ['deriveBits']), n * 8));

export async function gerarChaves() {
  const k = await crypto.subtle.generateKey(ES, true, ['sign', 'verify']);
  return { publica: b64(await crypto.subtle.exportKey('raw', k.publicKey)), privada: await crypto.subtle.exportKey('jwk', k.privateKey) };
}

export async function cifrar(texto, p256dh, auth) {
  const dele = bin(p256dh), sal = crypto.getRandomValues(new Uint8Array(16)), k = await crypto.subtle.generateKey(EC, true, ['deriveBits']);
  const minha = new Uint8Array(await crypto.subtle.exportKey('raw', k.publicKey));
  const comum = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', dele, EC, false, []) }, k.privateKey, 256));
  const ikm = await hkdf(bin(auth), comum, junta(te.encode('WebPush: info\0'), dele, minha), 32);
  const cek = await hkdf(sal, ikm, te.encode('Content-Encoding: aes128gcm\0'), 16), iv = await hkdf(sal, ikm, te.encode('Content-Encoding: nonce\0'), 12);
  const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']), junta(te.encode(texto), new Uint8Array([2]))));
  return junta(sal, new Uint8Array([0, 0, 16, 0, minha.length]), minha, c);
}

export async function enviar(ins, dados, vapid, contato) {
  const destino = new URL(ins.endpoint);
  const permitido = /^(fcm\.googleapis\.com|jmt17\.google\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*notify\.windows\.com)$/;
  if (destino.protocol !== 'https:' || destino.port || destino.username || destino.password || !permitido.test(destino.hostname)) throw new Error('Destino de alerta inválido.');
  const j = (o) => b64(te.encode(JSON.stringify(o))), corpo = `${j({ typ: 'JWT', alg: 'ES256' })}.${j({ aud: new URL(ins.endpoint).origin, exp: Math.floor(Date.now() / 1000) + 43200, sub: contato })}`;
  const ass = b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, await crypto.subtle.importKey('jwk', vapid.privada, ES, false, ['sign']), te.encode(corpo)));
  return await fetch(ins.endpoint, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(10000), headers: { TTL: '86400', Urgency: 'high', 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', Authorization: `vapid t=${corpo}.${ass}, k=${vapid.publica}` }, body: await cifrar(JSON.stringify(dados), ins.p256dh, ins.auth) });
}
