import { CAMPOS, medidasPadrao, validarMedidas, completarMedidas, sugerirTamanho } from './medidas.mjs';
import { FOTOS, VISTAS, promptAvatar, promptProva } from './prompts.mjs';
import { PECAS, formatarPreco, camadaDa } from './catalogo.mjs';
import { MODELOS, MARCAS, LOOKS, lookPronto, lookSugerido } from './midia.mjs';
import { prepararFoto, baixar, urlParaDataUrl } from './fotos.mjs';
import { criarGiro } from './giro.mjs';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const CHAVE = 'mimodesejo:medidas:v1';
const ROTULO_MEDIDA = { busto: 'Busto', cintura: 'Cintura', quadril: 'Quadril' };

const estado = {
  etapa: 'fotos',
  fotos: {},
  medidas: medidasPadrao(),
  modelagem: 'feminino',
  vistas: {},          // avatar gerado: { frente: dataURL, ... }
  simulado: false,
  look: { externa: null, top: null, baixo: null, inteira: null },
  provas: new Map(),   // provas geradas no avatar: chave das peças -> dataURL
  looks: [],
  config: null,
  gerando: false,
  modelo3d: null,      // { nome, arquivo }
};

try {
  const salvo = JSON.parse(localStorage.getItem(CHAVE) || 'null');
  if (salvo?.medidas) estado.medidas = { ...estado.medidas, ...salvo.medidas };
  if (salvo?.modelagem) estado.modelagem = salvo.modelagem;
} catch { /* ignora dados antigos */ }

/* ---------- Palco: pessoa realista em 4 ângulos ---------- */
const giro = criarGiro($('#giro'), { aoMudar: aoMudarVista });
let visor = null;

function medidasAtuais() {
  const { medidas } = validarMedidas(estado.medidas);
  return completarMedidas({ ...medidas });
}

function temAvatar() {
  return Boolean(estado.vistas.frente);
}

function vistasDoAvatar() {
  if (!temAvatar()) return { nome: MODELOS[estado.modelagem].nome, vistas: MODELOS[estado.modelagem].vistas, demo: true };
  return {
    nome: estado.simulado ? 'Seu avatar · prévia simulada' : 'Seu avatar',
    vistas: VISTAS.filter((v) => estado.vistas[v.id]).map((v) => ({ ...v, imagem: estado.vistas[v.id] })),
    demo: false,
  };
}

function chaveDoLook(pecas = pecasDoLook()) {
  return pecas.map((p) => p.id).sort().join('+');
}

/** O que o palco deve mostrar agora: avatar, prova pronta ou prova gerada. */
function cenaAtual() {
  const avatar = vistasDoAvatar();
  const pecas = estado.etapa === 'provador' ? pecasDoLook() : [];
  if (!pecas.length) return { ...avatar, tipo: 'avatar' };
  const gerada = estado.provas.get(chaveDoLook(pecas));
  if (gerada) return { nome: nomeDoLook(pecas), vistas: [{ id: 'frente', rotulo: 'Frente', imagem: gerada }], tipo: 'prova' };
  if (avatar.demo) {
    const pronto = lookPronto(pecas.map((p) => p.id), estado.modelagem);
    if (pronto) return { nome: pronto.nome, vistas: pronto.vistas, tipo: 'pronto' };
    const sugerido = lookSugerido(pecas.map((p) => p.id), estado.modelagem);
    if (sugerido) return { nome: sugerido.nome, vistas: sugerido.vistas, tipo: 'sugestao', look: sugerido };
  }
  return { ...avatar, tipo: 'sem-prova' };
}

function atualizarPalco() {
  const cena = cenaAtual();
  estado.cena = cena;
  giro.definir(cena.vistas, true);
  const aviso = $('#aviso-prova');
  if (cena.tipo === 'sugestao') {
    const faltam = cena.look.pecas.filter((id) => !pecasDoLook().some((p) => p.id === id)).map((id) => PECAS.find((p) => p.id === id).nome);
    aviso.hidden = false;
    aviso.innerHTML = `Vestindo com ${faltam.join(' e ')} para completar o look. <button type="button" class="aviso__acao">Usar este look</button>`;
    $('button', aviso).addEventListener('click', () => usarLook(cena.look));
  } else if (cena.tipo === 'sem-prova') {
    aviso.hidden = false;
    aviso.textContent = !temAvatar() && estado.modelagem === 'masculino'
      ? 'As provas prontas estão na modelagem feminina. Para este corpo, gere a prova com o Nano Banana 3 ou no Google Flow.'
      : 'Essa combinação ainda não tem prova pronta. Gere a prova com o Nano Banana 3 ou no Google Flow.';
  } else if (aviso.dataset.fixo !== 'sim') aviso.hidden = true;
  desenharMedidas();
}

