import { CAMPOS, medidasPadrao, validarMedidas, completarMedidas, sugerirTamanho } from './medidas.mjs';
import { FOTOS, VISTAS, promptAvatar, promptProva } from './prompts.mjs';
import { PECAS, formatarPreco } from './catalogo.mjs';
import { prepararFoto, imagemParaPng, corMedia, baixar } from './fotos.mjs';
import { criarGiro } from './giro.mjs';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const CHAVE = 'mimodesejo:medidas:v1';

const estado = {
  fotos: {},
  medidas: medidasPadrao(),
  modelagem: 'feminino',
  vistas: {},
  simulado: false,
  look: { top: null, baixo: null, inteira: null },
  looks: [],
  config: null,
  gerando: false,
};

try {
  const salvo = JSON.parse(localStorage.getItem(CHAVE) || 'null');
  if (salvo?.medidas) estado.medidas = { ...estado.medidas, ...salvo.medidas };
  if (salvo?.modelagem) estado.modelagem = salvo.modelagem;
} catch { /* ignora dados antigos */ }

/* ---------- Palco 3D ---------- */
let palco = null;
const giro = criarGiro($('#giro'), { aoMudar: atualizarSelo });

async function iniciar3D() {
  try {
    const modulo = await import('./corpo3d.mjs');
    if (!modulo.suportaWebGL()) throw new Error('sem WebGL');
    palco = modulo.criarProvador3D($('#palco3d'));
    palco.linhas($('#mostrar-linhas').checked);
    palco.atualizar(medidasAtuais());
    vestir3D();
  } catch (e) {
    console.warn('[mimodesejo] 3D indisponível:', e);
    $('#sem3d').hidden = false;
  }
}

function medidasAtuais() {
  const { medidas } = validarMedidas(estado.medidas);
  return completarMedidas({ ...medidas });
}

function vestir3D() {
  if (!palco) return;
  const { top, baixo, inteira } = estado.look;
  const ordem = inteira ? [inteira] : [baixo, top];
  palco.vestir(ordem.filter(Boolean).map((p) => ({ forma: p.forma, cor: p.cor })));
}

function modoPalco(valor) {
  const realista = valor === 'realista' && giro.total > 0;
  $('#giro').hidden = !realista;
  $('#palco3d').hidden = realista;
  $('#botao-girar').hidden = realista;
  palco?.pausar(realista);
  $$('input[name="vista-palco"]').forEach((r) => { r.checked = r.value === (realista ? 'realista' : '3d'); });
  atualizarSelo();
  if (realista) $('#giro').focus({ preventScroll: true });
}

function atualizarSelo() {
  const selo = $('#selo-vista');
  const realista = !$('#giro').hidden;
  const atual = giro.atual;
  selo.hidden = !realista || !atual;
  if (atual) selo.textContent = `${atual.rotulo}${estado.simulado && atual.id !== 'look' ? ' · prévia simulada' : ''}${giro.total > 1 ? '  ·  arraste para girar' : ''}`;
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
  palco?.linhas(etapa === 'medidas' && $('#mostrar-linhas').checked);
  if (etapa === 'provador') atualizarProvador();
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
    r.addEventListener('change', () => { estado.modelagem = r.value; salvarMedidas(); atualizarSugestao(); atualizarProvador(); });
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
  palco?.atualizar(medidasAtuais());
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

$('#mostrar-linhas').addEventListener('change', (e) => palco?.linhas(e.target.checked));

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
  img.addEventListener('click', () => { modoPalco('realista'); giro.ir(VISTAS.filter((v) => estado.vistas[v.id]).findIndex((v) => v.id === id)); });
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
  giro.definir(lista);
  const realista = $('input[name="vista-palco"][value="realista"]');
  realista.disabled = lista.length === 0;
  if (lista.length) modoPalco('realista');
  atualizarProvador();
}

