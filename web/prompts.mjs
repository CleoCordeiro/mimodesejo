// Textos enviados ao modelo de imagem (Nano Banana) e mostrados no modo manual do Google Flow.
// Os prompts ficam em inglês porque os modelos de imagem seguem instruções detalhadas com mais
// precisão nesse idioma. A interface continua em português.

import { completarMedidas } from './medidas.mjs';

export const VISTAS = [
  { id: 'frente', rotulo: 'Frente', camera: 'front view, facing the camera directly, symmetrical' },
  { id: 'tres-quartos', rotulo: 'Três-quartos', camera: 'three-quarter view, body rotated 45 degrees to the left of the camera' },
  { id: 'perfil', rotulo: 'Perfil', camera: 'side profile view, body rotated 90 degrees, facing left' },
  { id: 'costas', rotulo: 'Costas', camera: 'back view, facing away from the camera' },
];

export const FOTOS = [
  { id: 'frente', rotulo: 'Frente', obrigatoria: true, dica: 'Corpo inteiro, de frente, braços levemente afastados.' },
  { id: 'lado', rotulo: 'Lateral', obrigatoria: false, dica: 'Corpo inteiro, de perfil.' },
  { id: 'costas', rotulo: 'Costas', obrigatoria: false, dica: 'Corpo inteiro, de costas.' },
  { id: 'rosto', rotulo: 'Rosto', obrigatoria: false, dica: 'Close do rosto com boa luz, para fidelidade facial.' },
];

const ESTUDIO = 'seamless warm ivory studio backdrop (#efe8df), soft diffused key light from the front-left, gentle fill, subtle floor shadow, shot on a full-frame camera with an 85mm lens at f/8, sharp focus, true-to-life skin texture, natural colors';

export function medidasEmIngles(m, modelagem = 'feminino') {
  const c = completarMedidas(m);
  return [
    `height ${c.altura} cm`,
    c.peso ? `weight ${c.peso} kg` : null,
    `shoulder width ${c.ombros} cm`,
    `${modelagem === 'masculino' ? 'chest' : 'bust'} circumference ${c.busto} cm`,
    `waist circumference ${c.cintura} cm`,
    `hip circumference ${c.quadril} cm`,
    `thigh circumference ${c.coxa} cm`,
    `upper arm circumference ${c.braco} cm`,
    `inseam ${c.entreperna} cm`,
  ].filter(Boolean).join(', ');
}

function listarReferencias(fotos) {
  const nomes = { frente: 'front', lado: 'side', costas: 'back', rosto: 'face close-up' };
  const presentes = FOTOS.map((f) => f.id).filter((id) => fotos?.[id]);
  if (presentes.length === 0) return 'No reference photos are provided; create a believable person matching the measurements.';
  return `The attached reference photos show the same real person (${presentes.map((id) => nomes[id]).join(', ')}). ` +
    'Preserve their identity exactly: face, skin tone, skin texture, hair, and natural body shape.';
}

/** Prompt para gerar uma vista do avatar (gêmeo digital) a partir das fotos e medidas. */
export function promptAvatar({ vista = 'frente', medidas = {}, modelagem = 'feminino', fotos = {}, comBaseNaFrente = false } = {}) {
  const v = VISTAS.find((x) => x.id === vista) ?? VISTAS[0];
  return [
    'Create an ultra-realistic, full-body studio photograph of a real person to be used as a digital twin in a virtual fitting room.',
    listarReferencias(fotos),
    comBaseNaFrente ? 'The first attached image is the approved front view of this digital twin: keep the same person, base outfit, lighting and framing, changing only the camera angle.' : '',
    `Match these exact body measurements so the proportions are true to life: ${medidasEmIngles(medidas, modelagem)}.`,
    'Outfit: a plain, seamless, nude-toned fitted base layer (sleeveless bodysuit and bike shorts) so the real body silhouette stays visible. Barefoot.',
    'Pose: standing straight in a relaxed A-pose, arms slightly away from the torso, feet hip-width apart, neutral expression.',
    `Camera: ${v.camera}. The whole body is visible from head to toe, centered, with a small margin above the head and below the feet.`,
    `Scene: ${ESTUDIO}.`,
    'Vertical 9:16 composition. No text, no logos, no watermark, no extra people, no accessories.',
  ].filter(Boolean).join('\n');
}

/** Prompt para vestir uma peça no avatar. */
export function promptProva({ peca = {}, medidas = {}, modelagem = 'feminino', tamanho = 'M' } = {}) {
  const descricao = peca.tecido || peca.descricao || peca.nome || 'the garment shown';
  return [
    'Virtual try-on. Image 1 is the customer (a photorealistic digital twin). Image 2 is the garment.',
    `Dress the customer in the garment from Image 2: ${descricao}.`,
    'Reproduce the garment faithfully: same color, fabric, texture, pattern, cut, neckline, sleeves and length. Do not invent logos or details.',
    `The garment is size ${tamanho} and must fit a body with ${medidasEmIngles(medidas, modelagem)}. Show realistic drape, folds where fabric is loose, and gentle tension where it is snug.`,
    'Keep everything else identical to Image 1: the same face, skin, hair, body proportions, pose, camera angle, lighting and ivory studio background. Keep the base layer only where the garment does not cover it.',
    'Ultra-realistic fashion e-commerce photograph, full body, vertical 9:16. No text, no watermark.',
  ].join('\n');
}