function aoMudarVista(vista, _i, extra) {
  if (extra?.parouGiro) $('#botao-girar').setAttribute('aria-pressed', 'false');
  const selo = $('#selo-vista');
  selo.hidden = !vista;
  if (vista) selo.textContent = `${estado.cena?.nome ?? ''} · ${vista.rotulo}${giro.total > 1 ? '  ·  arraste para girar' : ''}`;
  desenharMedidas();
}

/** Marca altura, busto, cintura e quadril sobre a vista de frente. */
function desenharMedidas() {
  const sobre = giro.sobre;
  const ligar = estado.etapa === 'medidas' && $('#mostrar-linhas').checked && giro.atual?.id === 'frente' && estado.cena?.tipo === 'avatar';
  if (!ligar) { sobre.replaceChildren(); return; }
  const m = medidasAtuais();
  const marcas = MARCAS[estado.modelagem];
  const pct = (v) => `${(v * 100).toFixed(2)}%`;
  sobre.innerHTML = `
    <div class="medida-altura" style="top:${pct(marcas.cabeca)};height:${pct(marcas.pes - marcas.cabeca)}"><span>${m.altura} cm</span></div>
    ${marcas.linhas.map((l) => `
      <div class="medida-linha" style="top:${pct(l.y)};left:${pct(l.x0)};width:${pct(l.x1 - l.x0)}">
        <span><small>${estado.modelagem === 'masculino' && l.id === 'busto' ? 'Tórax' : ROTULO_MEDIDA[l.id]}</small>${m[l.id]} cm</span>
      </div>`).join('')}`;
}

function modoPalco(valor) {
  const tres = valor === '3d' && visor?.carregado;
  $('#visor3d').hidden = !tres;
  $('#giro').hidden = tres;
  visor?.pausar(!tres);
  $$('input[name="vista-palco"]').forEach((r) => { r.checked = r.value === (tres ? '3d' : 'realista'); });
  $('#selo-vista').hidden = tres;
  $('#botao-girar').setAttribute('aria-pressed', String(tres ? true : giro.girando));
  if (tres) visor.girar(true);
  else $('#giro').focus({ preventScroll: true });
}

function atualizarLegenda() {
  const m = medidasAtuais();
  $('#legenda').textContent = `Altura ${m.altura} · Busto ${m.busto} · Cintura ${m.cintura} · Quadril ${m.quadril} cm`;
}

function carregando(texto) {
  $('#carregando').hidden = !texto;
  if (texto) $('#carregando-texto').textContent = texto;
}

/* ---------- Etapas ---------- */
const ETAPAS = ['fotos', 'medidas', 'avatar', 'provador'];

function irPara(etapa, rolar = true) {
  if (!ETAPAS.includes(etapa)) return;
  $$('[data-painel]').forEach((p) => { p.hidden = p.dataset.painel !== etapa; });
  $$('.etapas button').forEach((b) => {
    b.setAttribute('aria-selected', String(b.dataset.etapa === etapa));
    b.classList.toggle('feita', ETAPAS.indexOf(b.dataset.etapa) < ETAPAS.indexOf(etapa));
  });
  estado.etapa = etapa;
  if (etapa === 'medidas' && !$('#visor3d').hidden) modoPalco('realista');
  atualizarPalco();
  if (etapa === 'medidas') { giro.girar(false); $('#botao-girar').setAttribute('aria-pressed', 'false'); giro.irPara('frente'); }
  if (etapa === 'provador') atualizarProvador();
  if (etapa === 'avatar') atualizarBotao3D();
  if (etapa === 'avatar') montarFlowVistas();
  if (rolar) {
    const atelie = $('#atelie');
    if (atelie.getBoundingClientRect().top < 0 || atelie.getBoundingClientRect().top > 120) atelie.scrollIntoView({ behavior: 'smooth' });
  }
}

$$('.etapas button').forEach((b) => b.addEventListener('click', () => irPara(b.dataset.etapa, false)));
$$('[data-ir]').forEach((b) => b.addEventListener('click', () => irPara(b.dataset.ir)));

/* ---------- 1. Fotos ---------- */
const SILHUETA = '<svg viewBox="0 0 48 64" aria-hidden="true"><circle cx="24" cy="10" r="6"/><path d="M14 58V36l-4-12c-1-4 2-6 5-6h18c3 0 6 2 5 6l-4 12v22"/><path d="M24 36v22"/></svg>';
const ROSTO = '<svg viewBox="0 0 48 64" aria-hidden="true"><ellipse cx="24" cy="28" rx="13" ry="16"/><path d="M18 26h.01M30 26h.01M20 36c2 2 6 2 8 0"/><path d="M10 60c2-8 8-12 14-12s12 4 14 12"/></svg>';

