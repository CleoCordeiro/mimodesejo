// Visor de vistas realistas: arraste para girar entre frente, três-quartos, perfil e costas.

export function criarGiro(elemento, { aoMudar } = {}) {
  let vistas = [];
  let indice = 0;
  let inicioX = null;
  let acumulado = 0;
  const PASSO = 70;

  function desenhar() {
    elemento.querySelectorAll('img').forEach((img, i) => img.classList.toggle('ativa', i === indice));
    aoMudar?.(vistas[indice], indice);
  }

  function ir(i) {
    if (!vistas.length) return;
    indice = (i + vistas.length) % vistas.length;
    desenhar();
  }

  elemento.addEventListener('pointerdown', (e) => {
    if (!vistas.length) return;
    inicioX = e.clientX; acumulado = 0;
    elemento.setPointerCapture(e.pointerId);
  });
  elemento.addEventListener('pointermove', (e) => {
    if (inicioX === null) return;
    const dx = e.clientX - inicioX;
    if (Math.abs(dx - acumulado) >= PASSO) {
      const passos = Math.trunc((dx - acumulado) / PASSO);
      acumulado += passos * PASSO;
      ir(indice - passos);
    }
  });
  const soltar = () => { inicioX = null; };
  elemento.addEventListener('pointerup', soltar);
  elemento.addEventListener('pointercancel', soltar);
  elemento.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') { ir(indice - 1); e.preventDefault(); }
    if (e.key === 'ArrowRight') { ir(indice + 1); e.preventDefault(); }
  });

  return {
    definir(lista, manterIndice = false) {
      vistas = lista.filter((v) => v.imagem);
      if (!manterIndice) indice = 0;
      indice = Math.min(indice, Math.max(vistas.length - 1, 0));
      elemento.replaceChildren(...vistas.map((v) => Object.assign(new Image(), { src: v.imagem, alt: `Avatar realista: ${v.rotulo}`, draggable: false })));
      desenhar();
    },
    mostrarImagem(imagem, rotulo) {
      this.definir([{ id: 'unica', rotulo, imagem }]);
    },
    ir,
    proxima() { ir(indice + 1); },
    anterior() { ir(indice - 1); },
    get total() { return vistas.length; },
    get atual() { return vistas[indice] ?? null; },
  };
}
