---
title: Girar e escalar
summary: Gire coisas em torno de um ponto clicando ou digitando graus, e redimensione-as uniformemente por um fator.
keywords: alças de escala, esticar, não uniforme, por eixo, espelhar, cópia espelhada, espelhar ao longo de, girar, virar, ângulo, graus, transferidor, escala, redimensionar, ampliar, reduzir, fator, escala uniforme, escalar cada, tamanho aleatório, gradiente, variar uma matriz
from: e9c5ccde
---

## Girar

{{ui:Girar}} ({{key:Q}}) gira a seleção em torno de um ponto central. São três cliques: o centro, uma direção inicial e a direção final.

1. Selecione o que quer girar. Se nada estiver selecionado, Girar pega a coisa em que você clicar primeiro.
2. Pressione {{key:Q}}. Um anel segue o ponteiro, mostrando o plano em que você vai girar.
3. Clique no centro da rotação.
   - No chão ou em espaço vazio, o anel fica deitado (azul): a rotação é em torno de um eixo vertical, como girar um edifício no seu terreno.
   - Em uma face, o anel fica no plano dessa face: a rotação é em torno da direção própria da face. Clique em uma parede para girar algo em torno de um eixo horizontal.
4. Clique em um ponto que define onde o ângulo começa, por exemplo ao longo de uma aresta do que você está girando.
5. Mova o ponteiro em torno do centro. O ângulo aparece na dica e na caixa de valor ({{ui:Ângulo}}). Ele clica em passos de 15° quando você chega perto de um.
6. Clique para terminar, ou digite o ângulo em graus e pressione {{key:Enter}}: `90`, `45`, `-30`.

   Ângulos positivos giram no sentido anti-horário, visto do lado para o qual o anel está voltado.

Pressione {{key:Ctrl}} (ou {{key:Alt}}) enquanto gira para girar uma **cópia** e deixar o original onde está, como com Mover; a dica diz se a cópia está ativa, e pressionar a tecla de novo a desativa. Digite `3x` logo depois de uma cópia girada para mais cópias em torno do mesmo centro.

Como Mover, girar parte de uma geometria conectada torce as faces presas a ela. Agrupe as coisas primeiro para girá-las inteiras.

:::note
A dica diz que as teclas de seta escolhem o eixo de rotação, mas nesta versão elas orbitam a vista antes do primeiro clique. Para escolher o eixo, clique no centro em uma face voltada para o lado que você quer. Veja [Ainda não implementado](topic:not-built-yet).
:::

## Escala

{{ui:Escala}} ({{key:S}}) redimensiona a seleção. Selecione primeiro o que quer redimensionar, depois pressione {{key:S}}: pequenos quadrados (alças) aparecem nos cantos, nas arestas e nos meios dos lados da sua caixa.

### Esticar ou escalar com as alças

- Uma alça de **canto** escala uniformemente em todas as direções, em torno do canto oposto.
- A alça no meio de um **lado** estica apenas nessa direção, em torno do lado oposto: deixa uma caixa mais comprida sem deixá-la mais alta.
- A alça no meio de uma **aresta da caixa** estica nas duas direções que a cruzam.
- Segure {{key:Ctrl}} ao clicar em uma alça para escalar em torno do meio da caixa.

Clique em uma alça, mova o ponteiro e clique de novo; ou clique na alça e digite um fator (`2` dobra, `0.5` reduz à metade) e pressione {{key:Enter}}. Para dar a cada direção o seu próprio fator, digite três, para vermelho, verde e azul: `2,1,0.5`. Dentro de um grupo aberto, as direções são as do próprio grupo.

### Escalar em torno de qualquer ponto

Clique em qualquer lugar que não seja uma alça para escalar uniformemente em torno de um ponto seu. São três cliques:

1. Selecione o que quer redimensionar. Se nada estiver selecionado, Escala pega a coisa em que você clicar primeiro.
2. Pressione {{key:S}}.
3. Clique no ponto que fica parado (não em uma alça), por exemplo um canto inferior.
4. Clique em um ponto de referência. Sua distância ao primeiro ponto conta como 1×.
5. Mova o ponteiro em direção ou para longe do primeiro ponto. O fator aparece na dica e na caixa de valor ({{ui:Escala}}).
6. Clique para terminar, ou digite um fator e pressione {{key:Enter}}: `2` dobra o tamanho, `0.5` reduz à metade.

