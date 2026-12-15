import { test } from 'node:test';
import assert from 'node:assert/strict';
import { criarNanoBanana, extrairImagem } from '../servidor/geracao/nanobanana.mjs';
import { escolherGerador } from '../servidor/geracao/index.mjs';
import { promptAvatar, promptProva } from '../web/prompts.mjs';

const PNG = 'data:image/png;base64,iVBORw0KGgo=';

test('prompt do avatar leva medidas, vista e identidade', () => {
  const t = promptAvatar({ vista: 'perfil', medidas: { altura: 172, busto: 92, cintura: 72, quadril: 100 }, fotos: { frente: PNG, rosto: PNG } });
  assert.match(t, /height 172 cm/);
  assert.match(t, /hip circumference 100 cm/);
  assert.match(t, /side profile/);
  assert.match(t, /front, face close-up/);
});

test('prompt de prova leva tamanho e peça', () => {
  const t = promptProva({ peca: { tecido: 'black wool blazer' }, medidas: { altura: 160, busto: 90, cintura: 70, quadril: 98 }, tamanho: 'G' });
  assert.match(t, /black wool blazer/);
  assert.match(t, /size G/);
});

test('escolhe o gerador pelo ambiente', () => {
  assert.equal(escolherGerador({}).nome, 'simulado');
  assert.equal(escolherGerador({ MIMO_GERADOR: 'nanobanana' }).nome, 'simulado');
  const g = escolherGerador({ GEMINI_API_KEY: 'x' });
  assert.equal(g.nome, 'nanobanana');
  assert.equal(g.modelo, 'gemini-nano-banana-3');
  assert.equal(escolherGerador({ GEMINI_API_KEY: 'x', MIMO_MODELO: 'gemini-3-pro-image' }).modelo, 'gemini-3-pro-image');
});

test('Nano Banana monta a chamada generateContent e lê a imagem', async () => {
  let chamada;
  const fetch = async (url, opcoes) => {
    chamada = { url, opcoes, corpo: JSON.parse(opcoes.body) };
    return { ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: 'ok' }, { inlineData: { mimeType: 'image/png', data: 'QUJD' } }] } }] }) };
  };
  const g = criarNanoBanana({ chave: 'segredo', fetch });
  const r = await g.gerarVista({ vista: 'frente', fotos: { frente: PNG }, medidas: { altura: 168, busto: 90, cintura: 70, quadril: 98 }, modelagem: 'feminino' });
  assert.equal(r.imagem, 'data:image/png;base64,QUJD');
  assert.match(chamada.url, /models\/gemini-nano-banana-3:generateContent$/);
  assert.equal(chamada.opcoes.headers['x-goog-api-key'], 'segredo');
  assert.deepEqual(chamada.corpo.generationConfig.responseModalities, ['IMAGE']);
  assert.equal(chamada.corpo.generationConfig.imageConfig.aspectRatio, '9:16');
  assert.equal(chamada.corpo.contents[0].parts[0].inlineData.mimeType, 'image/png');
});

test('Nano Banana explica respostas sem imagem e erros da API', async () => {
  assert.throws(() => extrairImagem({ promptFeedback: { blockReason: 'SAFETY' } }), /SAFETY/);
  const g = criarNanoBanana({ chave: 'x', fetch: async () => ({ ok: false, status: 429, json: async () => ({ error: { message: 'Quota exceeded' } }) }) });
  await assert.rejects(g.provar({ avatar: PNG, peca: { imagem: PNG }, medidas: {}, tamanho: 'M' }), (e) => e.status === 429 && /Quota/.test(e.message));
});
