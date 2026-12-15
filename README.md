# mimodesejo · provador virtual

Site do provador virtual **mimodesejo**. A cliente envia fotos, informa as medidas e experimenta as peças no próprio corpo: em um **corpo 3D** que se ajusta às medidas na hora e em **fotos ultra-realistas** geradas pelo **Nano Banana 3** (modelo de imagem do Google).

É a primeira versão, só para a web, feita para validar a experiência. A estrutura já separa a interface, os dados e a geração para facilitar a passagem para um app depois.

## Rodar

Precisa do Node.js 22 ou mais novo. Não há pacotes para instalar.

```sh
npm start        # http://127.0.0.1:4180
npm test         # medidas, prompts, geradores e servidor
```

Sem chave, o site roda em **modo simulado**: todo o fluxo funciona, e as vistas "realistas" usam as próprias fotos enviadas.

### Ligar o Nano Banana 3

1. Crie uma chave da Gemini API no [Google AI Studio](https://aistudio.google.com/apikey). O Nano Banana 3 (`gemini-nano-banana-3`) só está disponível no plano pago da API.
2. Copie `.env.example` para `.env` e preencha `GEMINI_API_KEY`.
3. Rode `npm start` de novo. O terminal mostra `gerador: Nano Banana (gemini-nano-banana-3)`.

A chave fica só no servidor. O navegador nunca a recebe.

### E o Google Flow?

O [Google Flow](https://labs.google/flow) usa o Nano Banana 3, mas não tem API pública para outro site chamar. Por isso o protótipo oferece dois caminhos:

- **Automático:** o servidor chama o mesmo modelo pela Gemini API (acima).
- **Manual no Google Flow:** na etapa Avatar, escolha "Manual no Google Flow". O site mostra o prompt de cada vista (frente, três-quartos, perfil e costas) e baixa as fotos de referência. Você gera no Flow e envia as imagens de volta. A prova das peças tem o mesmo caminho em "Fazer a prova no Google Flow".

Os dois caminhos usam os mesmos prompts (`web/prompts.mjs`), então o que funcionar no Flow funciona igual pela API.

## Como funciona

| Etapa | O que acontece |
| --- | --- |
| 1. Fotos | Frente (obrigatória), lateral, costas e rosto. As fotos são reduzidas no navegador e ficam só na memória da página. |
| 2. Medidas | Altura, busto, cintura, quadril e mais cinco opcionais. O corpo 3D muda enquanto você digita, com linhas de medida, e o site sugere o tamanho (PP a XG). |
| 3. Avatar | O gerador cria a vista de frente e, a partir dela, as outras três. No palco, arraste para girar entre as vistas. |
| 4. Provador | Toque nas peças para vestir o corpo 3D (combine parte de cima e de baixo). "Provar em foto realista" veste o avatar com o Nano Banana, peça por peça. Dá para enviar a foto de uma peça própria. |

## Onde editar

| Área | Arquivos |
| --- | --- |
| Página e estilos | [web/index.html](web/index.html), [web/estilo.css](web/estilo.css) |
| Fluxo da interface | [web/app.js](web/app.js) |
| Corpo 3D e peças em 3D | [web/corpo3d.mjs](web/corpo3d.mjs) (Three.js) |
| Medidas e tabela de tamanhos | [web/medidas.mjs](web/medidas.mjs) |
| Prompts do Nano Banana | [web/prompts.mjs](web/prompts.mjs) |
| Catálogo de peças | [web/catalogo.mjs](web/catalogo.mjs), [web/pecas](web/pecas) |
| Servidor e API | [servidor.mjs](servidor.mjs) |
| Geradores de imagem | [servidor/geracao](servidor/geracao) |

Documentos: [pesquisa de mercado](docs/pesquisa-de-mercado.md).

### Trocar ou adicionar um gerador

Cada gerador é um arquivo em `servidor/geracao/` com duas funções:

```js
gerarVista({ vista, fotos, medidas, modelagem, base }) // -> { imagem: 'data:image/png;base64,...' }
provar({ avatar, peca, medidas, modelagem, tamanho })  // -> { imagem: 'data:image/png;base64,...' }
```

Registre o novo arquivo em `servidor/geracao/index.mjs` e escolha-o com `MIMO_GERADOR`. Assim dá para testar outros modelos (por exemplo, Vertex AI ou um serviço de prova virtual dedicado) sem mexer na interface.

## Limites desta versão

- O **corpo 3D é paramétrico**: um manequim que segue as medidas, não uma malha reconstruída das fotos. O realismo do rosto e da pele vem das imagens do Nano Banana. O próximo passo para um 3D fiel é plugar um serviço de foto para malha 3D (GLB) e carregar o resultado no mesmo palco.
- As peças em 3D são formas simplificadas, para dar ideia de cor, comprimento e caimento.
- Peças e preços são ilustrativos. Não há carrinho nem pagamento.
- Sem banco de dados: medidas ficam no `localStorage`, e as fotos somem ao fechar a página.

## Caminho para o app

- A interface é HTML, CSS e módulos JavaScript sem build, prontos para virar PWA ou ir para um app com Capacitor.
- `medidas.mjs`, `prompts.mjs` e `catalogo.mjs` não dependem do navegador e podem ser reaproveitados no app e no servidor.
- A API (`/api/vista`, `/api/provar`) já é a mesma que um app chamaria.

## Privacidade

Fotos do corpo são dados sensíveis. O site pede autorização antes de usar as fotos, o servidor não grava imagens e só as repassa ao gerador escolhido. Antes de ir para produção, é preciso definir a política de privacidade (LGPD), o prazo de retenção no provedor de IA e o login da cliente.

## Licenças

Three.js © autores do Three.js, licença MIT: [licencas/THREE-LICENSE.txt](licencas/THREE-LICENSE.txt).
