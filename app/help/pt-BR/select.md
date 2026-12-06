---
title: Selecionar coisas
summary: Clique, dê duplo e triplo clique, arraste uma janela ou uma caixa de cruzamento, adicione e remova com teclas modificadoras, filtre o que pode ser escolhido (faces, arestas, vértices, objetos) e apague.
keywords: selecionar, seleção, filtro de seleção, filtro, vértices, faces, arestas, objetos, janela, cruzamento, adicionar à seleção, desmarcar, selecionar tudo, triplo clique, duplo clique, excluir, apagar, semelhante, igual, mesma forma, selecionar por tamanho, parecido, duplicatas
from: b9689534
---

{{ui:Selecionar}} ({{key:Space}}) é a ferramenta com que o ModelCraft começa, e aquela a que {{key:Esc}} leva você de volta. As coisas selecionadas ficam azuis, e {{ui:Informações da entidade}} à direita diz o que elas são.

## Clicar

| Faça isto | Seleciona |
|---|---|
| Clique em uma face ou aresta | Essa face ou aresta |
| Clique em um grupo ou componente | O grupo ou componente inteiro |
| Dê um duplo clique em uma face | A face e as suas arestas |
| Dê um duplo clique em uma aresta | A aresta e as faces dos dois lados |
| Dê um duplo clique em um grupo ou componente | Abre para edição (veja [Grupos e componentes](topic:groups-components)) |
| Dê um triplo clique em uma face ou aresta | Tudo o que está conectado a ela: o objeto inteiro |
| Clique em espaço vazio | Nada (limpa a seleção) |
| Dê um duplo clique em espaço vazio enquanto edita um grupo | Fecha o grupo |

As arestas são mais fáceis de acertar que as faces: quando o ponteiro está a alguns pixels de uma aresta, o clique pega a aresta.

## Arrastar uma caixa

- **Da esquerda para a direita** desenha uma caixa sólida: uma seleção por **janela**. Só o que está totalmente dentro dela é selecionado.
- **Da direita para a esquerda** desenha uma caixa tracejada: uma seleção por **cruzamento**. Qualquer coisa que a caixa toque é selecionada, e uma face é selecionada quando a caixa fica inteiramente dentro dela.

Um grupo ou componente conta como uma coisa só: uma janela precisa conter todo ele; um cruzamento só precisa tocá-lo.

## Adicionar e remover

Segure uma tecla enquanto clica ou arrasta:

| Tecla | Efeito |
|---|---|
| {{key:Shift}} | Alterna: adiciona o que não está selecionado, remove o que está |
| {{key:Mod}} | Adiciona |
| {{key:Shift}} e {{key:Mod}} juntos | Remove |

Para selecionar tudo no modelo (ou tudo no grupo que você está editando), pressione {{key:Mod+A}}.

## Limpar a seleção

Pressione {{key:Esc}} (com {{ui:Selecionar}} como ferramenta), ou clique em espaço vazio.

## Apagar o que está selecionado

Pressione {{key:Delete}} ou {{key:Backspace}}. Faces, arestas, grupos e linhas-guia na seleção são removidos em uma única etapa; {{key:Mod+Z}} os traz de volta.

Apagar uma aresta remove as faces que precisam dela, a não ser que a aresta só separasse duas faces no mesmo plano: então as duas faces se unem em uma só. Apagar uma face deixa as suas arestas. Veja [Apagar e limpar](topic:erase).

## Filtrar o que o ponteiro pode escolher

O botão **Selecionar: Tudo**, no canto superior esquerdo da vista, limita a ferramenta {{ui:Selecionar}} aos tipos que você escolher: **Faces**, **Arestas**, **Vértices** e **Objetos** (grupos e componentes). Clique nele para abrir um menu com uma caixa de seleção para cada tipo, ou pressione {{key:Shift+F}} para percorrê-los um de cada vez e voltar a Tudo. {{key:Shift+Alt+F}} volta direto a Tudo.

Enquanto o filtro está ligado, o botão fica preenchido e diz **Selecionar: Só arestas**, um contorno percorre a vista, e a linha de mensagem diz o que pode ser escolhido. Passar o mouse e clicar seguem o filtro: o que se ilumina sob o ponteiro é o que um clique pega, e um arraste de caixa pega apenas esses tipos.

| Tipo | O que faz |
|---|---|
| Faces | Só faces. Uma aresta próxima ao ponteiro é ignorada, e a face atrás dela é escolhida |
| Arestas | Só arestas. Uma aresta escondida atrás de uma face não é oferecida |
| Vértices | As extremidades das arestas, a alguns pixels do ponteiro, desenhadas como um ponto (um anel enquanto você só passa o mouse). Um vértice selecionado não tem tamanho para mover ou copiar; ele marca um lugar. Uma janela pega todo vértice dentro dela |
| Objetos | Só grupos e componentes: um clique em qualquer face ou aresta de um deles pega o grupo inteiro |

## Escolher o que está escondido atrás de algo

