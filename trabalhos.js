// Biblioteca: trabalhos publicados, por grau. O banco só entrega os do grau do irmão ou abaixo (app.tem_grau).
// Importa os trabalhos baixados da biblioteca do GOSC: um ZIP com uma pasta por irmão e o índice em CSV.
import { LE, emPDFtr } from './converte.js';
export function modTrabalhos(X) {
  const { db, esc, ok, pe, rpc, toast, ask, voltar, recarrega, draw, faz, hoje } = X, B = () => db.storage.from('trabalhos');
  const chave = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(), iso = (d) => (/^\d{2}\/\d{2}\/\d{4}$/.test(d) ? d.split('/').reverse().join('-') : ''), ext = (n) => n.split('.').pop().toLowerCase(), sem = (n) => chave(n.replace(/\.[^.]+$/, ''));
  // CSV separado por ponto e vírgula, com ou sem aspas.
  const csv = (t) => t.replace(/^\ufeff/, '').split(/\r?\n/).filter(Boolean).map((l) => (l.match(/("([^"]|"")*"|[^;]*)(;|$)/g) || []).map((c) => c.replace(/;$/, '').replace(/^"|"$/g, '').replace(/""/g, '"').trim()));
  async function ler(f) {
    if (!window.JSZip) await new Promise((o, n) => { const s = document.createElement('script'); s.src = 'lib/jszip-3.10.1.js'; s.onload = o; s.onerror = n; document.head.append(s); });
    const z = await window.JSZip.loadAsync(f), A = Object.values(z.files).filter((x) => !x.dir), ind = A.find((x) => /(^|\/)indice[^/]*\.csv$/i.test(x.name)); if (!ind) return null;
    const [cab, ...L] = csv(await ind.async('string')), c = (n) => cab.findIndex((x) => chave(x) == chave(n)), k = ['Irmão', 'Título', 'Grau', 'Data do trabalho', 'Data de cadastro', 'Nome organizado'].map(c); if (k.some((i) => i < 0)) return null;
    return L.map((l) => {
      const [nome, titulo, grau, dt, dc, arq] = k.map((i) => l[i] || ''), i = X.T.irmaos.find((p) => chave(p.nome) == chave(nome)), a = A.find((x) => sem(x.name.split('/').pop()) == sem(arq)), data = iso(dt) || iso(dc), t = titulo.slice(0, 160), e = a && ext(a.name);
      const falta = !i ? 'Irmão não encontrado no app' : !a ? 'Arquivo não está no ZIP' : e != 'pdf' && !LE[e] ? `Arquivo ${e.toUpperCase()}: salve em PDF` : !['Aprendiz', 'Companheiro', 'Mestre'].includes(grau) ? 'Grau não reconhecido' : !data || data > hoje() ? 'Sem data válida' : '';
      return { nome, titulo: t, grau, data, a, e, i: i?.id, falta, ja: !!i && X.T.trabs.some((w) => w.gosc_em && w.irmao_id == i.id && w.grau == grau && w.titulo.toLowerCase() == t.trim().toLowerCase()) };
    });
  }
  const no = (w) => { const l = X.T.trab.find((t) => t.trabalho_id == w.id), e = l && X.ev(l.evento_id); return w.gosc_em || w.apresentado_em || (e && e.status != 'rascunho' && e.data < hoje() ? e.data : ''); };
  const GRAUS = [['Aprendiz', 'Aprendiz'], ['Companheiro', 'Companheiro'], ['Mestre', 'Mestre']], nv = (g) => ({ Companheiro: 1, Mestre: 2, 'Mestre Instalado': 2 }[g] || 0);
  X.mini.push(() => ({ i: 'livro', t: 'Biblioteca', a: 'data-a="ir" data-s="biblio"' }));
  const DA = (d) => d.split('-').reverse().join('/');
  return {
    PAI: { trabimp: 'trabalhos' },
    IR: {
      biblio() {
        const meu = nv(X.eu.grau), k = X.V.k || 'Aprendiz', l = X.T.trabs.filter((w) => w.grau == k && nv(k) <= meu && no(w)).map((w) => ({ w, n: pe(w.irmao_id)?.nome || '' })).sort((a, b) => a.w.titulo.localeCompare(b.w.titulo, 'pt-BR', { sensitivity: 'base' }));
        return `${voltar('home')}<h1>Biblioteca</h1><p class="mut">Trabalhos apresentados pelos irmãos da Loja.</p>${meu ? `<div class="seg tabs">${GRAUS.filter(([g]) => nv(g) <= meu).map(([g, t]) => `<button data-a="abaBib" data-k="${g}" aria-pressed="${g == k}">${t}</button>`).join('')}</div>` : ''}${l.length ? `<label for="bq">Buscar</label><input id="bq" type="search" autocomplete="off" placeholder="Título ou nome do irmão"><p class="sm mut">${l.length} ${l.length == 1 ? 'trabalho' : 'trabalhos'} do grau de ${k}.</p>${l.map(({ w, n }) => `<div class="li" data-busca="${esc(w.titulo + ' ' + n)}"><div><b>${esc(w.titulo)}</b><br><span class="sm mut">Ir∴ ${esc(n)}, ${DA(no(w))}</span></div><button class="btn s" data-a="lerTrab" data-id="${w.id}" aria-label="Baixar ${esc(w.titulo)}">Baixar PDF</button></div>`).join('')}` : `<p>Nenhum trabalho do grau de ${k} publicado ainda.</p>`}`;
      },
    },
    AD: {
      trabimp() {
        const l = X.V.itens, topo = `${voltar('trabalhos')}<h1>Importar do GOSC</h1>`; if (!l) return `${topo}<p>Escolha o ZIP com uma pasta por irmão e o índice da biblioteca. Nada é gravado antes de você conferir.</p><label for="gzip">Arquivo ZIP</label><input id="gzip" type="file" accept=".zip,application/zip" data-c="gzip">`;
        const bons = l.filter((x) => !x.falta && !x.ja), ja = l.filter((x) => x.ja).length, ruins = l.filter((x) => x.falta), nomes = [...new Set(bons.map((x) => x.i))];
        return `${topo}<div class="cts"><div><b>${bons.length}</b>novos</div><div><b>${ja}</b>já no app</div><div><b>${ruins.length}</b>com problema</div></div>${ruins.length ? `<h2>Não entram</h2>${ruins.map((x) => `<div class="li"><div>${esc(x.titulo)}<br><span class="sm mut">${esc(x.nome)}</span><br><span class="sm bad">${esc(x.falta)}</span></div></div>`).join('')}` : ''}${nomes.map((n) => `<h2>Ir∴ ${esc(pe(n)?.nome)}</h2>${bons.filter((x) => x.i == n).map((x) => `<label class="chk li"><input type="checkbox" class="gzi" style="flex:none" value="${l.indexOf(x)}"${x.fora ? '' : ' checked'}><span style="flex:1">${esc(x.titulo)}<br><span class="sm mut">Grau de ${x.grau}, ${DA(x.data)}</span></span></label>`).join('')}`).join('')}${bons.length ? '<div class="bar"><button class="btn p w" data-a="gzgrava">Importar os marcados</button></div>' : '<p>Nada novo para importar.</p>'}`;
      },
    },
    C: { async gzip(el) { const v = X.V, l = el.files[0] && await ler(el.files[0]).catch((e) => { console.warn(e); return null; }); if (X.V != v || !el.files[0]) return; if (!l) return toast('Não encontrei o índice da biblioteca neste ZIP.'); v.itens = l; draw(1); } },
    A: {
      abaBib(b) { X.V = { m: 'irmao', s: 'biblio', k: b.k }; draw(1); },
      async gzgrava(_, b) {
        const v = X.V, l = [...document.querySelectorAll('.gzi:checked')].map((x) => v.itens[x.value]); if (!l.length) return toast('Marque pelo menos um trabalho.'); let n = 0; const erros = [];
        for (const x of l) {
          b.textContent = `Enviando ${n + erros.length + 1} de ${l.length}. Não feche o app.`; let nome;
          try {
            const f = new File([await x.a.async('uint8array')], 'x.' + x.e), p = x.e == 'pdf' ? new Blob([f], { type: 'application/pdf' }) : await emPDFtr(f, x.e, x.titulo, pe(x.i).nome); if (!(await p.slice(0, 1024).text()).includes('%PDF') || p.size > 15e6) throw new Error('PDF inválido ou maior que 15 MB');
            const id = crypto.randomUUID(); nome = `${x.i}/${id}.pdf`; ok(await B().upload(nome, p, { contentType: 'application/pdf' }));
            if (!await rpc('importar_trabalho', { p_id: id, p_irmao: x.i, p_titulo: x.titulo, p_grau: x.grau, p_data: x.data })) await B().remove([nome]); n++;
          } catch (e) { console.warn(x.titulo, e); erros.push(x.titulo); if (nome) await B().remove([nome]).catch(() => {}); }
        }
        X.V = { m: 'adm', s: 'trabalhos' }; await recarrega(1); toast(erros.length ? `${n} importados. Não entraram: ${erros.slice(0, 3).join(', ')}${erros.length > 3 ? ` e mais ${erros.length - 3}` : ''}. Importe o mesmo ZIP de novo para completar.` : `${n} ${n == 1 ? 'trabalho importado' : 'trabalhos importados'}.`);
      },
      exGosc(b) { const w = X.T.trabs.find((x) => x.id == b.id); ask(`Tirar "${w.titulo}" do app? No GOSC, nada muda.`, 'Tirar', () => faz(async () => { ok(await db.from('trabalhos').delete().eq('id', w.id)); await B().remove([w.arquivo]); await recarrega(); })); },
    },
  };
}
