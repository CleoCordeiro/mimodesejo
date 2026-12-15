// Corpo 3D paramétrico: um manequim de ateliê que se ajusta às medidas em tempo real
// e veste as peças do catálogo. Unidades da cena em metros.

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/RoomEnvironment.js';
import { completarMedidas } from './medidas.mjs';

const SEGMENTOS = 56;

// Semieixo maior de uma elipse de perímetro C com razão de profundidade k (Ramanujan).
function semieixo(C, k) {
  return C / (Math.PI * (3 * (1 + k) - Math.sqrt((3 + k) * (1 + 3 * k))));
}

function anel(y, C, k, x = 0, z = 0) {
  const a = semieixo(C, k);
  return { y, a, b: a * k, x, z };
}

// Catmull-Rom uniforme entre quadros-chave, gerando anéis densos.
function interpolar(chaves, passos = 6) {
  const anéis = [];
  const campos = ['y', 'a', 'b', 'x', 'z'];
  for (let i = 0; i < chaves.length - 1; i++) {
    const p0 = chaves[Math.max(i - 1, 0)], p1 = chaves[i], p2 = chaves[i + 1], p3 = chaves[Math.min(i + 2, chaves.length - 1)];
    for (let s = 0; s < passos; s++) {
      const t = s / passos, t2 = t * t, t3 = t2 * t;
      const r = {};
      for (const c of campos) {
        r[c] = 0.5 * ((2 * p1[c]) + (-p0[c] + p2[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * t3);
      }
      anéis.push(r);
    }
  }
  anéis.push({ ...chaves[chaves.length - 1] });
  return anéis;
}

// Malha tubular a partir de anéis elípticos (ordenados de baixo para cima ou ao longo do membro).
function tubo(anéis, { fundo = true, topo = true } = {}) {
  const pos = [];
  const idx = [];
  for (const r of anéis) {
    for (let j = 0; j < SEGMENTOS; j++) {
      const t = (j / SEGMENTOS) * Math.PI * 2;
      pos.push(r.x + Math.cos(t) * r.a, r.y, r.z + Math.sin(t) * r.b);
    }
  }
  // anéis de cima para baixo (pernas, braços) invertem a ordem dos vértices para manter as normais para fora
  const desce = anéis[anéis.length - 1].y < anéis[0].y;
  for (let i = 0; i < anéis.length - 1; i++) {
    for (let j = 0; j < SEGMENTOS; j++) {
      const a = i * SEGMENTOS + j, b = i * SEGMENTOS + ((j + 1) % SEGMENTOS);
      const c = a + SEGMENTOS, d = b + SEGMENTOS;
      if (desce) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
    }
  }
  const tampa = (i, inv) => {
    const invertida = inv !== desce;
    const r = anéis[i];
    const centro = pos.length / 3;
    pos.push(r.x, r.y, r.z);
    for (let j = 0; j < SEGMENTOS; j++) {
      const a = i * SEGMENTOS + j, b = i * SEGMENTOS + ((j + 1) % SEGMENTOS);
      if (invertida) idx.push(centro, b, a); else idx.push(centro, a, b);
    }
  };
  if (fundo) tampa(0, false);
  if (topo) tampa(anéis.length - 1, true);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function inflar(anéis, folga, { de = 0, ate = anéis.length - 1 } = {}) {
  return anéis.slice(de, ate + 1).map((r) => ({ ...r, a: r.a + folga, b: r.b + folga }));
}

function faixaY(anéis, y0, y1) {
  return anéis.filter((r) => r.y >= y0 && r.y <= y1);
}

/** Calcula a anatomia (anéis densos de cada parte) a partir das medidas. */
export function anatomia(medidas) {
  const m = completarMedidas(medidas);
  const H = m.altura / 100;
  const cm = (v) => v / 100;
  const yC = Math.min(cm(m.entreperna), H * 0.5);
  const yH = yC + H * 0.05;
  const yW = Math.max(H * 0.615, yH + H * 0.08);
  const yB = H * 0.72;
  const yS = H * 0.815;
  const yN = H * 0.838;
  const pescoco = cm(m.busto) * 0.37;
  const meioOmbro = cm(m.ombros) / 2;

  const quadril = anel(yH, cm(m.quadril), 0.78, 0, -0.008);
  const cintura = anel(yW, cm(m.cintura), 0.74);
  const busto = anel(yB, cm(m.busto), 0.7, 0, 0.012);
  const largAxila = Math.max(busto.a * 0.96, meioOmbro * 0.86);
  const tronco = interpolar([
    { y: yC - H * 0.03, a: quadril.a * 0.25, b: quadril.b * 0.25, x: 0, z: -0.004 },
    { y: yC - H * 0.008, a: quadril.a * 0.66, b: quadril.b * 0.7, x: 0, z: -0.006 },
    { y: yC + H * 0.02, a: quadril.a * 0.93, b: quadril.b * 0.92, x: 0, z: -0.008 },
    quadril,
    { ...anel((yH + yW) / 2, (cm(m.quadril) + cm(m.cintura)) / 2, 0.76), z: -0.004 },
    cintura,
    { ...anel(H * 0.68, cm(m.busto) * 0.88, 0.7), z: 0.004 },
    busto,
    { y: H * 0.752, a: largAxila, b: busto.b * 0.9, x: 0, z: 0.004 },
    { y: yS - H * 0.022, a: meioOmbro * 0.9, b: busto.b * 0.7, x: 0, z: 0 },
    { y: yS - H * 0.002, a: meioOmbro * 0.74, b: busto.b * 0.56, x: 0, z: 0 },
    { y: yS + H * 0.012, a: meioOmbro * 0.46, b: busto.b * 0.46, x: 0, z: 0 },
    { y: yN, a: pescoco / (2 * Math.PI) * 1.35, b: pescoco / (2 * Math.PI) * 1.2, x: 0, z: 0 },
    { y: H * 0.868, a: pescoco / (2 * Math.PI), b: pescoco / (2 * Math.PI), x: 0, z: 0 },
  ]);

  const rCoxa = cm(m.coxa) / (2 * Math.PI) * 1.02;
  const xPerna = Math.max(rCoxa * 0.98, quadril.a * 0.48);
  const pernas = [-1, 1].map((lado) => interpolar([
    { y: yC + H * 0.03, a: rCoxa * 1.05, b: rCoxa, x: lado * xPerna, z: -0.004 },
    { y: yC - H * 0.03, a: rCoxa, b: rCoxa * 0.97, x: lado * xPerna * 0.97, z: 0 },
    { y: H * 0.36, a: rCoxa * 0.78, b: rCoxa * 0.76, x: lado * xPerna * 0.86, z: 0.002 },
    { y: H * 0.285, a: rCoxa * 0.6, b: rCoxa * 0.62, x: lado * xPerna * 0.78, z: 0.004 },
    { y: H * 0.2, a: rCoxa * 0.64, b: rCoxa * 0.66, x: lado * xPerna * 0.78, z: -0.006 },
    { y: H * 0.1, a: rCoxa * 0.44, b: rCoxa * 0.45, x: lado * xPerna * 0.8, z: -0.002 },
    { y: H * 0.045, a: rCoxa * 0.36, b: rCoxa * 0.38, x: lado * xPerna * 0.8, z: 0 },
  ], 5));

  const rBraco = cm(m.braco) / (2 * Math.PI);
  const braco = interpolar([
    { y: 0.012, a: rBraco * 0.9, b: rBraco * 0.9, x: 0, z: 0 },
    { y: -H * 0.02, a: rBraco * 1.22, b: rBraco * 1.18, x: 0, z: 0 },
    { y: -H * 0.08, a: rBraco * 1.02, b: rBraco, x: 0, z: 0 },
    { y: -H * 0.185, a: rBraco * 0.72, b: rBraco * 0.7, x: 0, z: 0 },
    { y: -H * 0.23, a: rBraco * 0.8, b: rBraco * 0.74, x: 0, z: 0.003 },
    { y: -H * 0.33, a: rBraco * 0.48, b: rBraco * 0.36, x: 0, z: 0.004 },
  ], 5);
  const pivoX = meioOmbro * 0.82;
  const pivoY = yS - H * 0.024;
  const minimoX = quadril.a + rBraco * 0.95;
  const abertura = Math.max(0.07, Math.asin(Math.min(0.6, Math.max(0, (minimoX - pivoX) / (pivoY - yH)))) + 0.02);

  return { m, H, yC, yH, yW, yB, yS, yN, tronco, pernas, braco, pivoX, pivoY, abertura, rBraco, xPerna, rCoxa, quadril, cintura, busto };
}

function montarBracos(an, malha) {
  const grupo = new THREE.Group();
  for (const lado of [-1, 1]) {
    const pivô = new THREE.Group();
    pivô.position.set(lado * an.pivoX, an.pivoY, 0);
    pivô.rotation.z = lado * an.abertura;
    pivô.add(malha(lado));
    grupo.add(pivô);
  }
  return grupo;
}

function construirCorpo(an, material) {
  const g = new THREE.Group();
  const add = (geo) => { const mesh = new THREE.Mesh(geo, material); mesh.castShadow = true; mesh.receiveShadow = true; g.add(mesh); return mesh; };
  add(tubo(an.tronco));
  an.pernas.forEach((p) => add(tubo(p)));
  const H = an.H;
  // pés
  for (const lado of [-1, 1]) {
    const pe = add(new THREE.SphereGeometry(1, 32, 16));
    pe.scale.set(H * 0.022, H * 0.02, H * 0.06);
    pe.position.set(lado * an.xPerna * 0.8, H * 0.02, H * 0.022);
  }
  // braços e mãos
  g.add(montarBracos(an, () => {
    const braço = new THREE.Group();
    const m1 = new THREE.Mesh(tubo(an.braco), material);
    const mao = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), material);
    mao.scale.set(an.rBraco * 0.42, H * 0.052, an.rBraco * 0.95);
    mao.position.set(0, -H * 0.375, 0.004);
    for (const m of [m1, mao]) { m.castShadow = true; braço.add(m); }
    return braço;
  }));
  // cabeça de manequim
  const cabeca = add(new THREE.SphereGeometry(1, 48, 32));
  cabeca.scale.set(H * 0.05, H * 0.066, H * 0.058);
  cabeca.position.set(0, H - H * 0.066, 0.004);
  return g;
}

function materialTecido(cor) {
  const c = new THREE.Color(cor);
  return new THREE.MeshPhysicalMaterial({
    color: c, roughness: 0.82, metalness: 0, side: THREE.DoubleSide, envMapIntensity: 0.7,
    sheen: 0.6, sheenRoughness: 0.6, sheenColor: c.clone().lerp(new THREE.Color('#ffffff'), 0.12),
  });
}

/** Constrói a malha de uma peça sobre a anatomia. */
export function construirPeca(an, forma, cor) {
  const mat = materialTecido(cor);
  const g = new THREE.Group();
  const H = an.H;
  const add = (geo) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
  const torsoEntre = (y0, y1, folga) => inflar(faixaY(an.tronco, y0, y1), folga);
  const manga = (comprimento, folga, abertura = 0) => montarBracos(an, () => {
    const anéis = an.braco.filter((r) => r.y >= -comprimento).map((r, i, arr) => {
      const t = i / Math.max(arr.length - 1, 1);
      return { ...r, a: r.a + folga + abertura * t, b: r.b + folga + abertura * t };
    });
    return new THREE.Mesh(tubo(anéis, { fundo: false, topo: false }), mat);
  });
  const saia = (yTopo, yBainha, roda) => {
    const base = torsoEntre(an.yH, yTopo, 0.006);
    const inicio = base[0] ?? { ...an.quadril, a: an.quadril.a + 0.006, b: an.quadril.b + 0.006 };
    const largura = Math.max(an.quadril.a + 0.012, an.xPerna + an.rCoxa + 0.01);
    const anéis = [];
    const passos = 20;
    for (let i = 1; i <= passos; i++) {
      const t = i / passos;
      const e = t * t * (3 - 2 * t);
      const q = Math.min(1, t * 4);
      const encaixe = q * q * (3 - 2 * q);
      anéis.push({
        y: an.yH - (an.yH - yBainha) * t,
        a: inicio.a + (largura - inicio.a) * encaixe + roda * e,
        b: inicio.b + (an.quadril.b + 0.016 - inicio.b) * encaixe + roda * 0.8 * e,
        x: 0, z: inicio.z,
      });
    }
    return [...anéis.reverse(), ...base];
  };

  const alcas = () => {
    for (const lado of [-1, 1]) {
      const alca = add(new THREE.CylinderGeometry(0.0035, 0.0035, H * 0.09, 8));
      alca.position.set(lado * an.busto.a * 0.45, an.yB + H * 0.065, 0.02);
      alca.rotation.z = lado * 0.12;
    }
  };

  switch (forma) {
    case 'vestido': {
      add(tubo(saia(an.yB + H * 0.02, H * 0.27, H * 0.06), { fundo: false, topo: false }));
      alcas();
      break;
    }
    case 'saia':
      add(tubo(saia(an.yW + H * 0.005, H * 0.25, H * 0.05), { fundo: false, topo: false }));
      break;
    case 'calca': {
      add(tubo(torsoEntre(an.yC - H * 0.04, an.yW + H * 0.01, 0.008), { fundo: true, topo: false }));
      for (const perna of an.pernas) {
        const anéis = perna.filter((r) => r.y >= H * 0.02).map((r) => {
          const t = 1 - (r.y - H * 0.02) / (an.yC + H * 0.03 - H * 0.02);
          const largura = 0.01 + Math.max(0, t) * H * 0.022;
          return { ...r, a: r.a + largura, b: r.b + largura };
        });
        anéis.unshift({ ...anéis[0], y: H * 0.012 });
        add(tubo(anéis, { fundo: false, topo: false }));
      }
      break;
    }
    case 'regata':
      add(tubo(torsoEntre(an.yW - H * 0.03, an.yB + H * 0.03, 0.005), { fundo: false, topo: false }));
      alcas();
      break;
    case 'camisa':
      add(tubo(torsoEntre(an.yH - H * 0.01, an.yN + H * 0.004, 0.011), { fundo: false, topo: false }));
      g.add(manga(H * 0.33, 0.009, 0.006));
      break;
    case 'blazer':
      add(tubo(torsoEntre(an.yC + H * 0.01, an.yS + H * 0.006, 0.017), { fundo: false, topo: false }));
      g.add(manga(H * 0.325, 0.014, 0.008));
      break;
    default:
      break;
  }
  return g;
}

function linhaDeMedida(r, cor) {
  const geo = new THREE.TorusGeometry(1, 0.0028 / Math.max(r.a, 0.01), 8, 96);
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: 0.85 }));
  mesh.rotation.x = Math.PI / 2;
  mesh.scale.set(r.a + 0.006, r.b + 0.006, r.a + 0.006);
  mesh.position.set(r.x, r.y, r.z);
  return mesh;
}