function montarSlots() {
  const raiz = $('#slots');
  raiz.replaceChildren(...FOTOS.map((f) => {
    const slot = document.createElement('div');
    slot.className = 'slot';
    slot.innerHTML = `
      <label class="slot__area" title="${f.dica}">
        ${f.id === 'rosto' ? ROSTO : SILHUETA}
        <input type="file" accept="image/*" aria-label="Foto ${f.rotulo}${f.obrigatoria ? ' (obrigatória)' : ''}">
      </label>
      <div class="slot__nome">${f.rotulo}<small>${f.obrigatoria ? 'obrigatória' : 'opcional'}</small></div>`;
    const area = $('.slot__area', slot);
    const input = $('input', slot);
    const usar = async (arquivo) => {
      if (!arquivo) return;
      $('#erro-fotos').textContent = '';
      try {
        const { dataUrl } = await prepararFoto(arquivo);
        estado.fotos[f.id] = dataUrl;
        mostrarFoto(slot, f.id);
      } catch (e) {
        $('#erro-fotos').textContent = e.message;
      }
    };
    input.addEventListener('change', () => usar(input.files[0]));
    area.addEventListener('dragover', (e) => { e.preventDefault(); area.classList.add('arrastando'); });
    area.addEventListener('dragleave', () => area.classList.remove('arrastando'));
    area.addEventListener('drop', (e) => { e.preventDefault(); area.classList.remove('arrastando'); usar(e.dataTransfer.files[0]); });
    return slot;
  }));
}

function mostrarFoto(slot, id) {
  const area = $('.slot__area', slot);
  $('img', area)?.remove();
  $('.slot__remover', slot)?.remove();
  if (!estado.fotos[id]) return;
  const img = Object.assign(new Image(), { src: estado.fotos[id], alt: '' });
  area.append(img);
  const remover = Object.assign(document.createElement('button'), { className: 'slot__remover', type: 'button', innerHTML: '×', title: 'Remover foto' });
  remover.setAttribute('aria-label', 'Remover foto');
  remover.addEventListener('click', () => { delete estado.fotos[id]; $('input', area).value = ''; mostrarFoto(slot, id); });
  slot.append(remover);
}

$('#continuar-fotos').addEventListener('click', () => {
  const erro = $('#erro-fotos');
  if (!estado.fotos.frente) { erro.textContent = 'Envie pelo menos a foto de frente, ou siga só com medidas.'; return; }
  if (!$('#consentimento').checked) { erro.textContent = 'Confirme a autorização de uso das fotos para continuar.'; return; }
  erro.textContent = '';
  irPara('medidas');
});

/* ---------- 2. Medidas ---------- */
function montarMedidas() {
  const form = $('#form-medidas');
  form.replaceChildren(...CAMPOS.map((c) => {
    const div = document.createElement('div');
    div.className = 'campo';
    div.innerHTML = `
      <label for="m-${c.id}">${c.rotulo}${c.obrigatorio ? '' : ' <small>opcional</small>'}</label>
      <div class="campo__entrada">
        <input id="m-${c.id}" name="${c.id}" inputmode="decimal" autocomplete="off" value="${estado.medidas[c.id] ?? ''}" aria-describedby="d-${c.id}">
        <span class="campo__unidade">${c.unidade}</span>
      </div>
      <span class="campo__dica" id="d-${c.id}">${c.dica}</span>
      <span class="campo__erro" id="e-${c.id}" role="alert"></span>`;
    return div;
  }));
  form.addEventListener('input', aoMudarMedidas);
  $$('input[name="modelagem"]').forEach((r) => {
    r.checked = r.value === estado.modelagem;
    r.addEventListener('change', () => { estado.modelagem = r.value; salvarMedidas(); atualizarSugestao(); atualizarPalco(); atualizarProvador(); });
  });
}

function aoMudarMedidas() {
  const dados = Object.fromEntries(new FormData($('#form-medidas')));
  estado.medidas = dados;
  const { erros } = validarMedidas(dados);
  for (const c of CAMPOS) {
    const erro = erros[c.id] ?? '';
    $(`#e-${c.id}`).textContent = erro && String(dados[c.id] ?? '').trim() !== '' ? erro : (c.obrigatorio && !String(dados[c.id] ?? '').trim() ? erro : '');
    $(`#m-${c.id}`).setAttribute('aria-invalid', String(Boolean($(`#e-${c.id}`).textContent)));
  }
  salvarMedidas();
  desenharMedidas();
  atualizarLegenda();
  atualizarSugestao();
}

