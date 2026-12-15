# Imagens realistas do protótipo

Todas as imagens em `web/midia/` foram geradas no [Google Flow](https://labs.google/flow) com o modelo **Nano Banana 3**, em 2K, e convertidas para WebP (1600 px de altura nas pessoas, 1200 px nas peças).

## O que tem

| Pasta | Conteúdo |
| --- | --- |
| `modelos/` | Modelo feminina e modelo masculino, em base nude e pose A, nas vistas frente, três-quartos, perfil e costas. São o avatar de demonstração. |
| `pecas/` | Fotos de produto das 6 peças do catálogo, em fundo branco. |
| `looks/` | A modelo feminina vestindo 4 looks, nas mesmas 4 vistas: `vestido`, `blazer` (blazer, top e calça), `camisa-saia` e `regata-calca`. |

O nome de cada arquivo é `<pessoa ou look>-<vista>.webp`, com as vistas de `web/prompts.mjs` (`frente`, `tres-quartos`, `perfil`, `costas`).

## Como gerar mais

1. No Flow, gere primeiro a vista de frente. Use os prompts do site (etapa Avatar, modo "Manual no Google Flow"): estúdio marfim, luz suave, 9:16, corpo inteiro.
2. Para as outras vistas, anexe a frente como referência e peça só a mudança de ângulo. Assim o rosto e o corpo continuam os mesmos.
3. Para um look, anexe a vista da modelo e a foto de produto de cada peça, e use o prompt de "Fazer a prova no Google Flow".
4. Baixe em "2K Tamanho original", converta para WebP e registre o look em `LOOKS` (`web/midia.mjs`). O teste `testes/midia.test.mjs` confere se todos os arquivos existem.

As pessoas são fictícias, criadas pela IA. Não use fotos de pessoas reais sem autorização por escrito.
