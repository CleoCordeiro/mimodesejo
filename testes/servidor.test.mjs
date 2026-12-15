import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { criarApp } from '../servidor.mjs';
import simulado from '../servidor/geracao/simulado.mjs';

const PNG = 'data:image/png;base64,iVBORw0KGgo=';
const MEDIDAS = { altura: 168, busto: 90, cintura: 70, quadril: 98 };
let servidor, base;

before(async () => {
  servidor = criarApp({ gerador: simulado });
  await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
  base = `http://127.0.0.1:${servidor.address().port}`;
});
after(() => servidor.close());

const post = (rota, corpo) => fetch(base + rota, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo) });

test('entrega o site e os módulos', async () => {
  const r = await fetch(base + '/');
  assert.equal(r.status, 200);
  assert.match(await r.text(), /mimodesejo/);
  assert.match((await fetch(base + '/app.js')).headers.get('content-type'), /javascript/);
  assert.equal((await fetch(base + '/vendor/three.module.js')).status, 200);
});

test('não sai da pasta web', async () => {
  const r = await fetch(base + '/..%2fservidor.mjs');
  assert.ok([403, 404].includes(r.status));
});

test('informa o gerador ativo', async () => {
  const c = await (await fetch(base + '/api/config')).json();
  assert.equal(c.gerador, 'simulado');
  assert.equal(c.vistas.length, 4);
});

test('gera vistas simuladas a partir das fotos', async () => {
  const r = await post('/api/vista', { vista: 'costas', fotos: { frente: PNG, costas: PNG }, medidas: MEDIDAS });
  assert.equal(r.status, 200);
  const j = await r.json();
  assert.equal(j.imagem, PNG);
  assert.equal(j.simulado, true);
});

test('valida vista, fotos e medidas', async () => {
  assert.equal((await post('/api/vista', { vista: 'topo', medidas: MEDIDAS })).status, 400);
  assert.equal((await post('/api/vista', { vista: 'frente', fotos: { frente: 'http://x' }, medidas: MEDIDAS })).status, 400);
  const r = await post('/api/vista', { vista: 'frente', medidas: { altura: 90 } });
  assert.equal(r.status, 400);
  assert.match((await r.json()).erro, /Medidas inválidas/);
});

test('prova calcula o tamanho quando não vem informado', async () => {
  const r = await post('/api/provar', { avatar: PNG, peca: { nome: 'Saia', tipo: 'baixo', imagem: PNG }, medidas: { ...MEDIDAS, quadril: 110 } });
  const j = await r.json();
  assert.equal(r.status, 200);
  assert.equal(j.tamanho, 'GG');
  assert.equal(j.simulado, true);
});

test('modelo 3D desligado sem chave', async () => {
  const c = await (await fetch(base + '/api/config')).json();
  assert.equal(c.malha, null);
  assert.equal((await post('/api/malha', { imagem: PNG })).status, 503);
});

test('modelo 3D: cria, consulta e entrega o GLB pelo servidor', async () => {
  const malha = {
    rotulo: 'Falsa',
    async criar({ imagem }) { assert.equal(imagem, PNG); return { id: 'tarefa-1' }; },
    async consultar(id) { return { id, status: 'pronto', progresso: 100, glb: 'https://assets.meshy.ai/m.glb' }; },
    async baixar() { return Buffer.from('glTF'); },
  };
  const s = criarApp({ gerador: simulado, malha });
  await new Promise((ok) => s.listen(0, '127.0.0.1', ok));
  const b = `http://127.0.0.1:${s.address().port}`;
  try {
    const criar = await fetch(b + '/api/malha', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ imagem: PNG }) });
    assert.equal(criar.status, 202);
    assert.deepEqual(await criar.json(), { id: 'tarefa-1' });
    const t = await (await fetch(b + '/api/malha/tarefa-1')).json();
    assert.equal(t.status, 'pronto');
    assert.equal(t.glb, undefined);
    assert.equal(t.arquivo, './api/malha/tarefa-1/arquivo');
    const glb = await fetch(b + t.arquivo.slice(1));
    assert.equal(glb.headers.get('content-type'), 'model/gltf-binary');
    assert.equal(await glb.text(), 'glTF');
    assert.equal((await fetch(b + '/api/malha/../x')).status, 404);
    assert.equal((await fetch(b + '/api/malha', { method: 'POST', body: '{"imagem":"http://x"}' })).status, 400);
  } finally { s.close(); }
});

test('entrega as imagens realistas', async () => {
  const r = await fetch(base + '/midia/provas/vestido-frente.webp');
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('content-type'), 'image/webp');
});
