---
title: Órbita, pan e zoom
summary: Mova-se ao redor do modelo com um mouse, um trackpad, uma tela de toque ou o teclado, e vá para vistas padrão.
keywords: órbita, pan, zoom, pressão longa, três dedos, dois dedos, toque, navegar, câmera, vista, girar vista, trackpad, toque, pinça, botão do meio, zoom extensão, perspectiva, paralela, vista superior, iso
from: a565934f
---

Você pode mover a câmera a qualquer momento, até no meio do desenho de uma linha ou do empurrar de uma face: a ferramenta espera onde estava.

## Com um mouse de três botões

| Para | Faça isto |
|---|---|
| Órbita | Arraste com o botão do meio (pressione a roda) |
| Pan | Arraste com o botão direito, ou segure {{key:Shift}} e arraste com o botão do meio. Pressionar ou soltar {{key:Shift}} durante um arraste alterna entre órbita e pan |
| Zoom | Gire a roda. Ela faz zoom em direção à face sob o ponteiro, ou em direção ao ponto sob ele na profundidade do centro da vista |
| Ver o modelo inteiro | {{key:Shift+Z}} ou {{ui:Extensão}} |

A órbita gira a vista em torno da parte do modelo sob o ponteiro, de modo que esse ponto permanece onde está enquanto tudo gira em volta dele. Sobre um espaço vazio, ela gira em torno do centro da vista. O pan mantém sob o ponteiro o ponto que você pegou.

Para sempre orbitar em torno do centro da vista, ou para tornar a órbita e o pan mais rápidos ou mais lentos, abra {{ui:Configurações}} ({{key:Mod+,}}), aba {{ui:ModelCraft}}, **Órbita e pan**. As velocidades valem para o mouse, o trackpad, o toque e as teclas de seta.

Um clique com o botão direito sem arrastar não faz nada; o ModelCraft não tem menu de clique com o botão direito.

## Sem botão do meio

Use as ferramentas de câmera na barra de ferramentas, ou o teclado:

1. Pressione {{key:O}} (ou clique em {{ui:Órbita}}) e arraste com o botão esquerdo para orbitar. Segure {{key:Shift}} durante o arraste para fazer pan.
2. Pressione {{key:H}} (ou clique em {{ui:Pan}}) e arraste para fazer pan.
3. Pressione {{key:Z}} (ou clique em {{ui:Zoom}}) e arraste para cima para aproximar, para baixo para afastar.
4. Pressione {{key:Space}} para voltar a {{ui:Selecionar}}, ou a tecla da ferramenta que você quer em seguida.

As ferramentas de câmera substituem a ferramenta que você estava usando. Para olhar ao redor no meio de uma operação sem perdê-la, use o teclado:

- As teclas de seta fazem órbita.
- {{key:Shift}} com as teclas de seta faz pan.

