// Gerador Nano Banana (modelos de imagem Gemini) pela Gemini API, método generateContent.
// Modelo padrão: gemini-nano-banana-3. Outros compatíveis: gemini-nano-banana-2.1, gemini-3-pro-image.
// Documentação: https://ai.google.dev/gemini-api/docs/generate-content/image-generation

import { promptAvatar, promptProva } from '../../web/prompts.mjs';

const BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

export function separarDataUrl(dataUrl) {
  const m = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl ?? '');
  if (!m) return null;
  return { mimeType: m[1], data: m[2] };
}

export function extrairImagem(resposta) {
  const candidato = resposta?.candidates?.[0];
  for (const parte of candidato?.content?.parts ?? []) {
    const dado = parte.inlineData ?? parte.inline_data;
    if (dado?.data) return `data:${dado.mimeType ?? dado.mime_type ?? 'image/png'};base64,${dado.data}`;
  }
  const motivo = resposta?.promptFeedback?.blockReason || candidato?.finishReason || 'sem imagem na resposta';
  const erro = new Error(`O Nano Banana não devolveu imagem (${motivo}).`);
  erro.status = 502;
  throw erro;
}

export function criarNanoBanana({ chave, modelo = 'gemini-nano-banana-3', resolucao = '2K', fetch: f = globalThis.fetch }) {
  async function gerar(imagens, texto) {
    const partes = imagens.map(separarDataUrl).filter(Boolean).map((d) => ({ inlineData: d }));
    partes.push({ text: texto });
    const corpo = {
      contents: [{ role: 'user', parts: partes }],
      generationConfig: {
        responseModalities: ['IMAGE'],
        imageConfig: { aspectRatio: '9:16', imageSize: resolucao },
      },
    };
    const resp = await f(`${BASE}/${encodeURIComponent(modelo)}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': chave },
      body: JSON.stringify(corpo),
    });
    const json = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      const erro = new Error(json?.error?.message || `Gemini API respondeu ${resp.status}.`);
      erro.status = resp.status === 429 ? 429 : 502;
      throw erro;
    }
    return extrairImagem(json);
  }

  return {
    nome: 'nanobanana',
    rotulo: 'Nano Banana',
    modelo,
    async gerarVista({ vista, fotos = {}, medidas, modelagem, base }) {
      const refs = [base, fotos.frente, fotos.lado, fotos.costas, fotos.rosto].filter(Boolean);
      const texto = promptAvatar({ vista, medidas, modelagem, fotos, comBaseNaFrente: Boolean(base) });
      return { imagem: await gerar(refs, texto) };
    },
    async provar({ avatar, peca, medidas, modelagem, tamanho }) {
      const texto = promptProva({ peca, medidas, modelagem, tamanho });
      return { imagem: await gerar([avatar, peca.imagem], texto) };
    },
  };
}
