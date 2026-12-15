// Imagens realistas geradas com o Nano Banana 3 no Google Flow (veja docs/midia.md).
// Modelos de demonstração em 4 ângulos e provas prontas de 4 looks, no estilo do vyra:
// a pessoa é sempre uma imagem realista e o giro troca de ângulo.

import { VISTAS } from './prompts.mjs';

const vistas = (prefixo) => VISTAS.map((v) => ({ id: v.id, rotulo: v.rotulo, imagem: `./midia/${prefixo}-${v.id}.webp` }));

export const MODELOS = {
  feminino: { nome: 'Modelo de demonstração', vistas: vistas('modelos/feminino') },
  masculino: { nome: 'Modelo de demonstração', vistas: vistas('modelos/masculino') },
};

// Altura de cada linha de medida na vista de frente, em fração da imagem (0 = topo).
// x0 e x1 marcam onde a linha cruza o corpo. Medido nas imagens de midia/modelos.
export const MARCAS = {
  feminino: {
    cabeca: 0.105, pes: 0.93,
    linhas: [
      { id: 'busto', y: 0.335, x0: 0.34, x1: 0.64 },
      { id: 'cintura', y: 0.43, x0: 0.36, x1: 0.62 },
      { id: 'quadril', y: 0.515, x0: 0.33, x1: 0.67 },
    ],
  },
  masculino: {
    cabeca: 0.115, pes: 0.93,
    linhas: [
      { id: 'busto', y: 0.335, x0: 0.32, x1: 0.68 },
      { id: 'cintura', y: 0.45, x0: 0.33, x1: 0.67 },
      { id: 'quadril', y: 0.525, x0: 0.33, x1: 0.67 },
    ],
  },
};

// Provas prontas na modelo feminina. A combinação de peças precisa bater exatamente.
export const LOOKS = [
  { id: 'vestido', nome: 'Vestido Aurora', pecas: ['vestido-aurora'] },
  { id: 'blazer', nome: 'Blazer, top e calça', pecas: ['blazer-atelie', 'top-canelado', 'calca-alfaiataria'] },
  { id: 'camisa-saia', nome: 'Camisa e saia', pecas: ['camisa-seda', 'saia-plissada'] },
  { id: 'regata-calca', nome: 'Top e calça', pecas: ['top-canelado', 'calca-alfaiataria'] },
].map((l) => ({ ...l, modelagem: 'feminino', vistas: vistas(`looks/${l.id}`) }));

/** Devolve a prova pronta para estas peças, ou null. */
export function lookPronto(idsPecas, modelagem = 'feminino') {
  const chave = [...idsPecas].sort().join('+');
  if (!chave) return null;
  return LOOKS.find((l) => l.modelagem === modelagem && [...l.pecas].sort().join('+') === chave) ?? null;
}

/** Look pronto que contém todas estas peças, com o menor número de peças a mais. */
export function lookSugerido(idsPecas, modelagem = 'feminino') {
  if (!idsPecas.length) return null;
  return LOOKS
    .filter((l) => l.modelagem === modelagem && idsPecas.every((id) => l.pecas.includes(id)))
    .sort((a, b) => a.pecas.length - b.pecas.length)[0] ?? null;
}
