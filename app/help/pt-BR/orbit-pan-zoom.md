---
title: Órbita, pan e zoom
summary: Mova-se em volta do modelo com mouse, trackpad, tela sensível ao toque ou teclado, e vá para as vistas padrão.
keywords: órbita, pan, zoom, pressão longa, três dedos, dois dedos, toque, navegar, câmera, vista, girar a vista, trackpad, toque, pinça, botão do meio, zoom extensão, perspectiva, paralela, vista superior, iso
from: 076bb1ec
---

Você pode mover a câmera a qualquer momento, até no meio de desenhar uma linha ou empurrar uma face: a ferramenta espera onde estava.

## Com um mouse de três botões

| Para | Faça isto |
|---|---|
| Órbita | Arraste com o botão do meio (pressione a roda) |
| Pan | Arraste com o botão direito, ou segure {{key:Shift}} e arraste com o botão do meio. Pressionar ou soltar {{key:Shift}} durante um arraste alterna entre órbita e pan |
| Zoom | Gire a roda. Ele dá zoom em direção à face sob o ponteiro, ou em direção ao ponto sob ele na profundidade do centro da vista |
| Ver o modelo inteiro | {{key:Shift+Z}} ou {{ui:Extensão}} |

A órbita gira a vista em torno da parte do modelo que está sob o ponteiro, então esse ponto permanece onde está enquanto tudo gira em torno dele. Sobre um espaço vazio, gira em torno do centro da vista. O pan mantém o ponto que você agarrou sob o ponteiro.

Para sempre orbitar em torno do centro da vista, ou para tornar a órbita e o pan mais rápidos ou mais lentos, abra {{ui:Configurações}} ({{key:Mod+,}}), aba {{ui:ModelCraft}}, **Órbita e pan**. As velocidades valem para o mouse, o trackpad, o toque e as teclas de seta.

Um clique com o botão direito sem arrastar não faz nada; o ModelCraft não tem menu de clique direito.

## Sem botão do meio

Use as ferramentas de câmera na barra de ferramentas, ou o teclado:

1. Pressione {{key:O}} (ou clique em {{ui:Órbita}}) e arraste com o botão esquerdo para orbitar. Segure {{key:Shift}} durante o arraste para fazer pan.
2. Pressione {{key:H}} (ou clique em {{ui:Pan}}) e arraste para fazer pan.
3. Pressione {{key:Z}} (ou clique em {{ui:Zoom}}) e arraste para cima para aproximar, para baixo para afastar.
4. Pressione {{key:Space}} para voltar para {{ui:Selecionar}}, ou pressione a tecla da ferramenta que você quer em seguida.

As ferramentas de câmera substituem a ferramenta que você estava usando. Para olhar ao redor no meio de uma operação sem perdê-la, use o teclado:

- As teclas de seta orbitam.
- {{key:Shift}} com as teclas de seta faz pan.

