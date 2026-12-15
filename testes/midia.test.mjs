import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { MODELOS, MARCAS, PROVAS, APELIDO, chaveDaProva, provaPronta, todasAsProvas } from '../web/midia.mjs';
import { PECAS, camadaDa } from '../web/catalogo.mjs';

const arquivo = (src) => fileURLToPath(new URL(`../web/${src.replace('./', '')}`, import.meta.url));

test('todas as imagens realistas existem', () => {
  const todas = [
    ...Object.values(MODELOS).flatMap((m) => m.vistas).map((x) => x.imagem),
    ...PECAS.map((p) => p.imagem),
    ...todasAsProvas(),
  ];
  for (const src of todas) assert.ok(existsSync(arquivo(src)), `falta ${src}`);
});

/** Todos os looks que o provador deixa montar: o que alternarPeca permite. */
function combinacoesPossiveis() {
  const por = (c) => PECAS.filter((p) => camadaDa(p) === c).map((p) => p.id);
  const looks = [];
  for (const externa of [null, ...por('externa')]) {
    for (const top of [null, ...por('top')]) for (const baixo of [null, ...por('baixo')]) looks.push([top, baixo, externa]);
    for (const inteira of por('inteira')) looks.push([inteira, externa]);
  }
  return looks.map((l) => l.filter(Boolean));
}

test('qualquer combinação de peças do catálogo tem prova pronta, com a frente', () => {
  const looks = combinacoesPossiveis();
  assert.equal(looks.length, 20); // 19 combinações e a modelo sem peças
  for (const ids of looks) {
    const prova = provaPronta(ids);
    assert.ok(prova, `sem prova para ${ids.join(' + ') || 'nenhuma peça'}`);
    assert.equal(prova.vistas[0].id, 'frente');
  }
  assert.equal(new Set(looks.map(chaveDaProva)).size, Object.keys(PROVAS).length);
});

test('a ordem das peças não muda a prova', () => {
  assert.equal(provaPronta(['blazer-atelie', 'saia-plissada', 'top-canelado']).id, 'top-saia-blazer');
  assert.equal(provaPronta(['top-canelado', 'saia-plissada', 'blazer-atelie']).id, 'top-saia-blazer');
  assert.equal(provaPronta([]).id, 'base');
  assert.deepEqual(provaPronta(['vestido-aurora']).vistas.map((v) => v.id), ['frente', 'lado-esq', 'costas', 'lado-dir']);
});

test('peça de fora do catálogo ou modelagem masculina não têm prova pronta', () => {
  assert.equal(provaPronta(['propria-vestido']), null);
  assert.equal(provaPronta(['vestido-aurora'], 'masculino'), null);
  assert.equal(Object.keys(APELIDO).length, PECAS.length);
});

test('marcas de medida ficam dentro da imagem e em ordem', () => {
  for (const m of Object.values(MARCAS)) {
    assert.ok(m.cabeca < m.pes);
    const ys = m.linhas.map((l) => l.y);
    assert.deepEqual(ys, [...ys].sort((a, b) => a - b));
    for (const l of m.linhas) assert.ok(l.y > m.cabeca && l.y < m.pes && l.x0 < l.x1);
  }
});
