// Visor da pessoa realista. Cada look tem até 4 fotos (frente, lado esquerdo, costas, lado direito).
// O ângulo é contínuo: ao arrastar, as duas fotos vizinhas se misturam quadro a quadro, a 60 fps,
// como uma câmera passando em volta da pessoa: a foto que sai desliza e desfoca um pouco, a que
// entra chega do outro lado. Ao soltar, o giro segue com a inércia e para na foto
// mais próxima. Trocar de roupa mantém o ângulo e faz uma transição curta entre os looks.

const SEGURAR = 0.9;   // segundos parado em cada ângulo no giro automático
const VIRAR = 0.85;    // segundos de cada virada no giro automático
const TROCA = 0.22;    // segundos da transição entre um look e outro

const suave = (t) => t * t * (3 - 2 * t);
// Mistura longa e suave entre as duas fotos vizinhas; o desfoque no meio esconde a foto dupla.
const mistura = (f) => suave(Math.min(1, Math.max(0, (f - 0.1) / 0.8)));
const DESLIZE = 5;     // % da largura que a foto anda durante a virada
const DESFOQUE = 3;    // px de desfoque no meio da virada

export function criarGiro(elemento, { aoMudar } = {}) {
  const quadro = Object.assign(document.createElement('div'), { className: 'giro__quadro' });
  const fotos = Object.assign(document.createElement('div'), { className: 'giro__fotos' });
  const sobre = Object.assign(document.createElement('div'), { className: 'giro__sobre' });
  quadro.append(fotos, sobre);
  elemento.append(quadro);

  let vistas = [];
  let camada = null;        // { el, imgs } do look atual
  let saindo = [];          // looks anteriores ainda sumindo: { el, inicio }
  let pos = 0;              // ângulo contínuo, em fotos (0 = primeira)
  let velocidade = 0;       // fotos por segundo, para a inércia
  let alvo = null;          // foto onde o giro vai parar
  let automatico = false;
  let fase = 0;             // tempo dentro do ciclo do giro automático
  let baseAuto = 0;         // foto de onde parte a virada atual do giro automático
  let arrasto = null;       // { x, pos, t, ultimoX }
  let indiceAvisado = -1;
  let quadroPedido = 0;
  let ultimo = 0;

  const total = () => vistas.length;
  const embrulhar = (i) => ((i % total()) + total()) % total();
  const maisProxima = () => embrulhar(Math.round(pos));

  function pintar(agora) {
    if (camada && total()) {
      const base = Math.floor(pos);
      const f = pos - base;
      const a = embrulhar(base);
      const b = embrulhar(base + 1);
      const m = mistura(f);
      // com fotos mais próximas (8 ângulos) a virada é menor e precisa de menos deslize e desfoque
      const perto = 4 / Math.max(4, total());
      const borrao = (DESFOQUE * perto * Math.sin(Math.PI * f)).toFixed(2);
      camada.imgs.forEach((img, i) => {
        let o = 0;
        let x = 0;
        if (total() < 2) o = i === a ? 1 : 0;
        else if (i === a) { o = 1 - m; x = -DESLIZE * perto * f; }
        else if (i === b) { o = m; x = DESLIZE * perto * (1 - f); }
        // a de baixo fica opaca para o fundo não aparecer no meio da virada
        if (total() > 1 && i === (m < 0.5 ? a : b)) { img.style.zIndex = '0'; o = 1; } else img.style.zIndex = '1';
        img.style.opacity = o.toFixed(3);
        const mexendo = total() > 1 && f > 0.001 && o > 0;
        img.style.transform = mexendo ? `translateX(${x.toFixed(2)}%) scale(${(1 + 0.05 * Math.sin(Math.PI * f)).toFixed(4)})` : '';
        img.style.filter = mexendo ? `blur(${borrao}px)` : '';
      });
    }
    saindo = saindo.filter((s) => {
      const t = (agora - s.inicio) / (TROCA * 1000);
      if (t >= 1) { s.el.remove(); return false; }
      s.el.style.opacity = (1 - suave(t)).toFixed(3);
      return true;
    });
    if (camada) {
      const t = Math.min(1, (agora - camada.inicio) / (TROCA * 1000));
      camada.el.style.opacity = suave(t).toFixed(3);
    }
    const i = maisProxima();
    if (total() && i !== indiceAvisado) {
      indiceAvisado = i;
      elemento.dataset.vista = vistas[i].id;
      aoMudar?.(vistas[i], i);
    }
  }

  function passo(agora) {
    quadroPedido = 0;
    const dt = Math.min(0.05, (agora - (ultimo || agora)) / 1000);
    ultimo = agora;
    if (!arrasto && total() > 1) {
      if (automatico) {
        fase += dt;
        // cada virada é de 90°: com 8 fotos ela passa direto pela diagonal, sem parar nela
        const salto = total() >= 8 ? total() / 4 : 1;
        if (fase >= SEGURAR + VIRAR) { fase -= SEGURAR + VIRAR; baseAuto += salto; }
        pos = baseAuto + salto * (fase > SEGURAR ? suave(Math.min(1, (fase - SEGURAR) / VIRAR)) : 0);
      } else if (Math.abs(velocidade) > 0.05) {
        pos += velocidade * dt;
        velocidade *= Math.exp(-dt * 5);
      } else if (alvo === null) {
        alvo = Math.round(pos);
      }
      if (!automatico && Math.abs(velocidade) <= 0.05 && alvo !== null) {
        const falta = alvo - pos;
        pos = Math.abs(falta) < 0.002 ? alvo : pos + falta * (1 - Math.exp(-dt * 14));
        if (pos === alvo) alvo = null;
      }
    }
    pintar(agora);
    if (precisaAnimar()) quadroPedido = requestAnimationFrame(passo);
    else ultimo = 0;
  }

  function precisaAnimar() {
    return automatico || arrasto || saindo.length || alvo !== null || Math.abs(velocidade) > 0.05
      || (camada && performance.now() - camada.inicio < TROCA * 1000)
      || (total() > 1 && Math.abs(pos - Math.round(pos)) > 0.001);
  }

  function pedirQuadro() {
    if (!quadroPedido) quadroPedido = requestAnimationFrame(passo);
  }

  function ir(i) {
    if (!total()) return;
    automatico = false;
    velocidade = 0;
    const atual = Math.round(pos);
    const destino = embrulhar(i);
    // vai pelo caminho mais curto até a foto pedida
    let delta = destino - embrulhar(atual);
    if (delta > total() / 2) delta -= total();
    if (delta < -total() / 2) delta += total();
    alvo = atual + delta;
    pedirQuadro();
  }

  function girar(ligar) {
    automatico = Boolean(ligar) && total() > 1;
    if (automatico) { pos = Math.round(pos); baseAuto = pos; fase = 0; alvo = null; velocidade = 0; }
    pedirQuadro();
    return automatico;
  }

  // largura do arrasto para andar uma foto: com mais fotos, cada uma fica mais perto da outra
  const largura = () => Math.max(80, quadro.getBoundingClientRect().width * 0.55 * 4 / Math.max(4, total()));

  elemento.addEventListener('pointerdown', (e) => {
    if (!total()) return;
    const estava = automatico;
    automatico = false;
    if (estava) aoMudar?.(vistas[maisProxima()], maisProxima(), { parouGiro: true });
    arrasto = { x: e.clientX, pos, t: performance.now(), ultimoX: e.clientX };
    velocidade = 0;
    alvo = null;
    elemento.setPointerCapture(e.pointerId);
    pedirQuadro();
  });
  elemento.addEventListener('pointermove', (e) => {
    if (!arrasto || total() < 2) return;
    const agora = performance.now();
    pos = arrasto.pos - (e.clientX - arrasto.x) / largura();
    const dt = Math.max(1, agora - arrasto.t) / 1000;
    velocidade = -(e.clientX - arrasto.ultimoX) / largura() / dt;
    arrasto.t = agora;
    arrasto.ultimoX = e.clientX;
  });
  const soltar = () => {
    if (!arrasto) return;
    if (performance.now() - arrasto.t > 80) velocidade = 0;
    velocidade = Math.max(-6, Math.min(6, velocidade));
    arrasto = null;
    pedirQuadro();
  };
  elemento.addEventListener('pointerup', soltar);
  elemento.addEventListener('pointercancel', soltar);
  elemento.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') { ir(Math.round(pos) - 1); e.preventDefault(); }
    if (e.key === 'ArrowRight') { ir(Math.round(pos) + 1); e.preventDefault(); }
  });

  return {
    /** Troca as fotos. Com manterAngulo, continua no mesmo ângulo (é o que acontece ao trocar de roupa). */
    definir(lista, manterAngulo = false) {
      const anterior = vistas[maisProxima()]?.id;
      const novas = lista.filter((v) => v.imagem);
      const iguais = novas.length === vistas.length && novas.every((v, i) => v.imagem === vistas[i].imagem);
      if (iguais) return;
      vistas = novas;
      const mesmo = manterAngulo ? vistas.findIndex((v) => v.id === anterior) : -1;
      pos = mesmo >= 0 ? mesmo : 0;
      baseAuto = pos;
      fase = 0;
      alvo = null;
      velocidade = 0;
      if (total() < 2) automatico = false;
      if (camada) saindo.push({ el: camada.el, inicio: performance.now() });
      const el = Object.assign(document.createElement('div'), { className: 'giro__look' });
      const imgs = vistas.map((v) => Object.assign(new Image(), {
        src: v.imagem, alt: v.alt ?? `Vista ${v.rotulo.toLowerCase()}`, draggable: false, decoding: 'async',
      }));
      el.append(...imgs);
      el.style.opacity = camada ? '0' : '1';
      camada = { el, imgs, inicio: camada ? performance.now() : -Infinity };
      fotos.append(el);
      indiceAvisado = -1;
      pintar(performance.now());
      pedirQuadro();
    },
    ir,
    irPara(id) { const i = vistas.findIndex((v) => v.id === id); if (i >= 0) ir(i); },
    girar,
    get girando() { return automatico; },
    get total() { return total(); },
    get atual() { return vistas[maisProxima()] ?? null; },
    /** Ângulo contínuo, para testes. */
    get angulo() { return pos; },
    sobre,
  };
}
