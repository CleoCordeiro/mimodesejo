import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { MODELOS, LOOKS, MARCAS, lookPronto, lookSugerido } from '../web/midia.mjs';
import { PECAS, camadaDa } from '../web/catalogo.mjs';

const arquivo = (src) => fileURLToPath(new URL(`../web/${src.replace('./', '')}`, import.meta.url));

test('todas as imagens realistas existem', () => {
  const todas = [
    ...Object.values(MODELOS).flatMap((m) => m.vistas),
    ...LOOKS.flatMap((l) => l.vistas),
    ...PECAS,
  ].map((x) => x.imagem);
  assert.equal(todas.length, 8 + 16 + 6);
  for (const src of todas) assert.ok(existsSync(arquivo(src)), `falta ${src}`);
});

test('acha a prova pronta pela combinação de peças, em qualquer ordem', () => {
  assert.equal(lookPronto(['vestido-aurora']).id, 'vestido');
  assert.equal(lookPronto(['calca-alfaiataria', 'top-canelado']).id, 'regata-calca');
  assert.equal(lookPronto(['top-canelado', 'blazer-atelie', 'calca-alfaiataria']).id, 'blazer');
  assert.equal(lookPronto(['saia-plissada', 'camisa-seda']).id, 'camisa-saia');
  assert.equal(lookPronto(['blazer-atelie', 'saia-plissada']), null);
  assert.equal(lookPronto([]), null);
  assert.equal(lookPronto(['vestido-aurora'], 'masculino'), null);
});

test('peças de cada look existem no catálogo e cabem juntas', () => {
  for (const l of LOOKS) {
    const camadas = l.pecas.map((id) => camadaDa(PECAS.find((p) => p.id === id)));
    assert.equal(new Set(camadas).size, camadas.length, `camadas repetidas em ${l.id}`);
  }
  assert.equal(camadaDa(PECAS.find((p) => p.id === 'blazer-atelie')), 'externa');
});

test('marcas de medida ficam dentro da imagem e em ordem', () => {
  for (const m of Object.values(MARCAS)) {
    assert.ok(m.cabeca < m.pes);
    const ys = m.linhas.map((l) => l.y);
    assert.deepEqual(ys, [...ys].sort((a, b) => a - b));
    for (const l of m.linhas) assert.ok(l.y > m.cabeca && l.y < m.pes && l.x0 < l.x1);
  }
});

test('sugere o look mais curto que contém as peças escolhidas', () => {
  assert.equal(lookSugerido(['camisa-seda']).id, 'camisa-saia');
  assert.equal(lookSugerido(['top-canelado']).id, 'regata-calca');
  assert.equal(lookSugerido(['blazer-atelie']).id, 'blazer');
  assert.equal(lookSugerido(['blazer-atelie', 'saia-plissada']), null);
});