### Escalar para um tamanho exato

Para deixar algo com um comprimento exato, calcule o fator: comprimento novo dividido pelo comprimento atual. No modo de três cliques, a caixa de valor faz aritmética, então digite `4.2/3.6` para tornar uma parede de 3.6 m com 4.2 m de comprimento. A caixa de valor de uma alça aceita apenas números simples: calcule o fator primeiro (4.2 dividido por 3.6 é cerca de 1.1667). Selecione a aresta primeiro para ler o seu comprimento atual em {{ui:Informações da entidade}}.

### Corrigir uma importação com o tamanho errado

Arquivos OBJ não têm unidade, então um modelo desenhado em milímetros chega 1000 vezes maior. Selecione o grupo importado, pressione {{key:S}}, clique em uma alça de canto e digite `0.001` e pressione {{key:Enter}}. Para um modelo desenhado em polegadas, digite `0.0254`.

## Coisas a saber

- Escalar em torno de um ponto com os três cliques é uniforme. Para esticar em uma só direção, use uma alça de lado ou de aresta (veja acima).
- Escalar um grupo ou componente altera a cópia que você escalou; as outras cópias de um componente mantêm o seu tamanho.
- Pressione {{key:Esc}} antes do último clique para cancelar.

## Escalar cada

Quando quarenta árvores, aletas ou azulejos feitos com uma matriz parecem parecidos demais, selecione todos e abra {{ui:Escalar cada…}} (menu Ferramentas, ou pesquise por ele). Cada grupo, componente ou sólido fechado selecionado é redimensionado em torno do seu próprio ponto, não de um ponto para a seleção inteira.

1. Selecione os objetos. Faces soltas que não são um sólido fechado ficam de fora, e a caixa de diálogo diz quantas.
2. Abra {{ui:Escalar cada…}} e escolha como: {{ui:O mesmo fator}}, {{ui:Fator aleatório entre dois valores}} ou {{ui:Gradiente}}. Um fator pode ser `1.2`, `120%` ou `+20%`.
3. Para aleatório, digite os dois fatores e uma semente. A mesma semente sempre dá os mesmos tamanhos; {{ui:Nova semente}} dá outros. Para um gradiente, escolha onde ele vai: de uma ponta da seleção à outra, ao longo do vermelho, verde ou azul, ou para longe do meio (menor no meio).
4. Escolha {{ui:Nas três direções}} ou {{ui:Somente altura}}, e o que fica parado: o meio do objeto, o meio da sua base (ele continua apoiado no chão) ou a sua própria origem.
5. Os tamanhos aparecem conforme você altera os campos. {{ui:Cancelar}} devolve tudo; {{ui:Escalar cada}} mantém como uma única etapa de desfazer.

Um componente é redimensionado apenas onde você o escalou: as suas outras colocações e o próprio componente permanecem como estão. Um objeto girado é escalado nos eixos do grupo aberto, então pode sair inclinado.

## Espelhar

{{ui:Editar}} › {{ui:Mais}} › {{ui:Espelhar ao longo do vermelho}}, {{ui:Espelhar ao longo do verde}} ou {{ui:Espelhar ao longo do azul}} espelha a seleção no lugar, através do meio da sua caixa: uma escada de mão esquerda vira uma de mão direita. As faces continuam voltadas para fora, e um grupo ou componente é espelhado como um todo (o seu interior não é reescrito).

{{ui:Cópia espelhada ao longo do vermelho}} (e verde, azul) deixa o original onde está e põe uma cópia espelhada ao lado dele, através do lado distante da caixa da seleção: a outra porta de um par, a outra asa de um edifício. A geometria solta que toca ali se une ao original, como sempre acontece com geometria que se toca; faça o original um grupo primeiro para mantê-los separados.

Dentro de um grupo aberto, vermelho, verde e azul são os eixos do próprio grupo.
