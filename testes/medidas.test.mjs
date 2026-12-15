import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validarMedidas, sugerirTamanho, completarMedidas, medidasPadrao } from '../web/medidas.mjs';

test('aceita as medidas padrão', () => {
  const { valido, medidas } = validarMedidas(medidasPadrao());
  assert.equal(valido, true);
  assert.equal(medidas.altura, 168);
});

test('aceita vírgula decimal e aponta campos fora da faixa', () => {
  const { medidas, erros, valido } = validarMedidas({ altura: '170,5', busto: '300', cintura: '', quadril: '100' });
  assert.equal(valido, false);
  assert.equal(medidas.altura, 170.5);
  assert.match(erros.busto, /Entre 70 e 160/);
  assert.match(erros.cintura, /Informe/);
});

test('recusa entreperna incompatível com a altura', () => {
  const { erros } = validarMedidas({ altura: 150, busto: 90, cintura: 70, quadril: 98, entreperna: 100 });
  assert.ok(erros.entreperna);
});

test('sugere tamanho pela maior medida relevante', () => {
  const m = { busto: 88, cintura: 70, quadril: 108 };
  assert.equal(sugerirTamanho(m, 'top').tamanho, 'P');
  assert.equal(sugerirTamanho(m, 'baixo').tamanho, 'G');
  assert.equal(sugerirTamanho(m, 'inteira').tamanho, 'G');
  assert.deepEqual(sugerirTamanho({ busto: 130 }, 'top'), { tamanho: 'XG', foraDaTabela: true });
  assert.equal(sugerirTamanho({ busto: 100 }, 'top', 'masculino').tamanho, 'M');
});

test('completa medidas opcionais com proporções', () => {
  const c = completarMedidas({ altura: 180, busto: 100, cintura: 80, quadril: 100 });
  assert.equal(c.ombros, Math.round(180 * 0.232));
  assert.equal(c.entreperna, Math.round(180 * 0.46));
});