function salvarMedidas() {
  try { localStorage.setItem(CHAVE, JSON.stringify({ medidas: estado.medidas, modelagem: estado.modelagem })); } catch { /* armazenamento cheio ou bloqueado */ }
}

function atualizarSugestao() {
  const m = validarMedidas(estado.medidas).medidas;
  const item = (rotulo, tipo) => {
    const { tamanho, foraDaTabela } = sugerirTamanho(m, tipo, estado.modelagem);
    return `<div><span>${rotulo}</span><strong>${tamanho}${foraDaTabela ? '+' : ''}</strong></div>`;
  };
  $('#sugestao').innerHTML = item('Partes de cima', 'top') + item('Partes de baixo', 'baixo') + item('Vestidos', 'inteira');
}

$('#mostrar-linhas').addEventListener('change', desenharMedidas);

$('#continuar-medidas').addEventListener('click', () => {
  const { valido, erros } = validarMedidas(estado.medidas);
  if (!valido) {
    aoMudarMedidas();
    const primeiro = Object.keys(erros)[0];
    $(`#m-${primeiro}`)?.focus();
    return;
  }
  irPara('avatar');
});

/* ---------- 3. Avatar ---------- */
async function carregarConfig() {
  const desc = $('#modo-auto-desc');
  try {
    const r = await fetch('./api/config');
    if (!r.ok) throw new Error();
    estado.config = await r.json();
    if (estado.config.gerador === 'nanobanana') {
      desc.textContent = `O servidor gera as quatro vistas com ${estado.config.modelo}.`;
      $('#gerar-avatar').textContent = 'Gerar avatar com Nano Banana';
    } else {
      desc.textContent = 'O servidor está em modo simulado, sem chave da Gemini API. Ótimo para testar o fluxo.';
      $('#gerar-avatar').textContent = 'Gerar prévia simulada';
    }
    atualizarBotao3D();
  } catch {
    estado.config = null;
    desc.textContent = 'Servidor de geração indisponível nesta hospedagem. Use o modo manual no Google Flow.';
    $('#gerar-avatar').disabled = true;
    $('input[name="modo"][value="flow"]').checked = true;
    alternarModo();
  }
}

function alternarModo() {
  const flow = $('input[name="modo"]:checked').value === 'flow';
  $('#modo-automatico').hidden = flow;
  $('#modo-flow').hidden = !flow;
  if (flow) montarFlowVistas();
}
$$('input[name="modo"]').forEach((r) => r.addEventListener('change', alternarModo));

function montarProgresso() {
  $('#progresso').replaceChildren(...VISTAS.map((v) => {
    const li = document.createElement('li');
    li.dataset.vista = v.id;
    li.dataset.estado = estado.vistas[v.id] ? 'pronta' : 'vazia';
    li.innerHTML = `<div class="mini"></div><span>${v.rotulo}</span>`;
    if (estado.vistas[v.id]) $('.mini', li).append(miniatura(v.id));
    return li;
  }));
}

function miniatura(id) {
  const img = Object.assign(new Image(), { src: estado.vistas[id], alt: `Vista ${id}` });
  img.addEventListener('click', () => { modoPalco('realista'); giro.irPara(id); });
  return img;
}

function marcarVista(id, situacao) {
  const li = $(`#progresso li[data-vista="${id}"]`);
  if (!li) return;
  li.dataset.estado = situacao;
  const mini = $('.mini', li);
  mini.replaceChildren();
  if (situacao === 'pronta' && estado.vistas[id]) mini.append(miniatura(id));
}

async function postar(url, corpo) {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo) });
  const json = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(json.erro || `Erro ${r.status}`);
  return json;
}

function publicarVistas() {
  const lista = VISTAS.filter((v) => estado.vistas[v.id]).map((v) => ({ ...v, imagem: estado.vistas[v.id] }));
  if (lista.length && !$('#visor3d').hidden) modoPalco('realista');
  atualizarPalco();
  atualizarProvador();
  atualizarBotao3D();
}