$('#gerar-avatar').addEventListener('click', async () => {
  if (estado.gerando) return;
  const erro = $('#erro-avatar');
  erro.textContent = '';
  const { valido, medidas } = validarMedidas(estado.medidas);
  if (!valido) { erro.textContent = 'Revise as medidas antes de gerar.'; return; }
  if (estado.config?.gerador === 'simulado' && !estado.fotos.frente) {
    erro.textContent = 'No modo simulado, envie a foto de frente para ver a prévia. O corpo 3D já está pronto ao lado.';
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
        if (r.imagem) { estado.vistas[v.id] = r.imagem; marcarVista(v.id, 'pronta'); publicarVistas(); giro.ir(0); }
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

/* ---------- 4. Provador ---------- */
function montarCatalogo() {
  $('#catalogo').replaceChildren(...PECAS.map((p) => {
    const b = document.createElement('button');
    b.className = 'peca';
    b.type = 'button';
    b.dataset.id = p.id;
    b.setAttribute('aria-pressed', 'false');
    b.innerHTML = `
      <div class="peca__img"><img src="${p.imagem}" alt=""></div>
      <span class="peca__nome">${p.nome}</span>
      <span class="peca__info"><span>${formatarPreco(p.preco)}</span><span class="peca__tam"></span></span>`;
    b.title = p.descricao;
    b.addEventListener('click', () => alternarPeca(p));
    return b;
  }));
}

function alternarPeca(p) {
  const look = estado.look;
  if (look[p.tipo]?.id === p.id) look[p.tipo] = null;
  else {
    look[p.tipo] = p;
    if (p.tipo === 'inteira') { look.top = null; look.baixo = null; }
    else look.inteira = null;
  }
  vestir3D();
  modoPalco('3d');
  atualizarProvador();
}

function pecasDoLook() {
  const { top, baixo, inteira } = estado.look;
  return [inteira, top, baixo].filter(Boolean);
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
    div.innerHTML = `<img src="${p.dataUrl || p.imagem}" alt=""><span>${p.nome}<br><small>Tamanho ${sugerirTamanho(m, p.tipo, estado.modelagem).tamanho}</small></span><small>${p.preco ? formatarPreco(p.preco) : ''}</small><button type="button" aria-label="Tirar ${p.nome}">×</button>`;
    $('button', div).addEventListener('click', () => alternarPeca(p));
    return div;
  }));
  const total = pecas.reduce((s, p) => s + (p.preco || 0), 0);
  if (pecas.length > 1 && total) look.insertAdjacentHTML('beforeend', `<div class="look__total"><span>Total do look</span><strong>${formatarPreco(total)}</strong></div>`);
  const botao = $('#provar-realista');
  botao.disabled = pecas.length === 0 || estado.gerando;
  botao.textContent = estado.vistas.frente ? 'Provar em foto realista' : 'Provar em foto realista (gere o avatar antes)';
}

async function imagemDaPeca(p) {
  return p.dataUrl || imagemParaPng(p.imagem);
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
  giro.definir([{ id: 'look', rotulo: l.nome, imagem: l.imagem }]);
  $('input[name="vista-palco"][value="realista"]').disabled = false;
  modoPalco('realista');
}

$('#provar-realista').addEventListener('click', async () => {
  const erro = $('#erro-prova');
  erro.textContent = '';
  $('#aviso-prova').hidden = true;
  const pecas = pecasDoLook();
  if (!pecas.length) return;
  if (!estado.vistas.frente) { erro.textContent = 'Gere o avatar na etapa 3 para provar em foto realista.'; return; }
  if (!estado.config) { erro.textContent = 'Servidor indisponível. Use “Fazer a prova no Google Flow”.'; return; }
  const { medidas } = validarMedidas(estado.medidas);
  estado.gerando = true;
  atualizarProvador();
  let atual = estado.vistas.frente;
  try {
    for (const [i, p] of pecas.entries()) {
      carregando(`Vestindo ${p.nome}${pecas.length > 1 ? ` (${i + 1} de ${pecas.length})` : ''}…`);
      const r = await postar('./api/provar', {
        avatar: atual, medidas, modelagem: estado.modelagem,
        tamanho: sugerirTamanho(medidas, p.tipo, estado.modelagem).tamanho,
        peca: { nome: p.nome, tecido: p.tecido, descricao: p.descricao, tipo: p.tipo, imagem: await imagemDaPeca(p) },
      });
      if (!r.imagem) {
        // modo simulado: registra o corpo 3D vestido
        modoPalco('3d');
        await new Promise((ok) => requestAnimationFrame(ok));
        const captura = palco?.capturar();
        if (captura) adicionarLook(captura, `${pecas.map((x) => x.nome).join(' + ')} · 3D`);
        const aviso = $('#aviso-prova');
        aviso.hidden = false;
        aviso.textContent = 'Modo simulado: a prova em foto realista precisa do Nano Banana. Guardamos a imagem do corpo 3D vestido em “Seus looks”.';
        return;
      }
      atual = r.imagem;
    }
    const l = { imagem: atual, nome: pecas.map((x) => x.nome).join(' + ') };
    adicionarLook(l.imagem, l.nome);
    mostrarLook(l);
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
    const tipo = { vestido: 'inteira', calca: 'baixo', saia: 'baixo' }[forma] ?? 'top';
    const peca = {
      id: `propria-${Date.now()}`, nome: 'Sua peça', tipo, forma, cor: await corMedia(dataUrl),
      preco: 0, dataUrl, imagem: dataUrl, descricao: 'Peça enviada pelo cliente.', tecido: '',
    };
    alternarPeca(peca);
  } catch (err) {
    $('#erro-prova').textContent = err.message;
  }
});
$('#peca-propria-forma').addEventListener('change', (e) => {
  const atual = pecasDoLook().find((p) => p.id.startsWith('propria-'));
  if (!atual) return;
  alternarPeca(atual);
  alternarPeca({ ...atual, forma: e.target.value, tipo: { vestido: 'inteira', calca: 'baixo', saia: 'baixo' }[e.target.value] ?? 'top' });
});

