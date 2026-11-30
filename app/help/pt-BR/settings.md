---
title: Configurações do ModelCraft
summary: Escolha o estilo de teclas que você conhece, faça um trackpad orbitar e fazer pan sem os botões de câmera, e ligue ou desligue o snap e as colisões de sólidos.
keywords: configurações, preferências, controles, estilo de teclas, mapa de teclas, atalhos, blender, trackpad, touchpad, rolagem, órbita, pinça, snap, encaixe, colisão, sobreposição, interseção, atravessar
from: 1aebb47d
---

Abra {{ui:Configurações}} com a engrenagem na barra do aplicativo ou com {{key:Mod+,}}. A primeira aba, {{ui:ModelCraft}}, reúne as configurações deste aplicativo; {{ui:Geral}} reúne as que todos os aplicativos CadCraft compartilham (tema, barra de ferramentas, painéis). As configurações do ModelCraft existem apenas no aplicativo: você as altera aqui, e este navegador as lembra.

## Controles: quais teclas e botões do mouse

Dois estilos de teclas. Alterne aqui, com {{ui:Teclas: empurrar/puxar}} / {{ui:Teclas: modelagem}} no canto inferior direito da vista, ou no fim do menu {{ui:Mais}} da barra de ferramentas:

- **Estilo empurrar/puxar** (o inicial; as letras de modeladores de empurrar/puxar, como o SketchUp): uma letra escolhe uma ferramenta — {{key:L}} linha, {{key:R}} retângulo, {{key:P}} empurrar/puxar, {{key:M}} mover, {{key:Q}} girar, {{key:S}} escala, {{key:G}} criar componente. Veja [Teclas e ações do mouse](topic:keyboard).
- **Estilo modelagem** (as teclas de modeladores de malha, como o Blender): selecione primeiro, depois aja sobre a seleção imediatamente. {{key:G}} move a seleção, {{key:R}} a gira e {{key:S}} a escala a partir de onde está o ponteiro — sem primeiro clique. Enquanto ela se move, {{key:X}}, {{key:Y}} ou {{key:Z}} travam o eixo vermelho, verde ou azul, um número digitado define a distância (ou os graus, ou o fator), e um clique ou {{key:Enter}} a solta; {{key:Esc}} ou um clique com o botão direito a devolve. Depois você volta para {{ui:Selecionar}}.

