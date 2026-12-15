// Utilidades de imagem no navegador: reduzir fotos, ler imagens do site e baixar arquivos.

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

/** Lê uma imagem do próprio site (por exemplo ./midia/...webp) como data URL. */
export async function urlParaDataUrl(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error('Não foi possível carregar a imagem.');
  const blob = await r.blob();
  return new Promise((resolve, reject) => {
    const leitor = new FileReader();
    leitor.onload = () => resolve(leitor.result);
    leitor.onerror = () => reject(leitor.error);
    leitor.readAsDataURL(blob);
  });
}

/** Baixa um data URL. Sem extensão no nome, usa a do tipo da imagem. */
export function baixar(dataUrl, nome) {
  if (!/\.[a-z0-9]{2,4}$/i.test(nome)) {
    const tipo = /^data:image\/(png|jpeg|webp)/.exec(dataUrl)?.[1] ?? 'png';
    nome += `.${tipo === 'jpeg' ? 'jpg' : tipo}`;
  }
  const a = Object.assign(document.createElement('a'), { href: dataUrl, download: nome });
  document.body.append(a);
  a.click();
  a.remove();
}
