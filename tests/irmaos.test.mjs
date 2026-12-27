import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const js = await readFile(new URL('../irmaos.js', import.meta.url), 'utf8');
const { modIrmaos } = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));
const esc = s => String(s ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
function montar() {
  const chamadas = [], campos = {}, avisos = [];
  const X = {
    $: id => ({ value: campos[id]?.value ?? '', checked: campos[id]?.checked ?? false }),
    esc, hoje: () => '2026-12-27', opt: () => '', GR: ['Aprendiz','Companheiro','Mestre','Mestre Instalado'],
    T: { irmaos: [{ id: '1', nome: '<Nome>', grau: 'Mestre', ativo: true }] },
    V: { m: 'adm', s: 'editarIrmao', id: '1' },
    pe: () => null, rpc: async (nome, args) => {
      chamadas.push([nome, args]);
      if (nome === 'ficha_irmao') return { irmao: { nome: '<Nome>', ativo: true, grau: 'Mestre' }, cim: '00123', historico: [] };
      return '1';
    },
    toast: t => avisos.push(t), recarrega: async () => {}, draw: () => {},
    ask: (_t, _b, fn) => { X.confirmar = fn; }, faz: fn => fn()
  };
  return { X, mod: modIrmaos(X), chamadas, campos, avisos };
}
test('cadastro escapa nomes', async () => {
  const { mod } = montar();
  assert.match(mod.AD.cadastroIrmaos(), /&lt;Nome>/);
});
test('edição carrega ficha e preserva zeros do CIM', async () => {
  const { mod, chamadas } = montar();
  await mod.CAR.editarIrmao();
  assert.match(mod.AD.editarIrmao(), /00123/);
  assert.equal(chamadas[0][0], 'ficha_irmao');
});
test('mudança de CIM exige confirmação antes de gravar', async () => {
  const { X, mod, campos, chamadas } = montar();
  await mod.CAR.editarIrmao();
  Object.assign(campos, { '#irNome': {value:'Nome'}, '#irCim': {value:'00999'}, '#irGrau': {value:'Mestre'}, '#irAtivo': {checked:true} });
  await mod.F.salvarIrmao();
  assert.equal(chamadas.length, 1);
  await X.confirmar();
  assert.equal(chamadas[1][0], 'gravar_irmao');
  assert.equal(chamadas[1][1].p_cim, '00999');
  assert.equal(X.V.s, 'cadastroIrmaos');
});
test('novo cadastro envia campos opcionais nulos', async () => {
  const { X, mod, campos, chamadas } = montar();
  X.V = { m:'adm', s:'editarIrmao' };
  await mod.CAR.editarIrmao();
  Object.assign(campos, { '#irNome': {value:'Nome'}, '#irCim': {value:'123'}, '#irGrau': {value:'Aprendiz'}, '#irAtivo': {checked:true} });
  await mod.F.salvarIrmao();
  assert.equal(chamadas[0][1].p_id, null);
  assert.equal(chamadas[0][1].p_dia, null);
});