$('#gerar-avatar').addEventListener('click', async () => {
  if (estado.gerando) return;
  const erro = $('#erro-avatar');
  erro.textContent = '';
  const { valido, medidas } = validarMedidas(estado.medidas);
  if (!valido) { erro.textContent = 'Revise as medidas antes de gerar.'; return; }
  if (estado.config?.gerador === 'simulado' && !estado.fotos.frente) {
    erro.textContent = 'No modo simulado, envie a foto de frente para ver a prévia. Enquanto isso, o palco mostra a modelo de demonstração.';
    return;
  }
  estado.gerando = true;
  $('#gerar-avatar').disabled = true;
  estado.vistas = {};
  montarProgresso();
  const base = { fotos: estado.fotos, medidas, modelagem: estado.modelagem };
  try {
    carregando('Criando a vista de frente…');
    marcarVista('frente', 'gerando');
    const frente = await postar('./api/vista', { ...base, vista: 'frente' });
    estado.simulado = Boolean(frente.simulado);
    $('#aviso-simulado').hidden = !estado.simulado;
    estado.vistas.frente = frente.imagem;
    marcarVista('frente', 'pronta');
    publicarVistas();
    carregando('');
    const outras = VISTAS.filter((v) => v.id !== 'frente');
    outras.forEach((v) => marcarVista(v.id, 'gerando'));
    await Promise.all(outras.map(async (v) => {
      try {
        const r = await postar('./api/vista', { ...base, vista: v.id, base: estado.simulado ? null : frente.imagem });
        if (r.imagem) { estado.vistas[v.id] = r.imagem; marcarVista(v.id, 'pronta'); publicarVistas(); }
        else marcarVista(v.id, 'vazia');
      } catch (e) {
        marcarVista(v.id, 'erro');
        erro.textContent = e.message;
      }
    }));
  } catch (e) {
    marcarVista('frente', 'erro');
    erro.textContent = e.message;
  } finally {
    carregando('');
    estado.gerando = false;
    $('#gerar-avatar').disabled = false;
  }
});

function montarFlowVistas() {
  const { medidas } = validarMedidas(estado.medidas);
  $('#flow-vistas').replaceChildren(...VISTAS.map((v) => {
    const card = document.createElement('div');
    card.className = 'flow-vista';
    const texto = promptAvatar({ vista: v.id, medidas, modelagem: estado.modelagem, fotos: estado.fotos, comBaseNaFrente: v.id !== 'frente' });
    card.innerHTML = `
      <header><strong>${v.rotulo}</strong><span class="estado">${estado.vistas[v.id] ? 'Imagem recebida' : ''}</span></header>
      <textarea readonly aria-label="Prompt da vista ${v.rotulo}"></textarea>
      <div class="linha">
        <button class="botao botao--linha botao--pequeno" type="button">Copiar prompt</button>
        <label class="arquivo"><input type="file" accept="image/*"><span>Enviar imagem gerada</span></label>
      </div>`;
    $('textarea', card).value = (v.id !== 'frente' ? 'Anexe também a vista de frente já gerada.\n\n' : '') + texto;
    $('button', card).addEventListener('click', (e) => copiar(texto, e.currentTarget));
    $('input', card).addEventListener('change', async (e) => {
      const arquivo = e.target.files[0];
      if (!arquivo) return;
      const { dataUrl } = await prepararFoto(arquivo, 2048);
      estado.vistas[v.id] = dataUrl;
      estado.simulado = false;
      $('.estado', card).textContent = 'Imagem recebida';
      montarProgresso();
      publicarVistas();
    });
    return card;
  }));
}

$('#baixar-referencias').addEventListener('click', () => {
  const ids = Object.keys(estado.fotos);
  if (!ids.length) { alertaSuave('#baixar-referencias', 'Nenhuma foto enviada'); return; }
  ids.forEach((id) => baixar(estado.fotos[id], `mimodesejo-referencia-${id}.jpg`));
});

async function copiar(texto, botao) {
  try { await navigator.clipboard.writeText(texto); }
  catch {
    const t = Object.assign(document.createElement('textarea'), { value: texto });
    document.body.append(t); t.select(); document.execCommand('copy'); t.remove();
  }
  alertaSuave(botao, 'Copiado');
}

function alertaSuave(alvo, texto) {
  const el = typeof alvo === 'string' ? $(alvo) : alvo;
  const original = el.textContent;
  el.textContent = texto;
  setTimeout(() => { el.textContent = original; }, 1600);
}

/* ---------- Modelo 3D realista (GLB) ---------- */
function atualizarBotao3D() {
  const botao = $('#criar-3d');
  const desc = $('#modelo3d-desc');
  if (!estado.config?.malha) {
    botao.disabled = true;
    desc.textContent = 'Transforma a vista de frente do avatar num modelo 3D texturizado que gira livre no palco. Para ligar, configure MESHY_API_KEY no servidor.';
    return;
  }
  botao.disabled = estado.gerando3d;
  desc.textContent = `Transforma a vista de frente ${temAvatar() ? 'do seu avatar' : 'da modelo de demonstração'} num modelo 3D texturizado (${estado.config.malha}), que gira livre no palco. Leva de 1 a 3 minutos.`;
}

