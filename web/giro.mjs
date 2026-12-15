// Visor da pessoa realista: arraste (ou use as setas) para girar entre frente, três-quartos,
// perfil e costas. As imagens ficam num quadro 9:16 para que as marcas de medida caiam no corpo.

export function criarGiro(elemento, { aoMudar } = {}) {
  const quadro = Object.assign(document.createElement('div'), { className: 'giro__quadro' });
  const fotos = Object.assign(document.createElement('div'), { className: 'giro__fotos' });
  const sobre = Object.assign(document.createElement('div'), { className: 'giro__sobre' });
  quadro.append(fotos, sobre);
  elemento.append(quadro);

  let vistas = [];
  let indice = 0;
  let inicioX = null;
  let acumulado = 0;
  let relogio = null;
  const PASSO = 60;

  function desenhar() {
    fotos.querySelectorAll('img').forEach((img, i) => img.classList.toggle('ativa', i === indice));
    elemento.dataset.vista = vistas[indice]?.id ?? '';
    aoMudar?.(vistas[indice], indice);
  }

  function ir(i) {
    if (!vistas.length) return;
    indice = (i + vistas.length) % vistas.length;
    desenhar();
  }

  function girar(ligar) {
    clearInterval(relogio);
    relogio = ligar && vistas.length > 1 ? setInterval(() => ir(indice + 1), 1100) : null;
    return Boolean(relogio);
  }

  elemento.addEventListener('pointerdown', (e) => {
    if (!vistas.length) return;
    girar(false);
    aoMudar?.(vistas[indice], indice, { parouGiro: true });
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
    /** Troca as vistas. Com manterAngulo, continua no mesmo ângulo (útil ao trocar de look). */
    definir(lista, manterAngulo = false) {
      const anterior = vistas[indice]?.id;
      vistas = lista.filter((v) => v.imagem);
      const mesmo = manterAngulo ? vistas.findIndex((v) => v.id === anterior) : -1;
      indice = mesmo >= 0 ? mesmo : 0;
      fotos.replaceChildren(...vistas.map((v) => Object.assign(new Image(), {
        src: v.imagem, alt: v.alt ?? `Vista ${v.rotulo.toLowerCase()}`, draggable: false, decoding: 'async',
      })));
      if (vistas.length < 2) girar(false);
      desenhar();
    },
    ir,
    irPara(id) { const i = vistas.findIndex((v) => v.id === id); if (i >= 0) ir(i); },
    girar,
    get girando() { return Boolean(relogio); },
    get total() { return vistas.length; },
    get atual() { return vistas[indice] ?? null; },
    sobre,
  };
}
