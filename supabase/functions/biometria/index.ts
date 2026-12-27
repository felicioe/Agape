import { entrada } from '../_shared/seguranca.ts';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse, verifyRegistrationResponse } from 'npm:@simplewebauthn/server@13.3.3';

// Entrada com Face ID ou digital (passkey). Faz a própria autenticação; o banco guarda só a chave pública.
const url = Deno.env.get('SUPABASE_URL')!, ORIGEM = Deno.env.get('SITE_ORIGEM') ?? 'https://felicioe.github.io', RP = new URL(ORIGEM).hostname;
const opt = { auth: { persistSession: false, autoRefreshToken: false } };
const srv = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, opt);
const cors = { 'Access-Control-Allow-Origin': ORIGEM, 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const out = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
const b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const bin = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const rpc = async (n: string, a: Record<string, unknown>) => { const { data, error } = await srv.rpc(n, a); if (error) throw error; return data; };
const usuario = async (req: Request) => {
  const t = (req.headers.get('authorization') ?? '').replace(/^Bearer /i, '');
  if (!t) return null;
  const { data } = await srv.auth.getUser(t);
  if (!data.user) return null;
  const cliente = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { ...opt, global: { headers: { Authorization: 'Bearer ' + t } } });
  const perfil = await cliente.rpc('meu_perfil');
  return perfil.error || !perfil.data?.length ? null : data.user.id;
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (req.method !== 'POST') return out({ erro: 'Método inválido.' }, 405);
  try {
    const entradaReq = await entrada(req, srv, 'biometria');
    if (entradaReq.status !== 200) return out({ erro: 'Pedido inválido ou limite de tentativas atingido.' }, entradaReq.status);
    const b = entradaReq.body, nao = () => out({ erro: 'Biometria não reconhecida. Entre com CIM e PIN.' }, 401);
    if (b.acao === 'cadastrar' || b.acao === 'gravar') {
      const u = await usuario(req); if (!u) return out({ erro: 'Entre no app antes de ativar a biometria.' }, 401);
      if (b.acao === 'cadastrar') {
        const v = crypto.getRandomValues(new Uint8Array(32)), d = await rpc('bio_desafio', { p_valor: b64(v), p_usuario: u }); if (!d) return nao();
        return out(await generateRegistrationOptions({ rpName: 'Ágapes 204', rpID: RP, challenge: v, userID: new TextEncoder().encode(d.irmao), userName: d.nome, userDisplayName: d.nome, attestationType: 'none', excludeCredentials: d.chaves.map((id: string) => ({ id })), authenticatorSelection: { authenticatorAttachment: 'platform', residentKey: 'required', userVerification: 'required' } }));
      }
      const r = await verifyRegistrationResponse({ response: b.resposta, expectedChallenge: (c: string) => rpc('bio_usar_desafio', { p_valor: c, p_usuario: u }), expectedOrigin: ORIGEM, expectedRPID: RP, requireUserVerification: true }).catch((e) => { console.error(e.message); return null; });
      if (!r?.verified) return out({ erro: 'Não foi possível ativar a biometria. Tente de novo.' }, 400);
      const c = r.registrationInfo!.credential;
      return (await rpc('bio_gravar', { p_usuario: u, p_id: c.id, p_publica: b64(c.publicKey), p_contador: c.counter })) ? out({ id: c.id }) : nao();
    }
    if (b.acao === 'desafio') {
      const v = crypto.getRandomValues(new Uint8Array(32)); await rpc('bio_desafio', { p_valor: b64(v), p_usuario: null });
      return out(await generateAuthenticationOptions({ rpID: RP, challenge: v, userVerification: 'required' }));
    }
    if (b.acao === 'entrar') {
      const k = typeof b.resposta?.id === 'string' ? await rpc('bio_chave', { p_id: b.resposta.id }) : null; if (!k) return nao();
      const r = await verifyAuthenticationResponse({ response: b.resposta, expectedChallenge: (c: string) => rpc('bio_usar_desafio', { p_valor: c, p_usuario: null }), expectedOrigin: ORIGEM, expectedRPID: RP, requireUserVerification: true, credential: { id: b.resposta.id, publicKey: bin(k.publica), counter: k.contador } }).catch((e) => { console.error(e.message); return null; });
      if (!r?.verified) return nao();
      await rpc('bio_usada', { p_id: b.resposta.id, p_contador: r.authenticationInfo.newCounter });
      const { data: x, error } = await srv.auth.admin.getUserById(k.usuario); if (error) throw error;
      const l = await srv.auth.admin.generateLink({ type: 'magiclink', email: x.user.email! }); if (l.error) throw l.error;
      const s = await createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, opt).auth.verifyOtp({ token_hash: l.data.properties.hashed_token, type: 'magiclink' });
      if (s.error || !s.data.session || s.data.user?.id !== k.usuario) throw s.error ?? new Error('sessão não criada');
      return out({ access_token: s.data.session.access_token, refresh_token: s.data.session.refresh_token });
    }
    return out({ erro: 'Pedido inválido.' }, 400);
  } catch (e) {
    console.error((e as Error)?.message);
    return out({ erro: 'Não foi possível usar a biometria agora. Entre com CIM e PIN.' }, 500);
  }
});
