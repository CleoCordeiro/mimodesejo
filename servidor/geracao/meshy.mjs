// Modelo 3D realista a partir de uma imagem, pela API da Meshy (image-to-3d).
// Usado para transformar o avatar (e o avatar vestido) em um GLB texturizado que gira no palco.
// Documentação: https://docs.meshy.ai/en/api/image-to-3d

const BASE = 'https://api.meshy.ai/openapi/v1/image-to-3d';

export function criarMeshy({ chave, fetch: f = globalThis.fetch, poligonos = 50000 }) {
  const cabecalhos = { authorization: `Bearer ${chave}`, 'content-type': 'application/json' };

  async function chamar(url, opcoes = {}) {
    const resp = await f(url, { ...opcoes, headers: cabecalhos });
    const json = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      const erro = new Error(json?.message || `Meshy respondeu ${resp.status}.`);
      erro.status = resp.status === 429 || resp.status === 402 ? resp.status : 502;
      throw erro;
    }
    return json;
  }

  return {
    nome: 'meshy',
    rotulo: 'Meshy (imagem para 3D)',
    /** Cria a tarefa e devolve o id. `pessoa` pede pose A, útil para animar depois. */
    async criar({ imagem, pessoa = true }) {
      const corpo = {
        image_url: imagem,
        ai_model: 'latest',
        should_texture: true,
        enable_pbr: true,
        should_remesh: true,
        target_polycount: poligonos,
        topology: 'triangle',
        target_formats: ['glb'],
        ...(pessoa ? { pose_mode: 'a-pose' } : {}),
      };
      const r = await chamar(BASE, { method: 'POST', body: JSON.stringify(corpo) });
      return { id: r.result };
    },
    async consultar(id) {
      const t = await chamar(`${BASE}/${encodeURIComponent(id)}`);
      return {
        id,
        status: { SUCCEEDED: 'pronto', FAILED: 'erro', CANCELED: 'erro' }[t.status] ?? 'gerando',
        progresso: t.progress ?? 0,
        glb: t.model_urls?.glb ?? null,
        miniatura: t.thumbnail_url ?? null,
        erro: t.task_error?.message || null,
      };
    },
    /** Baixa o GLB pronto. Aceita só os endereços de arquivos da própria Meshy. */
    async baixar(url) {
      const u = new URL(url);
      if (u.protocol !== 'https:' || !/(^|\.)meshy\.ai$/.test(u.hostname)) throw Object.assign(new Error('Endereço de modelo inesperado.'), { status: 502 });
      const r = await f(u);
      if (!r.ok) throw Object.assign(new Error(`Falha ao baixar o modelo 3D (${r.status}).`), { status: 502 });
      return Buffer.from(await r.arrayBuffer());
    },
  };
}