async function abrirVisor() {
  if (visor) return visor;
  const modulo = await import('./visor3d.mjs');
  if (!modulo.suportaWebGL()) throw new Error('Este navegador não exibe 3D.');
  visor = modulo.criarVisor3D($('#visor3d'));
  return visor;
}

async function criarModelo3D(imagem, nome) {
  const erro = $('#erro-3d');
  const barra = $('#modelo3d-barra');
  erro.textContent = '';
  estado.gerando3d = true;
  atualizarBotao3D();
  barra.hidden = false;
  const progresso = (v) => { $('span', barra).style.width = `${Math.max(4, v)}%`; };
  progresso(0);
  try {
    const { id } = await postar('./api/malha', { imagem: await paraDataUrl(imagem) });
    let tarefa;
    for (;;) {
      await new Promise((ok) => setTimeout(ok, 4000));
      const r = await fetch(`./api/malha/${encodeURIComponent(id)}`);
      tarefa = await r.json();
      if (!r.ok) throw new Error(tarefa.erro || `Erro ${r.status}`);
      progresso(tarefa.progresso);
      if (tarefa.status === 'erro') throw new Error(tarefa.erro || 'A Meshy não conseguiu criar o modelo.');
      if (tarefa.status === 'pronto') break;
    }
    const v = await abrirVisor();
    await v.carregar(tarefa.arquivo);
    estado.modelo3d = { nome, arquivo: tarefa.arquivo };
    $('input[name="vista-palco"][value="3d"]').disabled = false;
    modoPalco('3d');
  } catch (e) {
    erro.textContent = e.message;
  } finally {
    estado.gerando3d = false;
    barra.hidden = true;
    atualizarBotao3D();
  }
}

$('#criar-3d').addEventListener('click', () => {
  const frente = vistasDoAvatar().vistas.find((v) => v.id === 'frente');
  if (frente) criarModelo3D(frente.imagem, vistasDoAvatar().nome);
});

/* ---------- 4. Provador ---------- */
function montarCatalogo() {
  $('#catalogo').replaceChildren(...PECAS.map((p) => {
    const b = document.createElement('button');
    b.className = 'peca';
    b.type = 'button';
    b.dataset.id = p.id;
    b.setAttribute('aria-pressed', 'false');
    b.innerHTML = `
      <div class="peca__img"><img src="${p.imagem}" alt="" loading="lazy"></div>
      <span class="peca__nome">${p.nome}</span>
      <span class="peca__info"><span>${formatarPreco(p.preco)}</span><span class="peca__tam"></span></span>`;
    b.title = p.descricao;
    b.addEventListener('click', () => alternarPeca(p));
    return b;
  }));
}

function alternarPeca(p) {
  const look = estado.look;
  const camada = camadaDa(p);
  if (look[camada]?.id === p.id) look[camada] = null;
  else {
    look[camada] = p;
    if (camada === 'inteira') { look.top = null; look.baixo = null; }
    if (camada === 'top' || camada === 'baixo') look.inteira = null;
  }
  $('#aviso-prova').dataset.fixo = '';
  $('#erro-prova').textContent = '';
  if (!$('#visor3d').hidden) modoPalco('realista');
  atualizarPalco();
  atualizarProvador();
}

function usarLook(look) {
  estado.look = { externa: null, top: null, baixo: null, inteira: null };
  for (const id of look.pecas) { const p = PECAS.find((x) => x.id === id); estado.look[camadaDa(p)] = p; }
  if (!$('#visor3d').hidden) modoPalco('realista');
  atualizarPalco();
  atualizarProvador();
}

function montarLooksProntos() {
  $('#looks-prontos').replaceChildren(...LOOKS.map((l) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.id = l.id;
    b.setAttribute('aria-pressed', 'false');
    b.innerHTML = `<img src="${l.vistas[0].imagem}" alt="" loading="lazy"><span>${l.nome}</span>`;
    b.addEventListener('click', () => usarLook(l));
    return b;
  }));
}

/** Peças do look, de dentro para fora: é a ordem em que são vestidas. */
function pecasDoLook() {
  const { inteira, baixo, top, externa } = estado.look;
  return [inteira, baixo, top, externa].filter(Boolean);
}

function nomeDoLook(pecas = pecasDoLook()) {
  return pecas.map((p) => p.nome).join(' + ');
}

