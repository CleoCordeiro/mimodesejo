// Imagens realistas geradas com o Nano Banana 3 no Google Flow (veja docs/midia.md).
// Modelos de demonstração em 4 ângulos e provas prontas de cada combinação, no estilo do vyra:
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

// Provador tipo jogo: cada combinação de peças tem a sua prova pronta na modelo feminina,
// em 4 fotos (frente, lado esquerdo, costas, lado direito). Clicar numa peça troca na hora.
// Na ordem do giro. Os 3/4 (diagonais) deixam a virada com 45° em vez de 90°; por enquanto só alguns looks têm.
export const VISTAS_PROVA = [
  { id: 'frente', rotulo: 'Frente' },
  { id: 'frente-esq', rotulo: 'Três-quartos esquerdo', diagonal: true },
  { id: 'lado-esq', rotulo: 'Lado esquerdo' },
  { id: 'costas-esq', rotulo: 'Costas, esquerdo', diagonal: true },
  { id: 'costas', rotulo: 'Costas' },
  { id: 'costas-dir', rotulo: 'Costas, direito', diagonal: true },
  { id: 'lado-dir', rotulo: 'Lado direito' },
  { id: 'frente-dir', rotulo: 'Três-quartos direito', diagonal: true },
];

// Nome curto de cada peça no arquivo da prova, na ordem em que aparece no nome.
export const APELIDO = {
  'vestido-aurora': 'vestido',
  'camisa-seda': 'camisa',
  'top-canelado': 'top',
  'calca-alfaiataria': 'calca',
  'saia-plissada': 'saia',
  'blazer-atelie': 'blazer',
};
const ORDEM = ['vestido', 'camisa', 'top', 'calca', 'saia', 'blazer'];

const TODAS = VISTAS_PROVA.filter((v) => !v.diagonal).map((v) => v.id);
const OITO = VISTAS_PROVA.map((v) => v.id);
// Combinações que já têm foto, e quais ângulos cada uma tem. 'base' é a modelo sem peças do catálogo.
export const PROVAS = {
  base: TODAS,
  vestido: TODAS, 'vestido-blazer': TODAS,
  camisa: ['frente'], top: ['frente'], calca: ['frente'], saia: ['frente'], blazer: ['frente'],
  'camisa-calca': TODAS, 'camisa-saia': TODAS, 'top-calca': TODAS, 'top-saia': TODAS,
  'camisa-blazer': TODAS, 'top-blazer': TODAS, 'calca-blazer': TODAS, 'saia-blazer': OITO,
  'camisa-calca-blazer': TODAS, 'camisa-saia-blazer': TODAS, 'top-calca-blazer': TODAS, 'top-saia-blazer': TODAS,
};

/** Nome do arquivo da combinação: 'base' sem peças, null se alguma peça não for do catálogo. */
export function chaveDaProva(idsPecas) {
  const apelidos = idsPecas.map((id) => APELIDO[id]);
  if (apelidos.some((a) => !a)) return null;
  if (!apelidos.length) return 'base';
  return [...new Set(apelidos)].sort((a, b) => ORDEM.indexOf(a) - ORDEM.indexOf(b)).join('-');
}

/** Prova pronta para estas peças, com as fotos de cada ângulo, ou null. */
export function provaPronta(idsPecas, modelagem = 'feminino') {
  if (modelagem !== 'feminino') return null;
  const id = chaveDaProva(idsPecas);
  const vistas = id && PROVAS[id];
  if (!vistas) return null;
  return {
    id,
    vistas: VISTAS_PROVA.filter((v) => vistas.includes(v.id)).map((v) => ({ ...v, imagem: `./midia/provas/${id}-${v.id}.webp` })),
  };
}

/** Todas as fotos de prova, para carregar antes e trocar de roupa sem espera. */
export function todasAsProvas() {
  return Object.entries(PROVAS).flatMap(([id, vistas]) => vistas.map((v) => `./midia/provas/${id}-${v}.webp`));
}
