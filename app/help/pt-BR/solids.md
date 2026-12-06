---
title: "Ferramentas de sólidos: união, subtração, interseção"
summary: Una grupos e componentes fechados em um só, recorte um a partir de outro, ou mantenha apenas o que eles compartilham.
keywords: sólido, sólidos, inspetor de sólidos, não é sólido, corrigir sólido, furo, aresta solta, do avesso, união, juntar, combinar, mesclar, subtração, diferença, cortar, furo, interseção, interseccionar, booleana, casca externa, punção, carimbo, cortar através, cortador de biscoito, matriz, blocos, tijolos, cubos, voxel, pinos, peças de brinquedo
from: 8b6d3e8b
---

As ferramentas de sólidos combinam **sólidos**: grupos e componentes cujas faces fecham um volume, com cada aresta unindo exatamente duas faces. {{ui:Informações da entidade}} diz {{ui:Sólido}}: {{ui:Sim}} para um, e mostra o seu volume.

Elas ficam no menu {{ui:Sólidos}} no grupo {{ui:Organizar}}.

## Quando algo não é um sólido

Selecione o grupo ou componente. Quando ele não é um sólido, {{ui:Informações da entidade}} diz por quê, por exemplo "Não é um sólido: 4 arestas fazem fronteira com um furo · 1 aresta solta":

| Problema | O que significa |
|---|---|
| Arestas fazem fronteira com um furo | Uma face está faltando |
| Arestas compartilhadas por três faces ou mais | Uma face divide o interior, ou duas formas se tocam ao longo de uma aresta |
| Faces dentro da forma | Uma parede deixada dentro do volume |
| Arestas soltas | Linhas que não delimitam nenhuma face |
| Faces viradas do avesso | As suas faces da frente voltadas para dentro, contra os seus vizinhos |

{{ui:Mostrar problemas}} o abre com essas arestas e faces selecionadas, para que você as veja. {{ui:Corrigir}} conserta os casos simples em uma etapa de desfazer: remove arestas soltas e faces dentro da forma, vira as faces para o lado certo e fecha furos cuja borda está plana. Qualquer coisa que não possa ser consertada com segurança (um furo que não é plano, uma aresta compartilhada por muitas faces) fica com você, e a ferramenta diz o que sobrou.

## União

1. Selecione dois ou mais sólidos (clique em um, {{key:Ctrl}}+clique nos outros).
2. {{ui:Sólidos}} › {{ui:União}}.

Eles se tornam um sólido só, em um grupo. Onde se sobrepunham, as faces de dentro desaparecem.

## Subtração

1. {{ui:Sólidos}} › {{ui:Subtração}}.
2. Clique no sólido a **tirar** (o cortador).
3. Clique no sólido a **cortar**.

O que sobra do segundo sólido permanece; o cortador é consumido. Por exemplo, para fazer um furo através de um bloco, desenhe um poste atravessando-o, transforme o poste em grupo, depois subtraia o poste do bloco.

## Punção

Selecione dois ou mais sólidos: o **primeiro** em que você clicar é a punção; os outros são cortados. Depois {{ui:Sólidos}} › {{ui:Puncionar…}}.

A **sombra** da punção é o contorno que você vê quando olha para ela reta ao longo de um eixo. Um anel tem uma sombra em forma de anel, então ele corta um anel e deixa o miolo como uma peça solta no mesmo grupo. Escolha a {{ui:Direção}} (ao longo de X, Y ou Z), e a sombra é cortada através de cada um dos outros sólidos de ponta a ponta, onde quer que a punção fique na frente deles: acima, abaixo, ao lado ou meio dentro.

- {{ui:Folga}} aumenta o contorno em todas as direções (com cantos arredondados), para um furo um pouco maior que a punção.
- {{ui:Manter a punção}} (ligado) deixa a punção onde está, para que você possa movê-la e puncionar de novo. Desligado, ela é removida.
- A janela informa quantos sólidos são cortados e quanto volume é retirado, e nomeia os sólidos que o contorno não alcança. Eles permanecem como estão.
- Cada sólido cortado mantém o seu grupo, nome, cor, etiqueta e lugar. A punção inteira é uma única etapa de desfazer.