function atualizarProvador() {
  const m = validarMedidas(estado.medidas).medidas;
  $$('#catalogo .peca').forEach((b) => {
    const p = PECAS.find((x) => x.id === b.dataset.id);
    $('.peca__tam', b).textContent = `Tam. ${sugerirTamanho(m, p.tipo, estado.modelagem).tamanho}`;
    b.setAttribute('aria-pressed', String(pecasDoLook().some((x) => x.id === p.id)));
  });
  const pecas = pecasDoLook();
  const look = $('#look');
  look.replaceChildren(...pecas.map((p) => {
    const div = document.createElement('div');
    div.className = 'look__item';
    div.innerHTML = `<img src="${p.imagem}" alt=""><span>${p.nome}<br><small>Tamanho ${sugerirTamanho(m, p.tipo, estado.modelagem).tamanho}</small></span><small>${p.preco ? formatarPreco(p.preco) : ''}</small><button type="button" aria-label="Tirar ${p.nome}">×</button>`;
    $('button', div).addEventListener('click', () => alternarPeca(p));
    return div;
  }));
  const total = pecas.reduce((s, p) => s + (p.preco || 0), 0);
  if (pecas.length > 1 && total) look.insertAdjacentHTML('beforeend', `<div class="look__total"><span>Total do look</span><strong>${formatarPreco(total)}</strong></div>`);
  const ativo = estado.cena?.tipo === 'pronto' ? estado.cena.nome : null;
  $$('#looks-prontos button').forEach((b) => b.setAttribute('aria-pressed', String(LOOKS.find((l) => l.id === b.dataset.id).nome === ativo)));
  const botao = $('#provar-realista');
  const pronto = estado.cena?.tipo === 'pronto' || estado.cena?.tipo === 'prova';
  botao.disabled = pecas.length === 0 || estado.gerando || !estado.config;
  if (!estado.config) { botao.textContent = 'Gerar provas novas precisa do servidor'; return; }
  botao.textContent = pronto
    ? 'Gerar de novo com o Nano Banana 3'
    : temAvatar() ? 'Provar no meu avatar' : 'Provar com o Nano Banana 3';
}

/** Converte qualquer imagem do site (webp, data URL) em data URL para enviar ao gerador. */
async function paraDataUrl(src) {
  return src.startsWith('data:') ? src : urlParaDataUrl(src);
}

function adicionarLook(imagem, nome) {
  estado.looks.unshift({ imagem, nome });
  $('#looks-titulo').hidden = false;
  $('#looks').replaceChildren(...estado.looks.map((l) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.title = l.nome;
    b.append(Object.assign(new Image(), { src: l.imagem, alt: l.nome }));
    b.addEventListener('click', () => mostrarLook(l));
    return b;
  }));
}

function mostrarLook(l) {
  modoPalco('realista');
  estado.cena = { nome: l.nome, tipo: 'prova' };
  giro.definir([{ id: 'look', rotulo: 'Look salvo', imagem: l.imagem }]);
}

$('#provar-realista').addEventListener('click', async () => {
  const erro = $('#erro-prova');
  const aviso = $('#aviso-prova');
  erro.textContent = '';
  const pecas = pecasDoLook();
  if (!pecas.length) return;
  if (!estado.config) { erro.textContent = 'Servidor indisponível. Use “Fazer a prova no Google Flow”.'; return; }
  const { medidas } = validarMedidas(estado.medidas);
  estado.gerando = true;
  atualizarProvador();
  const frente = vistasDoAvatar().vistas.find((v) => v.id === 'frente');
  try {
    let atual = await paraDataUrl(frente.imagem);
    for (const [i, p] of pecas.entries()) {
      carregando(`Vestindo ${p.nome}${pecas.length > 1 ? ` (${i + 1} de ${pecas.length})` : ''}…`);
      const r = await postar('./api/provar', {
        avatar: atual, medidas, modelagem: estado.modelagem,
        tamanho: sugerirTamanho(medidas, p.tipo, estado.modelagem).tamanho,
        peca: { nome: p.nome, tecido: p.tecido, descricao: p.descricao, tipo: p.tipo, imagem: await paraDataUrl(p.imagem) },
      });
      if (!r.imagem) {
        aviso.hidden = false;
        aviso.dataset.fixo = 'sim';
        aviso.textContent = 'Modo simulado: para gerar a prova configure GEMINI_API_KEY (Nano Banana 3), ou faça a prova no Google Flow logo abaixo.';
        return;
      }
      atual = r.imagem;
    }
    estado.provas.set(chaveDoLook(pecas), atual);
    adicionarLook(atual, nomeDoLook(pecas));
    atualizarPalco();
  } catch (e) {
    erro.textContent = e.message;
  } finally {
    carregando('');
    estado.gerando = false;
    atualizarProvador();
  }
});

