import { entrada } from '../_shared/seguranca.ts';
import { createClient } from 'npm:@supabase/supabase-js@2';

// Login por CIM + PIN. Faz a própria autenticação: conta tentativas e bloqueia após 5 erros.
const url = Deno.env.get('SUPABASE_URL')!;
const opt = { auth: { persistSession: false, autoRefreshToken: false } };
const srv = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, opt);
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const out = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
const email = (id: string) => `irmao-${id}@agape204.invalid`;

// O PIN nunca é a senha: a senha é derivada com um segredo guardado no banco.
async function senha(segredo: string, irmao: string, pin: string) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(segredo), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const s = await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(`${irmao}:${pin}`));
  return [...new Uint8Array(s)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
const fraco = (p: string) => /^(\d)\1+$/.test(p) || '01234567890'.includes(p) || '09876543210'.includes(p);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (req.method !== 'POST') return out({ erro: 'Método inválido.' }, 405);
  try {
    const entradaReq = await entrada(req, srv, 'acesso');
    if (entradaReq.status !== 200) return out({ erro: 'Pedido inválido ou limite de tentativas atingido.' }, entradaReq.status);
    const b = entradaReq.body;
    const cim = String(b.cim ?? '').trim(), pin = String(b.pin ?? ''), codigo = String(b.codigo ?? '').trim();
    const novo = b.acao === 'criar';
    if (!/^\d{1,8}$/.test(cim) || !/^\d{6}$/.test(pin)) return out({ erro: 'Informe o CIM e o PIN de 6 dígitos.' }, 400);
    if (novo && !/^\d{6}$/.test(codigo)) return out({ erro: 'Comece pelo CIM e a senha provisória.' }, 400);
    if (novo && (fraco(pin) || pin === codigo)) return out({ erro: 'Escolha um PIN menos previsível.' }, 400);
    const errado = novo ? 'CIM ou senha provisória incorretos.' : 'CIM ou PIN incorreto.';

    const { data: a, error } = await srv.rpc('acesso_tentar', { p_cim: cim });
    if (error) throw error;
    if (!a) return out({ erro: errado }, 401);
    if (a.bloqueado) return out({ erro: 'Muitas tentativas. Aguarde 15 minutos.' }, 429);
    const password = await senha(a.segredo, a.irmao, pin);

    if (novo) {
      const { data: ok, error: e1 } = await srv.rpc('acesso_usar_codigo', { p_irmao: a.irmao, p_codigo: codigo });
      if (e1) throw e1;
      if (!ok) return out({ erro: errado }, 401);
      const r = a.usuario
        ? await srv.auth.admin.updateUserById(a.usuario, { password })
        : await srv.auth.admin.createUser({ email: email(a.irmao), password, email_confirm: true });
      if (r.error) throw r.error;
      a.usuario = r.data.user!.id;
    } else if (a.pendente || !a.usuario) {
      // só a senha provisória vale aqui, e ela não entra: leva à criação do PIN
      const { data: inicial, error: e5 } = await srv.rpc('acesso_confere_codigo', { p_irmao: a.irmao, p_codigo: pin });
      if (e5) throw e5;
      return inicial ? out({ trocar: true }) : out({ erro: errado }, 401);
    }

    if (novo) { const { error: e2 } = await srv.rpc('acesso_concluir', { p_irmao: a.irmao, p_usuario: a.usuario }); if (e2) throw e2; }
    const { data: s, error: e3 } = await createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, opt).auth.signInWithPassword({ email: email(a.irmao), password });
    if (e3 || !s.session) { if (e3?.status === 400) return out({ erro: errado }, 401); throw e3; }
    if (!novo) { const { error: e4 } = await srv.rpc('acesso_concluir', { p_irmao: a.irmao, p_usuario: a.usuario }); if (e4) throw e4; }
    return out({ access_token: s.session.access_token, refresh_token: s.session.refresh_token });
  } catch (e) {
    console.error((e as Error)?.message);
    return out({ erro: 'Não foi possível entrar agora. Tente de novo.' }, 500);
  }
});
