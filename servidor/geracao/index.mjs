// Camada de geração plugável.
// Cada gerador implementa:
//   gerarVista({ vista, fotos, medidas, modelagem, base }) -> { imagem: dataURL } | { imagem: null, simulado: true }
//   provar({ avatar, peca, medidas, modelagem, tamanho })   -> { imagem: dataURL } | { imagem: null, simulado: true }
// Para trocar de motor, escolha MIMO_GERADOR no arquivo .env ou crie um novo arquivo nesta pasta.

import simulado from './simulado.mjs';
import { criarNanoBanana } from './nanobanana.mjs';

export function escolherGerador(env = process.env, opcoes = {}) {
  const nome = (env.MIMO_GERADOR || (env.GEMINI_API_KEY ? 'nanobanana' : 'simulado')).toLowerCase();
  if (nome === 'nanobanana') {
    if (!env.GEMINI_API_KEY) {
      console.warn('[mimodesejo] MIMO_GERADOR=nanobanana, mas GEMINI_API_KEY está vazio. Usando o gerador simulado.');
      return simulado;
    }
    return criarNanoBanana({
      chave: env.GEMINI_API_KEY,
      modelo: env.MIMO_MODELO || 'gemini-nano-banana-3',
      resolucao: env.MIMO_RESOLUCAO || '2K',
      fetch: opcoes.fetch,
    });
  }
  return simulado;
}