Difere da Subtração em uma frase: a Subtração retira só a sobreposição e consome o cortador; a Punção corta o contorno de ponta a ponta e mantém a punção.

Os furos não guardam memória da punção: se você a mover depois, os furos antigos permanecem. Puncione de novo para um novo. A seleção mantém a ordem em que você clicou, então clique na punção primeiro.

## Construir a partir de blocos

Selecione um ou mais sólidos, depois {{ui:Mais}} › {{ui:Criar a partir de blocos…}} (ou pesquise por blocos, tijolos, cubos, voxel, pixel ou pinos). Ele refaz o sólido como uma **cópia** feita de pequenas peças, em um grupo novo com o nome do original seguido de ", blocos" ou ", tijolos". Escolha o {{ui:Tipo}}:

- **Blocos**: uma pilha de cubos iguais. {{ui:Tamanho}} é a aresta de um cubo; começa com o lado mais longo dividido por 40.
- **Tijolos**: tijolos com pinos, em fiadas, cada fiada girada um quarto de volta em relação à de baixo, com uma lista: quantos tijolos de cada tamanho. {{ui:Passo dos pinos}}, {{ui:Altura da fiada}}, {{ui:Diâmetro do pino}} e {{ui:Altura do pino}} começam em 8 mm, 9.6 mm, 4.8 mm e 1.7 mm; são tamanhos iniciais, altere-os para o seu tijolo. {{ui:Escala}} multiplica todos os quatro. Os pinos ficam apenas onde nada está acima de um tijolo.

A janela mostra as células ao longo de X, Y e Z, quantos blocos ou tijolos, e quantos triângulos, e recalcula 300 ms depois que você para de digitar. {{ui:Copiar a lista}} coloca as linhas na área de transferência; {{ui:Salvar a lista como CSV}} salva um arquivo com as colunas largura, comprimento e quantidade.

- Uma célula é preenchida quando o seu **meio** está dentro do sólido. Uma parede mais fina que uma célula pode, por isso, sair com vãos, e uma placa fina pode desaparecer. Use um tamanho menor.
- Mais de 200 células ao longo do lado mais longo é recusado; a janela informa o menor tamanho a digitar. Também é recusado um resultado grande demais para ser mantido como sólido.
- {{ui:Um sólido para cada tijolo}} faz de cada tijolo um sólido próprio (tijolos de mesma forma compartilham uma forma). Acima de 2000 tijolos fica desligado e esmaecido: cada fiada é então um sólido só com seus pinos. Nessa forma, os pinos são prismas fechados separados que entram um pouco na laje, não uma malha única com ela.
- Cubos que se tocam só ao longo de uma aresta ou em um canto não imprimiriam como uma peça só: são feitos como sólidos separados, e a janela diz isso.
- {{ui:Ocultar o original}} oculta o original na mesma etapa, então um Desfazer o traz de volta e remove a cópia.

A cópia não segue o original: altere o original e construa de novo. Não são feitos: inclinações, placas finas e outros tijolos especiais, cores do original, degraus de construção, uma verificação de que os tijolos se mantêm juntos.

## Interseção

Selecione dois ou mais sólidos, depois {{ui:Sólidos}} › {{ui:Interseção}}. Só a parte que todos eles compartilham é mantida.

## Juntas de madeira

Duas tábuas que se encontram podem ser unidas com um espigão e a sua mortalha, um encaixe ou um rebaixo: veja [Junta de madeira](topic:wood-joints).

## Coisas a saber

- O resultado é um grupo novo. Ele mantém o nome, a cor e a etiqueta do primeiro sólido (na Subtração: o que você cortou). Cores pintadas nas suas faces não são mantidas.
- As faces planas do resultado são faces únicas. Lados redondos saem como as facetas planas com que foram desenhados.
- Se um grupo ou componente não for um sólido, a ferramenta diz qual e não muda nada. Procure uma face faltando ou uma face solta dentro dele.
- Dentro de um grupo aberto, as ferramentas trabalham sobre os grupos e componentes desse grupo.
- Cada ferramenta é uma etapa de desfazer.
- Na primeira vez que você usa uma ferramenta de sólidos, o seu motor (manifold-3d) é carregado, o que pode levar um momento.