$('#peca-propria').addEventListener('change', async (e) => {
  const arquivo = e.target.files[0];
  if (!arquivo) return;
  try {
    const { dataUrl } = await prepararFoto(arquivo, 1280);
    const forma = $('#peca-propria-forma').value;
    alternarPeca(pecaPropria(dataUrl, forma));
  } catch (err) {
    $('#erro-prova').textContent = err.message;
  }
});

function pecaPropria(dataUrl, forma) {
  const tipo = { vestido: 'inteira', calca: 'baixo', saia: 'baixo' }[forma] ?? 'top';
  return {
    id: `propria-${forma}`, nome: 'Sua peça', tipo, forma, camada: forma === 'blazer' ? 'externa' : tipo,
    preco: 0, imagem: dataUrl, descricao: 'Peça enviada pelo cliente.', tecido: '',
  };
}

$('#peca-propria-forma').addEventListener('change', (e) => {
  const atual = pecasDoLook().find((p) => p.id.startsWith('propria-'));
  if (!atual) return;
  alternarPeca(atual);
  alternarPeca(pecaPropria(atual.imagem, e.target.value));
});

$('#baixar-prova-refs').addEventListener('click', async () => {
  const p = pecasDoLook()[0];
  if (!p) { $('#erro-prova').textContent = 'Escolha uma peça primeiro.'; return; }
  const frente = vistasDoAvatar().vistas.find((v) => v.id === 'frente');
  baixar(await paraDataUrl(frente.imagem), 'mimodesejo-avatar-frente');
  for (const peca of pecasDoLook()) baixar(await paraDataUrl(peca.imagem), `mimodesejo-peca-${peca.id}`);
});
$('#copiar-prompt-prova').addEventListener('click', (e) => {
  const pecas = pecasDoLook();
  if (!pecas.length) { $('#erro-prova').textContent = 'Escolha uma peça primeiro.'; return; }
  const { medidas } = validarMedidas(estado.medidas);
  const texto = pecas.map((p) => promptProva({ peca: p, medidas, modelagem: estado.modelagem, tamanho: sugerirTamanho(medidas, p.tipo, estado.modelagem).tamanho })).join('\n\n');
  copiar(texto, e.currentTarget);
});
$('#resultado-prova-flow').addEventListener('change', async (e) => {
  const arquivo = e.target.files[0];
  if (!arquivo) return;
  const { dataUrl } = await prepararFoto(arquivo, 2048);
  const pecas = pecasDoLook();
  if (pecas.length) estado.provas.set(chaveDoLook(pecas), dataUrl);
  adicionarLook(dataUrl, nomeDoLook(pecas) || 'Look do Flow');
  atualizarPalco();
});

/* ---------- Barra do palco ---------- */
$$('input[name="vista-palco"]').forEach((r) => r.addEventListener('change', () => {
  if (r.value === 'realista') atualizarPalco();
  modoPalco(r.value);
}));
$('#botao-girar').addEventListener('click', (e) => {
  const ligar = e.currentTarget.getAttribute('aria-pressed') !== 'true';
  const ligado = !$('#visor3d').hidden ? visor.girar(ligar) : giro.girar(ligar);
  e.currentTarget.setAttribute('aria-pressed', String(ligado));
});
$('#botao-frente').addEventListener('click', () => {
  if (!$('#visor3d').hidden) { visor.frente(); return; }
  giro.girar(false);
  $('#botao-girar').setAttribute('aria-pressed', 'false');
  giro.irPara('frente');
});
$('#botao-baixar').addEventListener('click', async () => {
  if (!$('#visor3d').hidden) { baixar(visor.capturar(), 'mimodesejo-modelo-3d.png'); return; }
  const atual = giro.atual;
  if (atual) baixar(await paraDataUrl(atual.imagem), `mimodesejo-${atual.id}`);
});

/* ---------- Início ---------- */
montarSlots();
montarMedidas();
montarCatalogo();
montarLooksProntos();
montarProgresso();
atualizarSugestao();
atualizarLegenda();
atualizarPalco();
atualizarProvador();
irPara('fotos', false);
carregarConfig();

// atalho para testes e demonstração: ?etapa=provador&pecas=vestido-aurora
const parametros = new URLSearchParams(location.search);
const etapaInicial = parametros.get('etapa');
for (const id of (parametros.get('pecas') || '').split(',').filter(Boolean)) {
  const p = PECAS.find((x) => x.id === id);
  if (p) alternarPeca(p);
}
if (etapaInicial) irPara(etapaInicial);
