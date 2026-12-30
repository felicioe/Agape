// Leitor de PDF dentro do app. O iPhone só mostra a primeira página em iframe, então cada página é desenhada em canvas, conforme aparece na tela.
let atual = null;
export function fecha() { atual?.fim(); atual = null; }
export async function abre(el, arquivo, quando) {
  fecha(); let morto = false, zoom = 1, obs = null, doc = null; const feitas = new Map();
  const eu = { fim() { morto = true; obs?.disconnect(); feitas.forEach((f) => f.tarefa?.cancel()); doc?.destroy(); }, zoom(z) { zoom = Math.min(3, Math.max(1, zoom + z)); monta(); return zoom; } };
  atual = eu;
  const p = await import('./lib/pdfjs-4.10.38.js'); p.GlobalWorkerOptions.workerSrc = new URL('lib/pdfjs-worker-4.10.38.js', location.href).href;
  const dados = await arquivo.arrayBuffer(); if (morto) return eu;
  doc = await p.getDocument({ data: dados, isEvalSupported: false }).promise; if (morto) { doc.destroy(); return eu; }
  const v1 = (await doc.getPage(1)).getViewport({ scale: 1 });
  const solta = (f) => { feitas.get(f)?.tarefa?.cancel(); feitas.delete(f); f.replaceChildren(); };
  async function pinta(f) {
    if (feitas.has(f)) return; const r = {}; feitas.set(f, r);
    try {
      const pg = await doc.getPage(+f.dataset.n); if (morto || feitas.get(f) != r) return;
      const b = pg.getViewport({ scale: 1 }); f.style.aspectRatio = `${b.width}/${b.height}`;
      // Limite de pontos por página: o iPhone recusa canvas grande demais.
      const larg = f.clientWidth * Math.min(3, window.devicePixelRatio || 1), v = pg.getViewport({ scale: Math.min(larg / b.width, Math.sqrt(8e6 / (b.width * b.height))) }), c = document.createElement('canvas');
      c.width = Math.ceil(v.width); c.height = Math.ceil(v.height); r.tarefa = pg.render({ canvasContext: c.getContext('2d'), viewport: v }); await r.tarefa.promise;
      if (!morto && feitas.get(f) == r) f.replaceChildren(c);
    } catch (e) { if (e?.name != 'RenderingCancelledException' && !morto) { console.warn(e); f.textContent = 'Esta página não abriu aqui. Use Baixar.'; } }
  }
  function monta() {
    obs?.disconnect(); [...feitas.keys()].forEach(solta); const fs = [];
    for (let n = 1; n <= doc.numPages; n++) { const f = document.createElement('div'); f.className = 'folha'; f.dataset.n = n; f.setAttribute('role', 'img'); f.setAttribute('aria-label', `Página ${n} de ${doc.numPages}`); f.style.cssText = `width:${zoom * 100}%;aspect-ratio:${v1.width}/${v1.height}`; fs.push(f); }
    el.replaceChildren(...fs);
    // Desenha o que está perto da tela e solta o que ficou longe, para não encher a memória.
    obs = new IntersectionObserver((l) => l.forEach((x) => (x.isIntersecting ? pinta(x.target) : solta(x.target))), { rootMargin: '900px 0px' }); fs.forEach((f) => obs.observe(f));
  }
  monta(); quando?.(doc.numPages); return eu;
}
