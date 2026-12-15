// Medidas corporais: campos, validação e sugestão de tamanho.
// Este módulo roda no navegador e no servidor (sem dependências).

export const CAMPOS = [
  { id: 'altura', rotulo: 'Altura', unidade: 'cm', min: 140, max: 210, padrao: 168, obrigatorio: true,
    dica: 'Descalço, encostado na parede, do chão ao topo da cabeça.' },
  { id: 'peso', rotulo: 'Peso', unidade: 'kg', min: 35, max: 200, padrao: 62, obrigatorio: false,
    dica: 'Opcional. Ajuda a IA a acertar o volume do corpo.' },
  { id: 'ombros', rotulo: 'Ombros', unidade: 'cm', min: 30, max: 60, padrao: 39, obrigatorio: false,
    dica: 'Largura de uma ponta do ombro à outra, pelas costas.' },
  { id: 'busto', rotulo: 'Busto / tórax', unidade: 'cm', min: 70, max: 160, padrao: 90, obrigatorio: true,
    dica: 'Fita na parte mais cheia do peito, paralela ao chão.' },
  { id: 'cintura', rotulo: 'Cintura', unidade: 'cm', min: 50, max: 160, padrao: 70, obrigatorio: true,
    dica: 'Na parte mais fina do tronco, acima do umbigo.' },
  { id: 'quadril', rotulo: 'Quadril', unidade: 'cm', min: 70, max: 170, padrao: 98, obrigatorio: true,
    dica: 'Na parte mais larga do quadril, passando pelo bumbum.' },
  { id: 'coxa', rotulo: 'Coxa', unidade: 'cm', min: 35, max: 90, padrao: 56, obrigatorio: false,
    dica: 'Na parte mais grossa da coxa.' },
  { id: 'braco', rotulo: 'Braço', unidade: 'cm', min: 18, max: 55, padrao: 27, obrigatorio: false,
    dica: 'Circunferência no meio do braço, relaxado.' },
  { id: 'entreperna', rotulo: 'Entreperna', unidade: 'cm', min: 55, max: 105, padrao: 77, obrigatorio: false,
    dica: 'Da virilha até o chão, por dentro da perna.' },
];

export const MODELAGENS = {
  feminino: {
    rotulo: 'Feminina',
    tamanhos: ['PP', 'P', 'M', 'G', 'GG', 'XG'],
    // limite superior de cada tamanho, em cm
    limites: {
      busto:   [84, 89, 95, 101, 108, 116],
      cintura: [66, 71, 77, 83, 90, 98],
      quadril: [92, 97, 103, 109, 116, 124],
    },
  },
  masculino: {
    rotulo: 'Masculina',
    tamanhos: ['P', 'M', 'G', 'GG', 'XG'],
    limites: {
      busto:   [94, 101, 108, 115, 122],
      cintura: [82, 89, 96, 103, 110],
      quadril: [96, 102, 108, 114, 120],
    },
  },
};

// Quais medidas decidem o tamanho de cada tipo de peça.
const MEDIDAS_POR_TIPO = {
  top: ['busto'],
  baixo: ['cintura', 'quadril'],
  inteira: ['busto', 'cintura', 'quadril'],
};

export function medidasPadrao() {
  return Object.fromEntries(CAMPOS.map((c) => [c.id, c.padrao]));
}

/** Converte valores de formulário em números e devolve { medidas, erros }. */
export function validarMedidas(entrada = {}) {
  const medidas = {};
  const erros = {};
  for (const campo of CAMPOS) {
    const bruto = entrada[campo.id];
    if (bruto === undefined || bruto === null || String(bruto).trim() === '') {
      if (campo.obrigatorio) erros[campo.id] = `Informe ${campo.rotulo.toLowerCase()}.`;
      continue;
    }
    const valor = Number(String(bruto).replace(',', '.'));
    if (!Number.isFinite(valor)) {
      erros[campo.id] = 'Use apenas números.';
    } else if (valor < campo.min || valor > campo.max) {
      erros[campo.id] = `Entre ${campo.min} e ${campo.max} ${campo.unidade}.`;
    } else {
      medidas[campo.id] = Math.round(valor * 10) / 10;
    }
  }
  if (medidas.entreperna && medidas.altura && medidas.entreperna > medidas.altura * 0.55) {
    erros.entreperna = 'A entreperna parece longa demais para essa altura.';
  }
  return { medidas, erros, valido: Object.keys(erros).length === 0 };
}

/** Preenche medidas que faltam com estimativas proporcionais. */
export function completarMedidas(m) {
  const altura = m.altura ?? 168;
  const quadril = m.quadril ?? 98;
  const busto = m.busto ?? 90;
  return {
    altura,
    peso: m.peso ?? null,
    busto,
    cintura: m.cintura ?? 70,
    quadril,
    ombros: m.ombros ?? Math.round(altura * 0.232),
    coxa: m.coxa ?? Math.round(quadril * 0.57),
    braco: m.braco ?? Math.round(busto * 0.3),
    entreperna: m.entreperna ?? Math.round(altura * 0.46),
  };
}

/** Sugere o tamanho brasileiro para um tipo de peça ('top', 'baixo' ou 'inteira'). */
export function sugerirTamanho(medidas, tipo = 'inteira', modelagem = 'feminino') {
  const tabela = MODELAGENS[modelagem] ?? MODELAGENS.feminino;
  const chaves = MEDIDAS_POR_TIPO[tipo] ?? MEDIDAS_POR_TIPO.inteira;
  let indice = 0;
  let foraDaTabela = false;
  for (const chave of chaves) {
    const valor = medidas[chave];
    if (!Number.isFinite(valor)) continue;
    const limites = tabela.limites[chave];
    let i = limites.findIndex((lim) => valor <= lim);
    if (i === -1) { i = limites.length - 1; foraDaTabela = true; }
    indice = Math.max(indice, i);
  }
  return { tamanho: tabela.tamanhos[indice], foraDaTabela };
}

/** Descrição curta das medidas, usada nos prompts de geração. */
export function descreverMedidas(m) {
  const c = completarMedidas(m);
  const partes = [
    `altura ${c.altura} cm`,
    c.peso ? `peso ${c.peso} kg` : null,
    `ombros ${c.ombros} cm de largura`,
    `busto/tórax ${c.busto} cm`,
    `cintura ${c.cintura} cm`,
    `quadril ${c.quadril} cm`,
    `coxa ${c.coxa} cm`,
    `braço ${c.braco} cm`,
    `entreperna ${c.entreperna} cm`,
  ];
  return partes.filter(Boolean).join(', ');
}
