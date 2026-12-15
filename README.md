# mimodesejo · provador virtual

Site do provador virtual **mimodesejo**. A cliente envia fotos, informa as medidas e experimenta as peças numa **versão realista de si mesma**, em quatro ângulos (frente, três-quartos, perfil e costas), como no [vyra](https://github.com/99phx/vyra). As pessoas, as roupas e as provas são imagens geradas pelo **Nano Banana 3** (modelo de imagem do Google). A partir do avatar, o site também cria um **modelo 3D realista** (GLB texturizado) que gira livre no palco.

É a primeira versão, só para a web, feita para validar a experiência. A estrutura já separa a interface, os dados e a geração para facilitar a passagem para um app depois.

## Rodar

Precisa do Node.js 22 ou mais novo. Não há pacotes para instalar.

```sh
npm start        # http://127.0.0.1:4180
npm test         # medidas, prompts, geradores e servidor
```

Sem chave, o site roda em **modo simulado**: o palco mostra a modelo de demonstração e os quatro looks já provados (gerados no Google Flow com o Nano Banana 3), e as vistas do avatar usam as próprias fotos enviadas.

### Ligar o Nano Banana 3

1. Crie uma chave da Gemini API no [Google AI Studio](https://aistudio.google.com/apikey). O Nano Banana 3 (`gemini-nano-banana-3`) só está disponível no plano pago da API.
2. Copie `.env.example` para `.env` e preencha `GEMINI_API_KEY`.
3. Rode `npm start` de novo. O terminal mostra `gerador: Nano Banana (gemini-nano-banana-3)`.

A chave fica só no servidor. O navegador nunca a recebe.

### Ligar o modelo 3D realista

1. Crie uma chave na [Meshy](https://www.meshy.ai/api) (imagem para 3D, plano pago, cobra créditos por modelo).
2. Preencha `MESHY_API_KEY` no `.env` e reinicie.
3. Na etapa Avatar, toque em "Criar modelo 3D". A vista de frente vira um GLB texturizado em pose A, que o palco carrega com o GLTFLoader do Three.js (mesma técnica do vyra) e gira em 360°.

O GLB passa pelo servidor (`/api/malha/:id/arquivo`), então o navegador não vê a URL assinada da Meshy.

### E o Google Flow?

O [Google Flow](https://labs.google/flow) usa o Nano Banana 3, mas não tem API pública para outro site chamar. Por isso o protótipo oferece dois caminhos:

- **Automático:** o servidor chama o mesmo modelo pela Gemini API (acima).
- **Manual no Google Flow:** na etapa Avatar, escolha "Manual no Google Flow". O site mostra o prompt de cada vista (frente, três-quartos, perfil e costas) e baixa as fotos de referência. Você gera no Flow e envia as imagens de volta. A prova das peças tem o mesmo caminho em "Fazer a prova no Google Flow".

Os dois caminhos usam os mesmos prompts (`web/prompts.mjs`), então o que funcionar no Flow funciona igual pela API.

## Como funciona

| Etapa | O que acontece |
| --- | --- |
| 1. Fotos | Frente (obrigatória), lateral, costas e rosto. As fotos são reduzidas no navegador e ficam só na memória da página. |
| 2. Medidas | Altura, busto, cintura, quadril e mais cinco opcionais. As medidas aparecem marcadas sobre a pessoa realista enquanto você digita, e o site sugere o tamanho (PP a XG). |
| 3. Avatar | O gerador cria a vista de frente e, a partir dela, as outras três. No palco, arraste para girar entre as vistas. "Criar modelo 3D" transforma a frente num GLB realista. |
| 4. Provador | Toque nas peças para montar o look (o blazer vai por cima). Se a combinação já foi provada, o palco mostra a modelo vestida em quatro ângulos. Senão, "Provar com o Nano Banana 3" veste o avatar peça por peça, ou você faz a prova no Google Flow. Dá para enviar a foto de uma peça própria. |

## Onde editar

| Área | Arquivos |
| --- | --- |
| Página e estilos | [web/index.html](web/index.html), [web/estilo.css](web/estilo.css) |
| Fluxo da interface | [web/app.js](web/app.js) |
| Pessoa realista em 4 ângulos | [web/giro.mjs](web/giro.mjs) |
| Modelo 3D (GLB) | [web/visor3d.mjs](web/visor3d.mjs) (Three.js), [servidor/geracao/meshy.mjs](servidor/geracao/meshy.mjs) |
| Imagens realistas e looks prontos | [web/midia.mjs](web/midia.mjs), [web/midia](web/midia), [docs/midia.md](docs/midia.md) |
| Medidas e tabela de tamanhos | [web/medidas.mjs](web/medidas.mjs) |
| Prompts do Nano Banana | [web/prompts.mjs](web/prompts.mjs) |
| Catálogo de peças | [web/catalogo.mjs](web/catalogo.mjs), [web/midia/pecas](web/midia/pecas) |
| Servidor e API | [servidor.mjs](servidor.mjs) |
| Geradores de imagem | [servidor/geracao](servidor/geracao) |

Documentos: [pesquisa de mercado](docs/pesquisa-de-mercado.md), [como as imagens foram geradas](docs/midia.md).

### Trocar ou adicionar um gerador

Cada gerador é um arquivo em `servidor/geracao/` com duas funções:

```js
gerarVista({ vista, fotos, medidas, modelagem, base }) // -> { imagem: 'data:image/png;base64,...' }
provar({ avatar, peca, medidas, modelagem, tamanho })  // -> { imagem: 'data:image/png;base64,...' }
```

Registre o novo arquivo em `servidor/geracao/index.mjs` e escolha-o com `MIMO_GERADOR`. Assim dá para testar outros modelos (por exemplo, Vertex AI ou um serviço de prova virtual dedicado) sem mexer na interface.

## Limites desta versão

- A pessoa realista gira em **quatro ângulos fixos** (como as poses p0 a p3 do vyra). O giro livre em 360° vem do modelo 3D da Meshy, que precisa da chave.
- As provas prontas existem para quatro combinações na modelo feminina. Outras combinações, a modelo masculina e o avatar da cliente passam pelo Nano Banana 3 (API ou Flow).
- As marcas de medida sobre a pessoa são posicionadas pela modelagem, não medidas na foto da cliente.
- Peças e preços são ilustrativos. Não há carrinho nem pagamento.
- Sem banco de dados: medidas ficam no `localStorage`, e as fotos somem ao fechar a página.

## Caminho para o app

- A interface é HTML, CSS e módulos JavaScript sem build, prontos para virar PWA ou ir para um app com Capacitor.
- `medidas.mjs`, `prompts.mjs` e `catalogo.mjs` não dependem do navegador e podem ser reaproveitados no app e no servidor.
- A API (`/api/vista`, `/api/provar`, `/api/malha`) já é a mesma que um app chamaria.

## Privacidade

Fotos do corpo são dados sensíveis. O site pede autorização antes de usar as fotos, o servidor não grava imagens e só as repassa ao gerador escolhido. Antes de ir para produção, é preciso definir a política de privacidade (LGPD), o prazo de retenção no provedor de IA e o login da cliente.

## Licenças

Three.js © autores do Three.js, licença MIT: [licencas/THREE-LICENSE.txt](licencas/THREE-LICENSE.txt).
