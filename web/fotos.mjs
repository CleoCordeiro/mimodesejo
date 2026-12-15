// Utilidades de imagem no navegador: reduzir fotos, converter SVG em PNG e baixar arquivos.

export function lerArquivo(arquivo) {
  return new Promise((resolve, reject) => {
    const leitor = new FileReader();
    leitor.onload = () => resolve(leitor.result);
    leitor.onerror = () => reject(leitor.error);
    leitor.readAsDataURL(arquivo);
  });
}

export function carregarImagem(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Não foi possível abrir a imagem.'));
    img.src = src;
  });
}

/** Reduz a foto para no máximo `lado` px no maior lado e devolve um JPEG em data URL. */
export async function prepararFoto(arquivo, lado = 1536) {
  if (!/^image\/(jpeg|png|webp|heic|heif)$/.test(arquivo.type) && !/\.(jpe?g|png|webp)$/i.test(arquivo.name)) {
    throw new Error('Envie uma foto em JPG, PNG ou WebP.');
  }
  const img = await carregarImagem(await lerArquivo(arquivo));
  const escala = Math.min(1, lado / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.round(img.naturalWidth * escala), h = Math.round(img.naturalHeight * escala);
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0, w, h);
  return { dataUrl: canvas.toDataURL('image/jpeg', 0.9), largura: w, altura: h };
}

/** Rasteriza uma imagem (SVG incluso) sobre fundo claro e devolve PNG em data URL. */
export async function imagemParaPng(src, largura = 768, altura = 1024, fundo = '#ffffff') {
  const img = await carregarImagem(src);
  const canvas = Object.assign(document.createElement('canvas'), { width: largura, height: altura });
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = fundo;
  ctx.fillRect(0, 0, largura, altura);
  const escala = Math.min(largura / (img.naturalWidth || largura), altura / (img.naturalHeight || altura)) * 0.92;
  const w = (img.naturalWidth || largura) * escala, h = (img.naturalHeight || altura) * escala;
  ctx.drawImage(img, (largura - w) / 2, (altura - h) / 2, w, h);
  return canvas.toDataURL('image/png');
}

/** Cor média da área central de uma imagem (para vestir peças enviadas no corpo 3D). */
export async function corMedia(src) {
  const img = await carregarImagem(src);
  const canvas = Object.assign(document.createElement('canvas'), { width: 48, height: 48 });
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, 48, 48);
  const { data } = ctx.getImageData(12, 12, 24, 24);
  let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < data.length; i += 4) {
    const claro = data[i] > 238 && data[i + 1] > 238 && data[i + 2] > 238;
    if (data[i + 3] < 128 || claro) continue;
    r += data[i]; g += data[i + 1]; b += data[i + 2]; n++;
  }
  if (!n) return '#cbb8a6';
  const hex = (v) => Math.round(v / n).toString(16).padStart(2, '0');
  return `#${hex(r)}${hex(g)}${hex(b)}`;
}

export function baixar(dataUrl, nome) {
  const a = Object.assign(document.createElement('a'), { href: dataUrl, download: nome });
  document.body.append(a);
  a.click();
  a.remove();
}