O estilo de teclas é a mesma escolha que o estilo de menu: o estilo de teclas de modelagem é o estilo de menu {{ui:Modelagem}}, e escolher um escolhe o outro. Veja [Menus, teclas e mouse](topic:menus-keys-and-mouse). A lista completa de modelagem está em [Teclas e ações do mouse](topic:keyboard#modeler-keys). As dicas da barra de ferramentas e do cartão inicial seguem o estilo que você escolher.

## Rolagem: roda do mouse ou trackpad

- **Detectar automaticamente** (o inicial): o ModelCraft observa a rolagem. Rolagem lateral ou de precisão, como a de um trackpad, faz órbita; os cliques inteiros da roda fazem zoom.
- **Roda do mouse**: a rolagem sempre faz zoom em direção ao ponteiro.
- **Trackpad**: deslize com dois dedos para orbitar, segure {{key:Shift}} e deslize para fazer pan, faça pinça para zoom. Você nunca precisa dos botões {{ui:Órbita}}, {{ui:Pan}} ou {{ui:Zoom}}.

A pinça faz zoom em todas as opções. Se "Detectar automaticamente" errar com o seu mouse ou trackpad, escolha o que você tem.

:::tip
No estilo modelagem você também pode orbitar segurando {{key:Alt}} e arrastando, e fazer pan com {{key:Alt+Shift}} e um arraste — útil em um notebook sem botão do meio.
:::

## Snap

**Snap em pontos, arestas e eixos** (ligado no início) puxa o ponteiro para extremidades, pontos médios, arestas, linhas-guia e os eixos vermelho, verde e azul — veja [Inferência](topic:inference). Desligue quando quiser posicionar algo livremente perto de outra geometria, sem que ele salte. Faces, o chão e os travamentos de eixo continuam funcionando com o snap desligado.

O botão {{ui:Snap}} no canto inferior direito da vista faz o mesmo para o trabalho desta sessão (ele também é salvo). No estilo modelagem, {{key:Shift+Tab}} o alterna.

## Sólidos param onde se tocam

**Parar sólidos onde se tocam** (ligado no início) impede que uma parede seja arrastada através de outra. Com {{ui:Mover}} (e {{key:G}}, e colar-e-mover com {{key:Mod+D}}) a seleção desliza até o outro sólido e para de tocá-lo; com {{ui:Empurrar/puxar}}, uma face para onde encontra outro sólido. Apoiar-se em algo e deslizar sobre ele é permitido — só é impedido passar para o interior. Coisas que já se sobrepõem ao começar ainda podem ser separadas.

Para empurrar algo através de outro de propósito, clique em {{ui:Colisão}} no canto inferior direito (ou desmarque a configuração), faça o movimento e clique de novo.

:::note
As colisões são verificadas em movimentos e em empurrar/puxar. {{ui:Girar}} e {{ui:Escala}} ainda não as verificam, e a geometria solta que se toca ainda se une, como sempre aconteceu: mantenha coisas separadas em [grupos](topic:groups-components) para que continuem separadas.
:::

## Mesa da impressora 3D

O tamanho da mesa da sua impressora: {{ui:Não definida}} (o inicial), 180 × 180 × 180, 220 × 220 × 250, 256 × 256 × 256 ou 300 × 300 × 400 mm, ou {{ui:Enter your own}}. Com {{ui:Enter your own}}, informe a largura, a profundidade e a altura do volume de impressão da sua impressora em milímetros, cada um de 10 a 5000. [Verificar para impressão 3D](topic:print-3d) então diz quando um modelo é maior que a mesa; com {{ui:Não definida}}, o tamanho não é verificado.

## Órbita e pan

**Orbitar em torno do que está sob o cursor** (ligado no início): a órbita gira em torno da parte do modelo sob o ponteiro, e o pan mantém esse ponto sob o ponteiro; sobre um espaço vazio, ambos usam o centro da vista. Desligue para sempre orbitar em torno do centro da vista. **Velocidade de órbita** e **Velocidade de pan** vão de 0.25× a 3× (1× é o inicial) e valem para o mouse, o trackpad, o toque e as teclas de seta. Veja [Órbita, pan e zoom](topic:orbit-pan-zoom).

## Cursor

A mira e a caixa de seleção na vista 3D: **Pequeno**, **Médio** (o inicial), **Grande** ou **Tela cheia** (as linhas vão de uma borda a outra, para conferir o que está alinhado). Uma caixa de seleção maior também seleciona de um pouco mais longe. Com a ferramenta {{ui:Selecionar}}, você vê as linhas e a caixa; enquanto uma ferramenta seleciona um objeto, só a caixa; enquanto ela pega pontos, só as linhas. As ferramentas de órbita, pan e zoom, um arraste de câmera e o pincel de escultura mostram o ponteiro comum.

**Mira deslocada para os dedos** (desligada no início): em uma tela de toque, um dedo move uma mira deslocada dele, para que o dedo não cubra o ponto. Pressione **Clique** (segure para arrastar) ou toque com um segundo dedo para selecionar. Uma pressão longa ou **Enter** conclui o que a ferramenta está fazendo. Você pode escolher o lado e a distância.

## Indicador de canto

O que aparece no canto da vista 3D: **Cubo de vista** (o inicial; no canto superior direito — clique em uma face, aresta ou canto para olhar a partir dali, arraste para orbitar, arraste o anel de bússola para girar o modelo), **Ícone dos eixos** (um pequeno marcador X, Y, Z no canto inferior esquerdo que gira com a vista: X vermelho, Y verde, Z azul) ou **Nenhum**. Veja [O cubo de vista](topic:view-cube).