export function suportaWebGL() {
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2') || c.getContext('webgl'));
  } catch { return false; }
}

/** Cria o palco 3D dentro de `container`. */
export function criarProvador3D(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  container.appendChild(renderer.domElement);

  const cena = new THREE.Scene();
  cena.background = new THREE.Color('#ece4da');
  const pmrem = new THREE.PMREMGenerator(renderer);
  cena.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  cena.environmentIntensity = 0.55;

  const camera = new THREE.PerspectiveCamera(28, 1, 0.05, 40);
  const controles = new OrbitControls(camera, renderer.domElement);
  controles.enableDamping = true;
  controles.enablePan = false;
  controles.minPolarAngle = Math.PI * 0.2;
  controles.maxPolarAngle = Math.PI * 0.58;
  controles.autoRotateSpeed = 1.6;

  const chave = new THREE.DirectionalLight('#fff4ea', 2.2);
  chave.position.set(1.6, 3.2, 2.4);
  chave.castShadow = true;
  chave.shadow.mapSize.set(2048, 2048);
  chave.shadow.camera.left = -1.2; chave.shadow.camera.right = 1.2;
  chave.shadow.camera.top = 2.4; chave.shadow.camera.bottom = -0.4;
  chave.shadow.bias = -0.0004;
  chave.shadow.radius = 6;
  cena.add(chave);
  const recorte = new THREE.DirectionalLight('#f3dccb', 1.3);
  recorte.position.set(-2.2, 2.4, -2.6);
  cena.add(recorte);
  cena.add(new THREE.HemisphereLight('#fffaf4', '#cbb8a6', 0.5));

  const chao = new THREE.Mesh(new THREE.CircleGeometry(6, 64), new THREE.ShadowMaterial({ opacity: 0.16 }));
  chao.rotation.x = -Math.PI / 2;
  chao.receiveShadow = true;
  cena.add(chao);
  const pedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.44, 0.012, 96),
    new THREE.MeshPhysicalMaterial({ color: '#d9c6b0', roughness: 0.35, metalness: 0.15, clearcoat: 0.6 }),
  );
  pedestal.position.y = 0.006;
  pedestal.receiveShadow = true;
  cena.add(pedestal);

  const pele = new THREE.MeshPhysicalMaterial({ color: '#ead8c6', roughness: 0.5, clearcoat: 0.18, clearcoatRoughness: 0.6, sheen: 0.25, sheenColor: new THREE.Color('#fff1e4') });
  const raiz = new THREE.Group();
  raiz.position.y = 0.012;
  cena.add(raiz);

  let an = null;
  let corpo = null;
  let roupas = new THREE.Group();
  let linhas = new THREE.Group();
  let pecas = [];
  let mostrarLinhas = false;
  let alturaAnterior = null;

  function descartar(obj) {
    obj.traverse((o) => {
      o.geometry?.dispose();
      if (o.material && o.material !== pele) o.material.dispose();
    });
  }

  function enquadrar() {
    const H = an.H;
    controles.target.set(0, H * 0.47, 0);
    const dist = (H * 1.34) / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / Math.min(1, camera.aspect * 1.6);
    controles.minDistance = dist * 0.35;
    controles.maxDistance = dist * 1.6;
    camera.position.set(0, H * 0.53, dist);
    controles.update();
  }

  function reconstruirRoupas() {
    raiz.remove(roupas); descartar(roupas);
    roupas = new THREE.Group();
    for (const p of pecas) roupas.add(construirPeca(an, p.forma, p.cor));
    raiz.add(roupas);
  }

  function reconstruirLinhas() {
    raiz.remove(linhas); descartar(linhas);
    linhas = new THREE.Group();
    if (mostrarLinhas) {
      for (const r of [an.busto, an.cintura, an.quadril]) linhas.add(linhaDeMedida(r, '#9c6f55'));
    }
    raiz.add(linhas);
  }

  function atualizar(medidas) {
    an = anatomia(medidas);
    if (corpo) { raiz.remove(corpo); descartar(corpo); }
    corpo = construirCorpo(an, pele);
    raiz.add(corpo);
    reconstruirRoupas();
    reconstruirLinhas();
    if (alturaAnterior === null || Math.abs(alturaAnterior - an.H) > 0.08) enquadrar();
    else controles.target.y = an.H * 0.47;
    alturaAnterior = an.H;
  }

  function redimensionar() {
    const { clientWidth: w, clientHeight: h } = container;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (an) enquadrar();
  }
  const ro = new ResizeObserver(redimensionar);
  ro.observe(container);

  let ativo = true;
  let quadro = 0;
  function laco() {
    quadro = requestAnimationFrame(laco);
    if (!ativo) return;
    controles.update();
    renderer.render(cena, camera);
  }
  laco();

  return {
    atualizar,
    vestir(lista) { pecas = lista.filter(Boolean); if (an) reconstruirRoupas(); },
    linhas(valor) { mostrarLinhas = valor; if (an) reconstruirLinhas(); },
    girar(valor) { controles.autoRotate = valor; return controles.autoRotate; },
    frente() { controles.autoRotate = false; if (an) enquadrar(); },
    pausar(valor) { ativo = !valor; },
    capturar() { renderer.render(cena, camera); return renderer.domElement.toDataURL('image/png'); },
    destruir() {
      cancelAnimationFrame(quadro); ro.disconnect(); controles.dispose();
      descartar(raiz); pmrem.dispose(); renderer.dispose(); renderer.domElement.remove();
    },
  };
}
