// Servidor local do mimodesejo: entrega o site (pasta web) e a API de geração.
// Sem dependências: Node.js 22 ou superior. Rode com `npm start`.

import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { escolherGerador, escolherMalha } from './servidor/geracao/index.mjs';
import { validarMedidas, sugerirTamanho } from './web/medidas.mjs';
import { VISTAS, FOTOS } from './web/prompts.mjs';

const RAIZ = fileURLToPath(new URL('./web/', import.meta.url));
const LIMITE_CORPO = 40 * 1024 * 1024;
const LIMITE_IMAGEM = 12 * 1024 * 1024;
const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.json': 'application/json', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
};

function enviarJson(res, status, dados) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(dados));
}

function lerCorpo(req) {
  return new Promise((resolve, reject) => {
    let tamanho = 0;
    const partes = [];
    req.on('data', (p) => {
      tamanho += p.length;
      if (tamanho > LIMITE_CORPO) {
        reject(Object.assign(new Error('Envio grande demais.'), { status: 413 }));
        req.destroy();
      } else partes.push(p);
    });
    req.on('end', () => {
      try { resolve(JSON.parse(Buffer.concat(partes).toString('utf8') || '{}')); }
      catch { reject(Object.assign(new Error('JSON inválido.'), { status: 400 })); }
    });
    req.on('error', reject);
  });
}

function imagemValida(valor) {
  return typeof valor === 'string' && valor.length <= LIMITE_IMAGEM &&
    /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(valor);
}

function erro(status, mensagem) {
  return Object.assign(new Error(mensagem), { status });
}

function limparFotos(fotos = {}) {
  const saida = {};
  for (const { id } of FOTOS) {
    if (fotos[id] == null) continue;
    if (!imagemValida(fotos[id])) throw erro(400, `A foto "${id}" não é uma imagem válida (PNG, JPEG ou WebP até 12 MB).`);
    saida[id] = fotos[id];
  }
  return saida;
}

function lerMedidas(entrada) {
  const { medidas, erros, valido } = validarMedidas(entrada);
  if (!valido) throw erro(400, `Medidas inválidas: ${Object.values(erros).join(' ')}`);
  return medidas;
}