Enquanto uma ferramenta de desenho está no meio de uma operação (depois do primeiro clique), as teclas de seta travam direções em vez de fazer órbita. Veja [Inferência e snap](topic:inference#lock-a-direction).

## Em um trackpad

O jeito mais fácil: abra {{ui:Configurações}} ({{key:Mod+,}}), aba {{ui:ModelCraft}}, e defina a {{ui:Rolagem}} como **Trackpad** (ou deixe em "Detectar automaticamente"). Depois deslize com dois dedos para orbitar, segure {{key:Shift}} e deslize para fazer pan, e faça pinça para aproximar — sem botões de câmera. Veja [Configurações do ModelCraft](topic:settings#scrolling-mouse-wheel-or-trackpad).

Com a {{ui:Rolagem}} definida como **Roda do mouse**:

:::mac
- **Zoom:** role com dois dedos, ou faça pinça. Ambos fazem zoom em direção ao ponteiro.
- **Pan:** pressione com dois dedos (um clique secundário) e mantenha os dedos pressionados enquanto arrasta. Ative "Clique secundário" em **Ajustes do Sistema**, depois **Trackpad**, se o clique com dois dedos não fizer nada.
- **Órbita:** pressione {{key:O}} e arraste com um dedo, ou use as teclas de seta.
- Segurar {{key:Ctrl}} enquanto clica pode não contar como clique com o botão direito no ModelCraft, dependendo do navegador: ele pode funcionar como um clique com {{key:Ctrl}} pressionado. Use a pressão com dois dedos para fazer pan.
:::

:::windows linux
- **Zoom:** role com dois dedos. A pinça também faz zoom onde o driver do touchpad a envia como rolagem com {{key:Ctrl}}.
- **Pan:** arraste com o botão direito (em muitos touchpads, pressione o canto inferior direito e arraste), ou pressione {{key:H}} e arraste.
- **Órbita:** pressione {{key:O}} e arraste, ou use as teclas de seta.
:::

Com a Roda do mouse, a rolagem com dois dedos faz zoom; não faz pan. Isso é o oposto de muitas páginas da web, e é como a roda do mouse se comporta na maioria dos modeladores 3D.

:::tip
{{key:Space}} escolhe a ferramenta {{ui:Selecionar}} no ModelCraft. Segurar {{key:Space}} e arrastar não faz pan, como acontece em alguns outros aplicativos.
:::

## Em uma tela de toque

:::touch
- **Um dedo** usa a ferramenta atual: **toque** para clicar, **pressione e arraste** para desenhar ou arrastar.
- Enquanto o dedo de uma ferramenta de desenho está pressionado, uma **lupa** acima dele mostra o que está sob o dedo, para você ver a extremidade, o ponto médio ou a aresta em que faz snap antes de levantar.
- **Mantenha parado** por meio segundo para concluir o que a ferramenta está fazendo, como faz Enter: uma curva, uma sequência de linhas. Sem nada em andamento, manter parado e depois arrastar o mesmo dedo **orbita** até você levantá-lo.
- **Dois dedos** arrastados juntos fazem **pan**; **pinça** faz zoom. As duas funcionam em um único gesto.
- **Três dedos** arrastados juntos fazem **órbita**.
- Para trocá-los (dois dedos orbitam, três fazem pan), abra {{ui:Configurações}}, aba {{ui:ModelCraft}}, Tela de toque.
- Colocar um segundo dedo **cancela** o que o primeiro dedo começou (um retângulo meio desenhado, um empurrar/puxar em andamento). Levante os dedos e comece de novo.
- Uma pequena barra embaixo da vista tem **Concluir** (Enter), **Cancelar** (Esc) e **Desfazer**, para quando não há teclado.
- O snap e a seleção alcançam um pouco mais longe do que com o mouse, e os botões são maiores, para que um dedo possa acertá-los.
:::

:::mouse
Em uma tela de toque, um dedo usa a ferramenta atual (toque para clicar, mantenha parado para concluir, ou mantenha parado e arraste para orbitar), dois dedos fazem pan e pinça para zoom, três dedos orbitam, e uma pequena barra oferece Concluir, Cancelar e Desfazer.
:::

## Vistas padrão

1. Clique em {{ui:Vistas}} no grupo {{ui:Câmera}} da barra de ferramentas.
2. Escolha {{ui:Iso}}, {{ui:Superior}}, {{ui:Frontal}}, {{ui:Direita}}, {{ui:Posterior}}, {{ui:Esquerda}} ou {{ui:Inferior}}.

A vista gira para essa direção e ajusta o modelo inteiro. {{ui:Frontal}} olha para o norte, ao longo do eixo verde; {{ui:Superior}} olha direto para baixo, com o norte para cima.

O cubo de vista no canto superior direito da vista faz o mesmo com um clique, além de arestas e cantos, um anel de bússola para girar o modelo e um botão de início. Veja [O cubo de vista](topic:view-cube).

## Projeção em perspectiva e paralela

Escolha {{ui:Vistas}}, depois {{ui:Perspectiva}}. Uma marca de seleção indica que a perspectiva está ativa. Com ela desligada, a vista é uma projeção paralela (ortográfica): linhas paralelas no modelo continuam paralelas na tela, o que é o que você quer para elevações de {{ui:Frontal}} ou {{ui:Direita}}. A barra de status diz "Perspectiva." ou "Projeção paralela."

Cada cena lembra se estava em perspectiva. Veja [Salvar vistas como cenas](topic:scenes).
