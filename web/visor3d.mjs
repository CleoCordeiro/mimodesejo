// Visor do modelo 3D realista (GLB texturizado gerado a partir do avatar pela Meshy).
// Mesma ideia do vyra: GLTFLoader + RoomEnvironment, câmera orbital e giro automático.

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export function suportaWebGL() {
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2') || c.getContext('webgl'));
  } catch { return false; }
}

export function criarVisor3D(container) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  container.append(renderer.domElement);

  const cena = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  cena.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const luz = new THREE.DirectionalLight(0xfff4e8, 1.4);
  luz.position.set(1.5, 3, 2.5);
  cena.add(luz, new THREE.HemisphereLight(0xfffaf2, 0xd8c8b8, 0.6));

  const camera = new THREE.PerspectiveCamera(28, 1, 0.01, 100);
  const controles = new OrbitControls(camera, renderer.domElement);
  controles.enableDamping = true;
  controles.enablePan = false;
  controles.autoRotate = true;
  controles.autoRotateSpeed = 1.6;

  const chao = new THREE.Mesh(
    new THREE.CircleGeometry(0.5, 64),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.08 }),
  );
  chao.rotation.x = -Math.PI / 2;
  cena.add(chao);

  let modelo = null;
  let ativo = true;

  function ajustar() {
    const { clientWidth: w, clientHeight: h } = container;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(ajustar).observe(container);
  ajustar();

  renderer.setAnimationLoop(() => {
    if (!ativo) return;
    controles.update();
    renderer.render(cena, camera);
  });

  return {
    async carregar(url) {
      const gltf = await new GLTFLoader().loadAsync(url);
      if (modelo) cena.remove(modelo);
      modelo = gltf.scene;
      // Normaliza: pés no chão, centro no eixo, altura de 1,7 unidade.
      const caixa = new THREE.Box3().setFromObject(modelo);
      const tamanho = caixa.getSize(new THREE.Vector3());
      const escala = 1.7 / (tamanho.y || 1);
      modelo.scale.setScalar(escala);
      caixa.setFromObject(modelo);
      const centro = caixa.getCenter(new THREE.Vector3());
      modelo.position.sub(new THREE.Vector3(centro.x, caixa.min.y, centro.z));
      cena.add(modelo);
      chao.scale.setScalar(Math.max(tamanho.x, tamanho.z) * escala * 1.4);
      controles.target.set(0, 0.88, 0);
      camera.position.set(0, 1.0, 5.2);
      controles.update();
    },
    girar(ligar) { controles.autoRotate = ligar; return ligar; },
    frente() { camera.position.set(0, 1.0, 5.2); controles.update(); },
    pausar(p) { ativo = !p; },
    capturar() { renderer.render(cena, camera); return renderer.domElement.toDataURL('image/png'); },
    get carregado() { return Boolean(modelo); },
  };
}
