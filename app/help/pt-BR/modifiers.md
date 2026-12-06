---
title: Modificadores em uma malha, um grupo ou um componente
summary: Escale, espelhe, crie matrizes, suavize, chanfre, corte e dobre uma malha sem alterá-la, e repita ou escale um grupo ou componente com a mesma pilha; torne-o permanente quando estiver pronto.
keywords: modificador, modificadores, pilha, grupo, componente, escala, calcular, editar origem, não destrutivo, espelho, matriz, matriz radial, subdivisão, superfície de subdivisão, suavizar, chanfro, solidificar, espessura, booleana, cortar, deslocar, ruído, soldar, decimar, simplificar, treliça, gaiola, deformação de curva, dobrar, envolver, deformar, torcer, afunilar, esticar, aplicar
from: 5ce97d5a
---

Um **modificador** muda o que uma malha mostra sem alterar a própria malha. Espelhe metade de uma peça e modele só essa metade; arredonde uma caixa com uma superfície de subdivisão e continue editando a caixa. Os modificadores ficam em uma **pilha** e funcionam em ordem, de cima para baixo. O que você vê, exporta, imprime e renderiza é a malha com todos os modificadores que estiverem ligados.

## Adicionar um modificador

1. Selecione uma malha. Na área de trabalho Modelo, a sua seção **Modificadores** fica em {{ui:Informações da entidade}}; na área de trabalho {{ui:Malha}}, fica no painel à direita.
2. Escolha um em {{ui:Adicionar um modificador…}}. Ele vai para o fim da pilha.
3. Altere as suas configurações abaixo do nome. Comprimentos aceitam os mesmos valores da caixa de valor, então `600mm`, `2'6"` e `(6m)/4` funcionam.

Cada alteração é uma etapa de desfazer: {{key:Mod+Z}} a desfaz.

## Os botões de cada modificador

- A caixa de seleção liga ou desliga o modificador.
- O botão de tela mostra ou oculta o modificador na vista (ele permanece na pilha).
- O botão de câmera mostra ou oculta o modificador em imagens e vídeos renderizados, então um modificador pode servir só para renderizações (ou só para a vista).
- As setas o movem para cima ou para baixo na pilha. A ordem importa: espelhar e depois subdividir dá uma costura suave; subdividir e depois espelhar não dá.
- {{ui:Aplicar}} torna a forma parte da malha: os modificadores acima dele e este são aplicados à própria malha e saem da pilha. É uma etapa de desfazer.
- A cruz o remove.

## Os modificadores

| Modificador | O que faz |
| --- | --- |
| Escala | Escala em torno da origem do objeto, com um fator para vermelho, verde e azul. Também em grupo ou componente. |
| Espelho | Adiciona uma cópia espelhada através de vermelho, verde ou azul, pela origem da malha, e une as metades onde se encontram. |
| Matriz | Copia em linha (um passo do seu próprio tamanho, vezes os números que você der, mais um passo fixo), em torno de um eixo, ou ao longo de uma curva no modelo. Um grupo ou componente segue a linha. |
| Superfície de subdivisão | Suaviza a malha por subdivisão Catmull-Clark. Arestas vivas continuam vincadas. Renderizações podem usar mais níveis que a vista. |
| Chanfro | Arredonda toda aresta mais aguda que o ângulo que você der. |
| Solidificar | Dá a uma superfície uma espessura e fecha a borda. |
| Booleana | Recorta, une ou mantém a sobreposição com outro objeto do modelo. Ambos precisam ser sólidos fechados. |
| Deslocar | Move a superfície para dentro ou para fora por ruído suave. A mesma semente dá as mesmas ondulações sempre. |
| Soldar | Une vértices mais próximos que uma distância. |
| Decimar | Mantém uma parte dos triângulos, removendo os que menos mudam a forma. |
| Suavizar | Relaxa os vértices em direção aos seus vizinhos. |
| Treliça | Dobra a malha com uma gaiola: mova os pontos da gaiola e a malha segue. |
| Deformação de curva | Dobra a malha ao longo de uma curva no modelo, ao longo de vermelho, verde ou azul. |
| Envolver | Move cada vértice para o ponto mais próximo de outro objeto. |
| Deformar | Torce, dobra, afunila ou estica a malha ao longo de vermelho, verde ou azul, por um ângulo ou um fator que você digitar. Veja abaixo. |

## Deformar: torcer, dobrar, afunilar, esticar

Escolha {{ui:Deformar (torcer, dobrar, afunilar, esticar)}}, depois um **Tipo** e um **Eixo**, e digite o ângulo ou o fator. A malha mantém a sua própria forma até você pressionar {{ui:Aplicar}}.

- **Torcer** gira cada fatia em torno do eixo por uma parte do ângulo: nada no início, o ângulo inteiro no fim. 90 em azul gira o topo um quarto em relação à base; a altura não muda.
- **Dobrar** curva o eixo em um arco circular do ângulo que você digitar, em direção ao primeiro dos outros dois eixos (para azul é vermelho, para vermelho é verde, para verde é azul), e mantém o comprimento ao longo do meio. 180 em uma barra longa faz as extremidades se voltarem uma para a outra.
- **Afunilar** escala a seção transversal de 1 no início até o **Fator** no fim: 0.5 deixa a extremidade com metade da largura e da profundidade; 1 não muda nada.
- **Esticar** torna o eixo mais longo pelo fator e mais fino na transversal, para que o volume se mantenha: 0.5 o deixa 1.5 vez mais alto; 0 não muda nada.
- **Começa em** e **Termina em** (0 a 1 ao longo do eixo) limitam onde atua. A parte antes fica como está; a parte depois é levada junto, sem mais alteração.
- **Deixar … sozinho** mantém um dos outros dois eixos no seu valor antigo.

