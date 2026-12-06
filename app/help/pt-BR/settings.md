---
title: Configurações do ModelCraft
summary: Escolha o estilo de teclas que você conhece, faça um trackpad orbitar e fazer pan sem os botões de câmera, e ligue ou desligue o encaixe e as colisões entre sólidos.
keywords: configurações, preferências, controles, estilo de teclas, mapeamento de teclas, atalhos, blender, trackpad, touchpad, rolagem, órbita, pinça, encaixe, snap, colisão, sobreposição, atravessar, pesquisar configurações, encontrar uma configuração
from: 5e7b5211
---

Abra {{ui:Configurações}} com a engrenagem na barra de aplicativo, ou com {{key:Mod+,}}. A primeira aba, {{ui:ModelCraft}}, guarda as configurações que pertencem a este aplicativo; {{ui:Geral}} guarda as que todos os aplicativos do CadCraft compartilham (tema, barra de ferramentas, painéis). As configurações do ModelCraft existem só no aplicativo: você as altera aqui, e este navegador as lembra.

## Controles: quais teclas e botões do mouse

Dois estilos de teclas. Troque entre eles aqui, com {{ui:Teclas: empurrar/puxar}} / {{ui:Teclas: modelagem}} no canto inferior direito da vista, ou no fim do menu {{ui:Mais}} da barra de ferramentas:

- **Estilo empurrar/puxar** (o início; as letras de modeladores de empurrar/puxar, como o SketchUp): uma letra escolhe uma ferramenta — {{key:L}} linha, {{key:R}} retângulo, {{key:P}} empurrar/puxar, {{key:M}} mover, {{key:Q}} girar, {{key:S}} escala, {{key:G}} criar componente. Veja [Teclas e ações do mouse](topic:keyboard).
- **Estilo modelador** (as teclas de modeladores de malhas, como o Blender): selecione primeiro e aja sobre a seleção imediatamente. {{key:G}} a move, {{key:R}} a gira e {{key:S}} a escala a partir de onde o ponteiro está — sem primeiro clique. Enquanto ela se move, {{key:X}}, {{key:Y}} ou {{key:Z}} trava o eixo vermelho, verde ou azul, um número digitado define a distância (ou os graus, ou o fator), e um clique ou {{key:Enter}} a coloca no lugar; {{key:Esc}} ou um clique com o botão direito a devolve. Depois você volta para {{ui:Selecionar}}.