export function criarApp({ gerador = escolherGerador(), malha = escolherMalha() } = {}) {
  async function api(req, res, caminho) {
    if (req.method === 'GET' && caminho === '/api/config') {
      return enviarJson(res, 200, {
        gerador: gerador.nome, rotulo: gerador.rotulo, modelo: gerador.modelo,
        vistas: VISTAS.map(({ id, rotulo }) => ({ id, rotulo })),
        malha: malha ? malha.rotulo : null,
      });
    }
    if (req.method === 'POST' && caminho === '/api/vista') {
      const corpo = await lerCorpo(req);
      if (!VISTAS.some((v) => v.id === corpo.vista)) throw erro(400, 'Vista desconhecida.');
      const fotos = limparFotos(corpo.fotos);
      if (corpo.base != null && !imagemValida(corpo.base)) throw erro(400, 'Imagem base inválida.');
      const medidas = lerMedidas(corpo.medidas);
      const modelagem = corpo.modelagem === 'masculino' ? 'masculino' : 'feminino';
      const r = await gerador.gerarVista({ vista: corpo.vista, fotos, medidas, modelagem, base: corpo.base ?? null });
      return enviarJson(res, 200, { vista: corpo.vista, ...r });
    }
    if (req.method === 'POST' && caminho === '/api/provar') {
      const corpo = await lerCorpo(req);
      if (!imagemValida(corpo.avatar)) throw erro(400, 'Gere o avatar antes de provar.');
      const peca = corpo.peca ?? {};
      if (!imagemValida(peca.imagem)) throw erro(400, 'A imagem da peça é inválida.');
      const medidas = lerMedidas(corpo.medidas);
      const modelagem = corpo.modelagem === 'masculino' ? 'masculino' : 'feminino';
      const tipo = ['top', 'baixo', 'inteira'].includes(peca.tipo) ? peca.tipo : 'inteira';
      const tamanho = typeof corpo.tamanho === 'string' && /^[A-Z]{1,3}$/.test(corpo.tamanho)
        ? corpo.tamanho : sugerirTamanho(medidas, tipo, modelagem).tamanho;
      const r = await gerador.provar({
        avatar: corpo.avatar,
        peca: { nome: String(peca.nome ?? '').slice(0, 80), tecido: String(peca.tecido ?? '').slice(0, 300), descricao: String(peca.descricao ?? '').slice(0, 300), imagem: peca.imagem, tipo },
        medidas, modelagem, tamanho,
      });
      return enviarJson(res, 200, { tamanho, ...r });
    }
    if (caminho === '/api/malha' || caminho.startsWith('/api/malha/')) return rotaMalha(req, res, caminho);
    throw erro(404, 'Rota não encontrada.');
  }

  // Modelo 3D realista: imagem do avatar -> GLB texturizado (Meshy). O GLB passa pelo servidor
  // para o navegador não depender de CORS nem ver a URL assinada.
  async function rotaMalha(req, res, caminho) {
    if (!malha) throw erro(503, 'Modelo 3D desligado: configure MESHY_API_KEY no arquivo .env.');
    if (req.method === 'POST' && caminho === '/api/malha') {
      const corpo = await lerCorpo(req);
      if (!imagemValida(corpo.imagem)) throw erro(400, 'Envie a imagem do avatar (PNG, JPEG ou WebP).');
      return enviarJson(res, 202, await malha.criar({ imagem: corpo.imagem, pessoa: true }));
    }
    const [, , , id, extra] = caminho.split('/');
    if (req.method !== 'GET' || !/^[A-Za-z0-9-]{6,80}$/.test(id ?? '') || (extra && extra !== 'arquivo')) throw erro(404, 'Rota não encontrada.');
    const tarefa = await malha.consultar(id);
    if (!extra) {
      const { glb, ...resto } = tarefa;
      return enviarJson(res, 200, { ...resto, arquivo: tarefa.status === 'pronto' && glb ? `./api/malha/${id}/arquivo` : null });
    }
    if (tarefa.status !== 'pronto' || !tarefa.glb) throw erro(409, 'O modelo 3D ainda não está pronto.');
    const r = await malha.baixar(tarefa.glb);
    res.writeHead(200, { 'content-type': 'model/gltf-binary', 'cache-control': 'private, max-age=3600' });
    res.end(r);
  }

  async function estatico(req, res, caminho) {
    if (req.method !== 'GET' && req.method !== 'HEAD') throw erro(405, 'Método não permitido.');
    let relativo = decodeURIComponent(caminho);
    if (relativo.endsWith('/')) relativo += 'index.html';
    const arquivo = normalize(join(RAIZ, relativo));
    if (!arquivo.startsWith(RAIZ.endsWith(sep) ? RAIZ : RAIZ + sep)) throw erro(403, 'Acesso negado.');
    const info = await stat(arquivo).catch(() => null);
    if (!info?.isFile()) throw erro(404, 'Arquivo não encontrado.');
    res.writeHead(200, {
      'content-type': TIPOS[extname(arquivo)] ?? 'application/octet-stream',
      'cache-control': arquivo.includes(`${sep}vendor${sep}`) ? 'public, max-age=86400' : 'no-cache',
    });
    res.end(req.method === 'HEAD' ? undefined : await readFile(arquivo));
  }

  return createServer(async (req, res) => {
    const caminho = new URL(req.url, 'http://local').pathname;
    try {
      if (caminho.startsWith('/api/')) await api(req, res, caminho);
      else await estatico(req, res, caminho);
    } catch (e) {
      const status = e.status ?? 500;
      if (status >= 500) console.error('[mimodesejo]', e);
      if (!res.headersSent) enviarJson(res, status, { erro: e.message || 'Erro inesperado.' });
      else res.end();
    }
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try { process.loadEnvFile('.env'); } catch { /* .env é opcional */ }
  const gerador = escolherGerador();
  const malha = escolherMalha();
  const porta = Number(process.env.PORT) || 4180;
  const host = process.env.HOST || '127.0.0.1';
  criarApp({ gerador, malha }).listen(porta, host, () => {
    console.log(`mimodesejo em http://${host}:${porta}  ·  gerador: ${gerador.rotulo}${gerador.modelo ? ` (${gerador.modelo})` : ''}  ·  3D: ${malha ? malha.rotulo : 'desligado'}`);
  });
}
