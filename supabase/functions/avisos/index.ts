import { createClient } from 'npm:@supabase/supabase-js@2';
import { enviar, gerarChaves } from './webpush.js';

// Só o banco chama esta função (pg_net). O token do cabeçalho é conferido no banco, em avisos_pegar.
const srv = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false, autoRefreshToken: false } });
const out = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json' } });
const SITE = 'https://felicioe.github.io/Agape/';

Deno.serve(async (req) => {
  if (req.method !== 'POST') return out({ erro: 'Método inválido.' }, 405);
  try {
    const p_token = req.headers.get('x-aviso') ?? '', b = await req.json().catch(() => ({}));
    if (!/^[0-9a-f]{64}$/.test(p_token)) return out({ erro: 'Não autorizado.' }, 401);
    if (b.tipo === 'preparar') {
      const k = await gerarChaves();
      const { data, error } = await srv.rpc('avisos_chaves', { p_token, p_publica: k.publica, p_privada: k.privada });
      if (error) throw error;
      return data ? out({ ok: true }) : out({ erro: 'Não autorizado.' }, 401);
    }
    const { data: a, error } = await srv.rpc('avisos_pegar', { p_token, p_tipo: b.tipo, p_alvo: b.alvo });
    if (error) throw error;
    if (!a) return out({ erro: 'Não autorizado.' }, 401);
    const velhos: string[] = []; let ok = 0, falhas = 0;
    const enviarDestino = async (d: { id: string; endpoint: string; p256dh: string; auth: string }) => {
      try {
        const r = await enviar(d, a.mensagem, a.vapid, SITE);
        if (r.ok) ok++; else { falhas++; if (r.status === 404 || r.status === 410) velhos.push(d.id); else console.error('push', new URL(d.endpoint).host, r.status, (await r.text()).slice(0, 200)); }
      } catch (e) { falhas++; console.error('push', (e as Error)?.message); }
    };
    for (let i = 0; i < a.destinos.length; i += 8) await Promise.all(a.destinos.slice(i, i + 8).map(enviarDestino));
    if (velhos.length) await srv.from('push_inscricoes').delete().in('id', velhos);
    return out({ ok, falhas, removidos: velhos.length });
  } catch (e) {
    console.error((e as Error)?.message);
    return out({ erro: 'Falha no envio.' }, 500);
  }
});