Enquanto uma ferramenta de desenho está no meio de uma operação (depois do primeiro clique), as teclas de seta travam direções em vez de orbitar. Veja [Inferência e encaixe](topic:inference#lock-a-direction).

## No trackpad

O jeito mais fácil: abra {{ui:Configurações}} ({{key:Mod+,}}), aba {{ui:ModelCraft}}, e defina Rolagem como **Trackpad** (ou deixe em "Deduzir automaticamente"). Então deslize com dois dedos para orbitar, segure {{key:Shift}} e deslize para fazer pan, e faça pinça para dar zoom — sem botões de câmera. Veja [Configurações do ModelCraft](topic:settings#scrolling-mouse-wheel-or-trackpad).

Com Rolagem definida como **Roda do mouse**:

:::mac
- **Zoom:** role com dois dedos, ou faça pinça. Ambos dão zoom em direção ao ponteiro.
- **Pan:** pressione com dois dedos (um clique secundário) e mantenha os dedos baixos enquanto arrasta. Ative "Clique secundário" em **Ajustes do Sistema**, depois **Trackpad**, se o clique com dois dedos não fizer nada.
- **Órbita:** pressione {{key:O}} e arraste com um dedo, ou use as teclas de seta.
- Manter {{key:Ctrl}} pressionado enquanto clica pode não contar como clique direito no ModelCraft, dependendo do navegador: pode agir como um clique com {{key:Ctrl}} mantido. Use a pressão com dois dedos para fazer pan.
:::

:::windows linux
- **Zoom:** role com dois dedos. A pinça também dá zoom onde o driver do touchpad a envia como uma rolagem com {{key:Ctrl}}.
- **Pan:** arraste com o botão direito (em muitos touchpads, pressione o canto inferior direito e arraste), ou pressione {{key:H}} e arraste.
- **Órbita:** pressione {{key:O}} e arraste, ou use as teclas de seta.
:::

Com a Roda do mouse, a rolagem com dois dedos dá zoom; não faz pan. Isso é o oposto de muitas páginas da web, e é como a roda do mouse se comporta na maioria dos modeladores 3D.

:::tip
{{key:Space}} escolhe a ferramenta {{ui:Selecionar}} no ModelCraft. Segurar {{key:Space}} e arrastar não faz pan, como acontece em alguns outros aplicativos.
:::

## Em uma tela sensível ao toque

:::touch
- **Um dedo** usa a ferramenta atual: **toque** para clicar, **pressione e arraste** para desenhar ou arrastar.
- Enquanto o dedo de uma ferramenta de desenho está para baixo, uma **lupa** acima dele mostra o que está sob o dedo, para que você veja a extremidade, o ponto médio ou a aresta em que ele encaixa antes de soltar.
- **Mantenha parado** por meio segundo para terminar o que a ferramenta está fazendo, como {{key:Enter}} faz: uma curva, uma cadeia de linhas. Sem nada em andamento, manter parado e depois arrastar o mesmo dedo **orbita** até você soltar.
- **Dois dedos** arrastados juntos fazem **pan**; **pinça** para dar zoom. Ambos funcionam em um único gesto.
- **Três dedos** arrastados juntos **orbitam**.
- Para trocá-los (dois dedos orbitam, três fazem pan), abra {{ui:Configurações}}, aba {{ui:ModelCraft}}, Tela sensível ao toque.
- Colocar um segundo dedo **cancela** o que o primeiro dedo começou (um retângulo meio desenhado, um empurrar/puxar em andamento). Levante os dedos e comece de novo.
- Uma pequena barra embaixo da vista tem **Concluir** ({{key:Enter}}), **Cancelar** ({{key:Esc}}) e **Desfazer**, para quando não há teclado.
- Encaixe e seleção alcançam um pouco mais longe do que com um mouse, e os botões são maiores, para que um dedo consiga acertá-los.
:::

:::mouse
Em uma tela sensível ao toque, um dedo usa a ferramenta atual (toque para clicar, mantenha parado para terminar, ou mantenha parado e arraste para orbitar), dois dedos fazem pan e pinça para dar zoom, três dedos orbitam, e uma pequena barra oferece Concluir, Cancelar e Desfazer.
:::

## Vistas padrão

1. Clique em {{ui:Vistas}} na barra de ferramentas, no grupo {{ui:Câmera}}.
2. Escolha {{ui:Iso}}, {{ui:Superior}}, {{ui:Frontal}}, {{ui:Direita}}, {{ui:Posterior}}, {{ui:Esquerda}} ou {{ui:Inferior}}.

A vista gira para essa direção e enquadra o modelo inteiro. {{ui:Frontal}} olha para o norte, ao longo do eixo verde; {{ui:Superior}} olha direto para baixo com o norte para cima.

O cubo de vista no canto superior direito da vista faz o mesmo com um clique, além de arestas e cantos, um anel de bússola para girar o modelo e um botão de início. Veja [O cubo de vista](topic:view-cube).

## Perspectiva e projeção paralela

Escolha {{ui:Vistas}}, depois {{ui:Perspectiva}}. Uma marca de verificação significa que a perspectiva está ligada. Com ela desligada, a vista é uma projeção paralela (ortográfica): linhas paralelas no modelo continuam paralelas na tela, o que você quer para elevações a partir de {{ui:Frontal}} ou {{ui:Direita}}. A barra de status diz "Perspectiva." ou "Projeção paralela."

Cada cena lembra se estava em perspectiva. Veja [Salvar vistas como cenas](topic:scenes).

## Grade do piso, eixos e mesa giratória

Três outras opções ficam no menu {{ui:Vistas}}. Elas mudam como você vê o modelo; nenhuma é salva no arquivo.

- {{ui:Grade do piso}} desenha uma grade de linhas no piso dos eixos de desenho (o plano vermelho-verde), com as duas linhas que passam pela origem mais fortes. As linhas ficam 1, 2 ou 5 vezes uma potência de dez umas das outras, escolhidas para que caibam cerca de dez ao longo do modelo, e a grade se estende além do modelo em todos os lados. Se você moveu os eixos ([Mover e girar os eixos de desenho](topic:axes)), a grade se move com eles.
- {{ui:Eixos}} mostra ou oculta as linhas dos eixos vermelho, verde e azul. Elas estão ligadas no início, e uma vista de apresentação as oculta de qualquer forma.
- {{ui:Mesa giratória}} gira a vista lentamente (15 graus por segundo) em torno do meio da vista, como uma peça em uma mesa giratória, e mantém a distância e a altura. Toque na vista ou pressione qualquer tecla e ela para onde estiver.
