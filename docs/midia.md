# Imagens realistas do protótipo

Todas as imagens em `web/midia/` foram geradas no [Google Flow](https://labs.google/flow) com o modelo **Nano Banana 3**, em 2K, e convertidas para WebP (1600 px de altura nas pessoas, 1200 px nas peças).

## O que tem

| Pasta | Conteúdo |
| --- | --- |
| `modelos/` | Modelo feminina e modelo masculino, em base nude e pose A, nas vistas frente, três-quartos, perfil e costas. São o avatar de demonstração. |
| `pecas/` | Fotos de produto das 6 peças do catálogo, em fundo branco. |
| `provas/` | A modelo feminina vestindo cada combinação possível das 6 peças (19 combinações, mais `base` sem peças), nas vistas `frente`, `lado-esq`, `costas` e `lado-dir`. O nome é `<peças>-<vista>.webp`, com as peças na ordem vestido, camisa, top, calca, saia, blazer (por exemplo `top-saia-blazer-costas.webp`). |
| `capa.webp` | Foto da capa do site. |

Em `modelos/`, o nome é `<pessoa>-<vista>.webp`, com as vistas de `web/prompts.mjs` (`frente`, `tres-quartos`, `perfil`, `costas`).

As 5 peças sozinhas (`camisa`, `top`, `calca`, `saia`, `blazer`) por enquanto só têm a frente: o Flow chegou ao limite de uso antes dos outros ângulos. O site mostra só a frente nesses casos.

## Como gerar mais

1. No Flow, gere primeiro a vista de frente. Use os prompts do site (etapa Avatar, modo "Manual no Google Flow"): estúdio marfim, luz suave, 9:16, corpo inteiro.
2. Para uma combinação, anexe a frente da modelo (base nude) e a foto de produto de cada peça, e peça a prova de frente.
3. Abra a prova de frente no Flow, clique em **Editar** e peça só a mudança de ângulo: costas ("she has turned around 180 degrees") e lado esquerdo ("her nose points to the right edge of the frame"). Assim o rosto, o corpo e a roupa continuam os mesmos.
4. O Nano Banana 3 costuma virar o rosto para o mesmo lado nos dois perfis, então o lado direito é o lado esquerdo espelhado.
5. Baixe em "2K Tamanho original", converta para WebP em 900 × 1600 e registre os ângulos em `PROVAS` (`web/midia.mjs`). O teste `testes/midia.test.mjs` confere se todos os arquivos existem.

As pessoas são fictícias, criadas pela IA. Não use fotos de pessoas reais sem autorização por escrito.

## Teste de 8 ângulos (saia + blazer)

O look `saia-blazer` tem também as diagonais `frente-esq`, `costas-esq` (geradas no Flow) e `frente-dir`, `costas-dir` (espelhadas). Com 8 fotos a virada é de 45° e quase não aparece foto dupla. Para ligar em outro look, gere as duas diagonais e troque `TODAS` por `OITO` em `web/midia.mjs`.