O estilo de teclas é a mesma escolha que o estilo de menu: o estilo de teclas Modelador é o estilo de menu {{ui:Modelagem}}, e escolher um escolhe o outro. Veja [Menus, teclas e mouse](topic:menus-keys-and-mouse). A lista completa do Modelador está em [Teclas e ações do mouse](topic:keyboard#modeler-keys). As dicas da barra de ferramentas e do cartão inicial seguem o estilo que você escolher.

## Rolagem: roda do mouse ou trackpad

- **Deduzir automaticamente** (o início): o ModelCraft observa a rolagem. Rolagem lateral ou de precisão, como um trackpad envia, faz órbita; os cliques inteiros da roda dão zoom.
- **Roda do mouse**: a rolagem sempre dá zoom em direção ao ponteiro.
- **Trackpad**: deslize com dois dedos para orbitar, segure {{key:Shift}} e deslize para fazer pan, faça pinça para dar zoom. Você nunca precisa dos botões {{ui:Órbita}}, {{ui:Pan}} ou {{ui:Zoom}}.

A pinça dá zoom em todas as opções. Se "Deduzir automaticamente" errar para o seu mouse ou trackpad, escolha o que você tem.

:::tip
No estilo Modelador você também pode orbitar segurando {{key:Alt}} e arrastando, e fazer pan com {{key:Alt+Shift}} e um arraste — útil em um notebook sem botão do meio.
:::

## Encaixe

**Encaixar em pontos, arestas e eixos** (ligado no início) puxa o ponteiro para extremidades, pontos médios, arestas, linhas-guia e os eixos vermelho, verde e azul — veja [Inferência](topic:inference). Desligue quando quiser posicionar algo livremente perto de outra geometria sem que ele salte. Faces, o chão e as travas de eixo continuam funcionando com o encaixe desligado.

O botão {{ui:Snap}} no canto inferior direito da vista faz o mesmo para o trabalho desta sessão (ele também é salvo). No estilo Modelador, {{key:Shift+Tab}} o alterna.

## Sólidos param onde se tocam

**Parar sólidos onde se tocam** (ligado no início) impede que uma parede seja arrastada através de outra. Com {{ui:Mover}} (e {{key:G}}, e colar-e-mover com {{key:Mod+D}}), a seleção desliza até o outro sólido e para de tocá-lo; com {{ui:Empurrar/puxar}}, uma face para onde encontra outro sólido. Apoiar-se em algo e deslizar ao longo dele são permitidos — só passar para dentro do interior é impedido. Coisas que já se sobrepõem quando você começa ainda podem ser separadas.

Para empurrar algo através de outra coisa de propósito, clique em {{ui:Colisão}} no canto inferior direito (ou desmarque a configuração), faça o movimento e clique de novo.

:::note
As colisões são verificadas em movimentos e em empurrar/puxar. {{ui:Girar}} e {{ui:Escala}} ainda não as verificam, e geometria solta que se toca continua se unindo, como sempre: mantenha coisas separadas em [grupos](topic:groups-components) para que fiquem separadas.
:::

## Mesa da impressora 3D

O tamanho da mesa da sua impressora: {{ui:Não definida}} (o início), 180 × 180 × 180, 220 × 220 × 250, 256 × 256 × 256 ou 300 × 300 × 400 mm, ou {{ui:Enter your own}}. Com {{ui:Enter your own}}, informe a largura, a profundidade e a altura do volume de construção da sua impressora em milímetros, cada um de 10 a 5000. [Verificar para impressão 3D](topic:print-3d) então avisa quando um modelo é maior que a mesa; com {{ui:Não definida}}, o tamanho não é verificado.

## Órbita e pan

**Orbitar em torno do que está sob o cursor** (ligado no início): a órbita gira em torno da parte do modelo que está sob o ponteiro, e o pan mantém esse ponto sob o ponteiro; sobre espaço vazio, ambos usam o centro da vista. Desligue para sempre orbitar em torno do centro da vista. **Velocidade de órbita** e **Velocidade de pan** vão de 0.25× a 3× (1× é o início) e valem para o mouse, o trackpad, o toque e as teclas de seta. Veja [Órbita, pan e zoom](topic:orbit-pan-zoom).

## Cursor

A mira e a caixa de escolha na vista 3D: **Pequeno**, **Médio** (o início), **Grande** ou **Tela cheia** (as linhas vão de borda a borda, para conferir o que se alinha). Uma caixa de escolha maior também escolhe a partir de um pouco mais longe. Com a ferramenta {{ui:Selecionar}} você vê as linhas e a caixa; enquanto uma ferramenta escolhe um objeto, só a caixa; enquanto ela recebe pontos, só as linhas. As ferramentas de órbita, pan e zoom, um arraste de câmera e o pincel de escultura mostram o ponteiro comum.

**Deslocar a mira para os dedos** (desligado no início): em uma tela sensível ao toque, um dedo move uma mira deslocada dele, para que o dedo não cubra o ponto. Pressione **Clique** (segure para arrastar) ou toque com um segundo dedo para escolher. Um toque longo ou **Enter** termina o que a ferramenta está fazendo. Você pode escolher o lado e a distância.

## Indicador de canto

O que aparece no canto da vista 3D: **Cubo de vista** (o início; canto superior direito — clique em uma face, aresta ou canto para olhar dali, arraste-o para orbitar, arraste o seu anel de bússola para girar o modelo), **Ícone dos eixos** (um pequeno marcador X, Y, Z no canto inferior esquerdo que gira com a vista: X vermelho, Y verde, Z azul) ou **Nenhum**. Veja [O cubo de vista](topic:view-cube).

## Pesquisar nas configurações

Digite na caixa **Pesquisar configurações** no topo de {{ui:Configurações}} (ou pressione {{key:Ctrl+F}} com Configurações aberta) para encontrar uma configuração sem saber em que aba ou seção ela está. A pesquisa olha o nome da configuração, o seu texto de ajuda e o nome da seção em que ela fica, nas duas abas. Cada palavra que você digitar reduz a lista; uma seção cujo próprio nome combina mostra tudo o que há nela. Enquanto você pesquisa, a lista de seções sai do caminho e cada resultado é mostrado um após o outro, com as partes dobradas que contêm um resultado abertas. Se nada combinar, Configurações diz "Nenhuma configuração corresponde". Pressione {{key:Esc}} para limpar a caixa (pressione de novo para fechar Configurações), ou escolha uma aba para voltar à vista normal.