Pressione {{key:Shift+L}} com o ponteiro sobre o lugar, ou pressione o botão esquerdo e segure-o parado por meio segundo, para abrir uma lista de tudo sob o ponteiro, o mais próximo primeiro: **Face**, **Aresta**, **Canto** (um vértice) e **Objeto**. É o equivalente 3D de {{ui:Lista no ponteiro}} no CadCraft. Funciona com a ferramenta {{ui:Selecionar}}, no grupo aberto.

- A linha em que você está fica contornada na vista. {{key:Down}} e {{key:Up}} (ou {{key:Tab}} e {{key:Shift+Tab}}) percorrem a lista, e apontar para uma linha também.
- Em uma linha que tem algo na frente, o modelo é desenhado em transparência (o estilo raio X), para que você veja a face, aresta ou canto em que está. O estilo volta quando a lista fecha.
- {{key:Enter}} ou um clique em uma linha a seleciona. {{key:Esc}} ou um clique em outro lugar fecha a lista e não seleciona nada.
- Ela segue o filtro de seleção acima: com um filtro ligado, só esses tipos aparecem; desligado, todos aparecem. Arestas e cantos que uma face esconde também são listados. Um grupo que você não abriu é um objeto só.

Faces, arestas e vértices são obtidos do contexto aberto: um grupo que você não abriu conta como um objeto. O filtro funciona na ferramenta {{ui:Selecionar}}; as ferramentas de desenho e de edição escolhem o que precisam. Nada fica guardado: uma nova sessão começa com o filtro desligado.

## Selecionar dentro de um grupo

Clicar em um grupo seleciona o grupo inteiro. Para selecionar uma face dentro dele, dê um duplo clique no grupo para abri-lo, depois clique. Enquanto um grupo está aberto, os cliques só alcançam o que está dentro dele; o resto fica esmaecido. Pressione {{key:Esc}} com nada selecionado, ou dê um duplo clique em espaço vazio, para fechá-lo.

A {{ui:Estrutura}} à esquerda seleciona grupos e componentes pelo nome, o que ajuda quando eles estão ocultos atrás de outras coisas.

## Selecionar pelo aspecto e pela nitidez

Dois comandos no menu {{ui:Editar}} selecionam muitas coisas de uma vez, sem alterá-las.

- {{ui:Selecionar faces com a mesma aparência}}: selecione primeiro uma face. Toda face no grupo aberto (ou no modelo) que tenha a mesma cor ou o mesmo material fica então selecionada. Faces sem cor contam como uma aparência só, então selecionar uma face sem cor encontra todas as faces sem cor. Faces ocultas ficam de fora. Nada é pintado; isto apenas seleciona, para que você possa mover, ocultar ou apagar essas faces, ou abrir {{ui:Informações da entidade}}.
- {{ui:Selecionar arestas vivas...}} pede um ângulo e seleciona toda aresta em que as duas faces se afastam uma da outra por mais que esse número de graus. 0 é plano e 90 é um canto reto, então 30 encontra os cantos e deixa as curvas suaves em paz. O ângulo que você digitou é oferecido de novo na próxima vez. Arestas de uma só face, arestas suaves, arestas ocultas e arestas onde três ou mais faces se encontram não têm um único ângulo e não são contadas. Um objeto feito como malha diz isso e aponta para a área de trabalho Malha.

## Selecionar sólidos semelhantes

{{ui:Selecionar sólidos semelhantes…}} (menus Editar e Selecionar; pesquise por semelhante, igual, mesma forma ou selecionar por tamanho) escolhe sólidos no grupo aberto pelo que eles são, não pelo seu aspecto. Selecione primeiro um ou mais sólidos e depois escolha **Por**.

- **Mesma forma** seleciona todo sólido cujo volume, área de superfície e três tamanhos principais concordem com um sólido selecionado dentro da **Tolerância** (uma porcentagem do maior valor; 1 é um bom começo). Uma cópia, um sólido desenhado de novo e um sólido girado de qualquer maneira são iguais. Um sólido escalado por 2 não é, e tampouco uma caixa de 12 de altura ao lado de uma de 10 de altura, até que a tolerância seja larga o bastante. Uma imagem espelhada conta como igual: as medidas não conseguem distingui-la.
- **Tamanho** seleciona por **Volume** ou por **Maior lado**, **Menor que**, **Maior que** ou **Entre**. Os valores começam a partir do primeiro sólido selecionado, nas unidades do modelo (volume em cubos da unidade mostrada). O maior lado é o lado mais longo da caixa ao redor do sólido como ele está, então girar um sólido pode alterá-lo; o volume não muda.

A janela informa quantos sólidos são encontrados conforme você altera os valores. {{ui:Selecionar}} define a seleção (os sólidos com que você começou permanecem nela para Mesma forma); nada no modelo muda e não há nada a desfazer. Coisas selecionadas que não são sólidos fechados ficam de fora, e a janela informa quantas. Só sólidos colocados no grupo aberto são examinados, não grupos dentro de grupos, e sólidos ocultos ficam de fora.
