// Limita a entrada antes de processar credenciais ou desafios.
export async function entrada(req: Request, srv: any, rota: string) {
  const origem = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim();
  const { data, error } = await srv.rpc('limitar_pedido_auth', { p_rota: rota, p_origem: origem });
  if (error) throw error;
  if (!data) return { status: 429, body: {} };
  const leitor = req.body?.getReader();
  if (!leitor) return { status: 400, body: {} };
  const partes: Uint8Array[] = [];
  let tamanho = 0;
  while (true) {
    const { done, value } = await leitor.read();
    if (done) break;
    tamanho += value.length;
    if (tamanho > 131072) { await leitor.cancel(); return { status: 413, body: {} }; }
    partes.push(value);
  }
  const bytes = new Uint8Array(tamanho);
  let pos = 0;
  for (const parte of partes) { bytes.set(parte, pos); pos += parte.length; }
  try {
    const body = JSON.parse(new TextDecoder().decode(bytes));
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error();
    return { status: 200, body };
  } catch { return { status: 400, body: {} }; }
}