Torcer, afunilar e esticar atuam em torno do eixo próprio do objeto, que passa pela sua origem, como Escala. O ângulo vai de −3600 a 3600 graus. Uma malha sem comprimento ao longo do eixo aparece como está, com uma nota. Deformar não é oferecido em um grupo ou componente (eles aceitam apenas Escala e Matriz).

Não testado ainda: animar as configurações, malhas muito densas, toque. Uma cópia do ModelCraft anterior a este modificador deixa de fora um Deformar de um arquivo que ela abre.

## Em um grupo ou componente

Um grupo ou componente também pode guardar uma receita, então o abajur de uma lâmpada pode ser uma **Escala** e uma **Matriz** de um só abajur, e mudar um número muda a lâmpada.

1. Selecione um grupo ou componente. Em {{ui:Informações da entidade}}, a sua seção **Modificadores** lista a pilha (vazia no começo).
2. Escolha {{ui:Escala}} ou {{ui:Matriz}} em {{ui:Adicionar um modificador…}}. O grupo vira um componente que é **o original, colocado pela pilha**. O original é mantido: edite-o e cada cópia segue imediatamente.
3. Escala aceita um fator para vermelho, verde e azul (`1, 1, 2` dobra a altura). Matriz aceita o número de cópias, um passo como parte do tamanho do resultado até então, e um passo extra em comprimentos.

A pilha vai de cima para baixo, nos eixos próprios do original, em torno da sua origem, então a ordem importa: uma Matriz de três cópias a 3 m de distância, seguida de Escala 2 em vermelho, põe as cópias a 6 m umas das outras; Escala primeiro e depois a Matriz as mantém a 3 m. A caixa de seleção, as setas e a cruz funcionam como em uma malha; os botões de tela e de câmera e Aplicar em um modificador não funcionam, porque uma pilha em um grupo é uma coisa só.

- {{ui:Editar origem}} abre o original no próprio lugar. As alterações aparecem em todas as cópias; ao fechar, você volta para onde estava.
- {{ui:Calcular modificadores}} torna o resultado arestas e faces simples e tira a pilha, em uma única etapa de desfazer. Cópias que se sobrepõem continuam como geometria separada: calcular não é uma união.
- Cópias do componente compartilham a receita; {{ui:Tornar único}} a separa (o original continua compartilhado).
- A pilha é salva no arquivo, levada por copiar e colar e pelo desfazer, e {{ui:Purgar não usados}} mantém o original. Um programa que não conhece modificadores ainda mostra as cópias.
- Até calcular, o resultado não pode ser editado, explodido, redimensionado nem esticado: ele seria refeito na próxima alteração. Cada uma dessas ações informa isso.
- Os limites são 32 modificadores e 1,000 cópias. Um componente feito para esticar (Esticar) e uma pilha não podem compartilhar uma definição ainda.

## Superfície de subdivisão

A subdivisão suaviza uma malha por Catmull-Clark: cada face vira faces de quatro lados, e cada nível cria quatro vezes mais faces. Uma caixa com dois ou três níveis já parece uma forma arredondada, e você continua editando a caixa.

- **Níveis na vista** define o quão suave ela é.
- **Níveis nas renderizações** define o quão suaves são as imagens e os vídeos renderizados; renderizações podem usar mais níveis que a vista.
- **Renderizações na superfície suave real** põe os pontos de uma malha renderizada sobre a superfície-limite para a qual os níveis tendem, então até dois níveis renderizam tão suaves quanto muitos.
- **Vincos** mantêm as arestas vivas: na área de trabalho Malha, selecione arestas e use {{ui:Vincar}} (1 permanece vivo, 0.5 arredonda um pouco, 0 é suave). Veja [Editar uma malha](topic:mesh-edit).
- **Reduzir o nível da vista em uma malha grande:** quando os níveis pedidos dariam mais faces do que a vista deste computador lida bem, a vista mostra um nível menor e informa qual. {{ui:Aplicar}} sempre usa todos os níveis. Quantas faces são permitidas depende da classe do seu computador em {{ui:Configurações}} › Renderização › {{ui:Seu computador}}.
- Bordas abertas mantêm os seus cantos e continuam sobre a linha das suas arestas.

## Dobrar com uma gaiola de treliça

1. Adicione um modificador {{ui:Treliça}} e pressione {{ui:Adicionar uma gaiola de treliça em volta da malha}}. Uma gaiola de 3 × 3 × 3 pontos aparece em volta da malha, desenhada como arames.
2. Abra a gaiola na área de trabalho Malha (dê um duplo clique nela) e mova os seus pontos. A malha segue de forma suave.

:::tip
Uma gaiola é uma malha como qualquer outra: oculte-a com a sua etiqueta quando terminar.
:::

## Malhas grandes

Pilhas pequenas são calculadas de uma vez. Uma grande é calculada em segundo plano, em todos os núcleos do seu computador: a vista continua mostrando o último resultado até que o novo esteja pronto. Booleanas carregam o modelador de sólidos na primeira vez; a vista avisa por um momento.

## O que os modificadores ainda não fazem

- Pesos por vértice (uma atenuação pintada na malha) para Deslocar, Suavizar e Envolver.
- Modificadores que não sejam Escala e a Matriz linear em geometria de empurrar/puxar (grupos e componentes): transforme-a em malha antes ({{ui:Converter em malha}}). Espelho, uma Matriz radial ou em curva, Dobrar e Afunilar em grupos ficam para depois.
