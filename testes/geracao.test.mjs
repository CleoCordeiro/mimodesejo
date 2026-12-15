import { test } from 'node:test';
import assert from 'node:assert/strict';
import { criarNanoBanana, extrairImagem } from '../servidor/geracao/nanobanana.mjs';
import { escolherGerador, escolherMalha } from '../servidor/geracao/index.mjs';
import { criarMeshy } from '../servidor/geracao/meshy.mjs';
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

test('meshy cria a tarefa e traduz o estado', async () => {
  const chamadas = [];
  const fetch = async (url, opcoes = {}) => {
    chamadas.push({ url: String(url), opcoes });
    if (opcoes.method === 'POST') return new Response(JSON.stringify({ result: 'abc123' }), { status: 202 });
    return new Response(JSON.stringify({ status: 'SUCCEEDED', progress: 100, model_urls: { glb: 'https://assets.meshy.ai/x/model.glb' } }));
  };
  const m = criarMeshy({ chave: 'k', fetch });
  assert.deepEqual(await m.criar({ imagem: PNG }), { id: 'abc123' });
  const corpo = JSON.parse(chamadas[0].opcoes.body);
  assert.equal(corpo.image_url, PNG);
  assert.equal(corpo.pose_mode, 'a-pose');
  assert.deepEqual(corpo.target_formats, ['glb']);
  assert.equal(chamadas[0].opcoes.headers.authorization, 'Bearer k');
  const t = await m.consultar('abc123');
  assert.equal(t.status, 'pronto');
  assert.equal(t.glb, 'https://assets.meshy.ai/x/model.glb');
  await assert.rejects(m.baixar('https://exemplo.com/model.glb'), /inesperado/);
});

test('meshy só liga com chave', () => {
  assert.equal(escolherMalha({}), null);
  assert.equal(escolherMalha({ MESHY_API_KEY: 'k' }).nome, 'meshy');
});