$('#baixar-prova-refs').addEventListener('click', async () => {
  const p = pecasDoLook()[0];
  if (!estado.vistas.frente || !p) { $('#erro-prova').textContent = 'Gere o avatar e escolha uma peça primeiro.'; return; }
  baixar(estado.vistas.frente, 'mimodesejo-avatar-frente.png');
  baixar(await imagemDaPeca(p), `mimodesejo-peca-${p.id}.png`);
});
$('#copiar-prompt-prova').addEventListener('click', (e) => {
  const p = pecasDoLook()[0];
  if (!p) { $('#erro-prova').textContent = 'Escolha uma peça primeiro.'; return; }
  const { medidas } = validarMedidas(estado.medidas);
  copiar(promptProva({ peca: p, medidas, modelagem: estado.modelagem, tamanho: sugerirTamanho(medidas, p.tipo, estado.modelagem).tamanho }), e.currentTarget);
});
$('#resultado-prova-flow').addEventListener('change', async (e) => {
  const arquivo = e.target.files[0];
  if (!arquivo) return;
  const { dataUrl } = await prepararFoto(arquivo, 2048);
  const l = { imagem: dataUrl, nome: pecasDoLook().map((x) => x.nome).join(' + ') || 'Look do Flow' };
  adicionarLook(l.imagem, l.nome);
  mostrarLook(l);
});

/* ---------- Barra do palco ---------- */
$$('input[name="vista-palco"]').forEach((r) => r.addEventListener('change', () => {
  if (r.value === 'realista' && giro.atual?.id === 'look') publicarVistas();
  modoPalco(r.value);
}));
$('#botao-girar').addEventListener('click', (e) => {
  const ligado = palco?.girar(e.currentTarget.getAttribute('aria-pressed') !== 'true');
  e.currentTarget.setAttribute('aria-pressed', String(Boolean(ligado)));
});
$('#botao-frente').addEventListener('click', () => {
  if (!$('#giro').hidden) giro.ir(0);
  else { palco?.frente(); $('#botao-girar').setAttribute('aria-pressed', 'false'); }
});
$('#botao-baixar').addEventListener('click', () => {
  if (!$('#giro').hidden && giro.atual) baixar(giro.atual.imagem, `mimodesejo-${giro.atual.id}.png`);
  else if (palco) baixar(palco.capturar(), 'mimodesejo-corpo-3d.png');
});

/* ---------- Início ---------- */
montarSlots();
montarMedidas();
montarCatalogo();
montarProgresso();
atualizarSugestao();
atualizarLegenda();
atualizarProvador();
irPara('fotos', false);
carregarConfig();
iniciar3D();

// atalho para testes e demonstração: ?etapa=medidas
const etapaInicial = new URLSearchParams(location.search).get('etapa');
if (etapaInicial) irPara(etapaInicial);
