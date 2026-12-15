// Peças de demonstração do provador. Preços ilustrativos.
// tipo: decide a tabela de tamanho (top, baixo, inteira)
// camada: 'externa' para peças que vão por cima (blazer), as outras ocupam o próprio tipo
// Fotos de produto geradas com o Nano Banana 3 no Google Flow.

export const PECAS = [
  {
    id: 'vestido-aurora', nome: 'Vestido Aurora', tipo: 'inteira', forma: 'vestido',
    cor: '#c9a28c', preco: 489, imagem: './midia/pecas/vestido-aurora.webp',
    descricao: 'Vestido midi em cetim fluido, alças finas e caimento enviesado.',
    tecido: 'champagne rose satin, bias cut, fluid drape, thin spaghetti straps, midi length',
  },
  {
    id: 'blazer-atelie', nome: 'Blazer Ateliê', tipo: 'top', forma: 'blazer', camada: 'externa',
    cor: '#1f1d1b', preco: 659, imagem: './midia/pecas/blazer-atelie.webp',
    descricao: 'Blazer de alfaiataria em lã fria, lapela entalhada e dois botões.',
    tecido: 'black tailored wool blazer, notched lapels, two buttons, structured shoulders, hip length',
  },
  {
    id: 'camisa-seda', nome: 'Camisa Seda', tipo: 'top', forma: 'camisa',
    cor: '#efe6d8', preco: 379, imagem: './midia/pecas/camisa-seda.webp',
    descricao: 'Camisa de seda marfim, gola clássica e mangas longas com punho.',
    tecido: 'ivory silk shirt, classic collar, long sleeves with cuffs, soft sheen, relaxed fit',
  },
  {
    id: 'top-canelado', nome: 'Top Canelado', tipo: 'top', forma: 'regata',
    cor: '#b5694a', preco: 189, imagem: './midia/pecas/top-canelado.webp',
    descricao: 'Regata canelada terracota, decote arredondado e modelagem justa.',
    tecido: 'terracotta ribbed knit tank top, scoop neckline, fitted, waist length',
  },
  {
    id: 'calca-alfaiataria', nome: 'Calça Alfaiataria', tipo: 'baixo', forma: 'calca',
    cor: '#a7825f', preco: 449, imagem: './midia/pecas/calca-alfaiataria.webp',
    descricao: 'Calça pantalona caramelo, cintura alta e vinco marcado.',
    tecido: 'camel high-waisted wide-leg tailored trousers, pressed crease, full length',
  },
  {
    id: 'saia-plissada', nome: 'Saia Plissada', tipo: 'baixo', forma: 'saia',
    cor: '#6e2a35', preco: 329, imagem: './midia/pecas/saia-plissada.webp',
    descricao: 'Saia midi plissada bordô, cós largo e movimento leve.',
    tecido: 'burgundy pleated midi skirt, wide waistband, light flowing movement',
  },
];

export function pecaPorId(id) {
  return PECAS.find((p) => p.id === id) ?? null;
}

export function formatarPreco(valor) {
  return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

/** Onde a peça entra no look: externa, top, baixo ou inteira. */
export function camadaDa(peca) {
  return peca.camada ?? peca.tipo;
}
