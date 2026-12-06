---
title: Teclas e ações do mouse
summary: Cada atalho de teclado, ação do mouse, gesto de trackpad e gesto de toque no ModelCraft, agrupados pelo que fazem.
keywords: teclado, atalhos, teclas, teclas de atalho, mouse, trackpad, toque, gestos, folha de consulta, ctrl, comando, teclas de seta
from: bfb46e42
---

Estas são as teclas de empurrar/puxar, as que o ModelCraft usa no início. Para o outro estilo, veja [Teclas do modelador](topic:keyboard#modeler-keys) abaixo e [Configurações do ModelCraft](topic:settings).

Os atalhos funcionam quando a vista 3D ou um botão da barra de ferramentas está com o foco. Se você acabou de digitar em um campo de painel ou mudou uma lista em {{ui:Estilo}}, clique na vista 3D primeiro, ou as suas teclas vão para esse campo. Veja [Teclas, mouses e trackpads](common:keys) para saber como as teclas são escritas em cada computador.

## Ferramentas

| Tecla | Ferramenta |
|---|---|
| {{key:Space}} | {{ui:Selecionar}} |
| {{key:L}} | {{ui:Linha}} |
| {{key:R}} | {{ui:Retângulo}} |
| {{key:C}} | {{ui:Círculo}} |
| {{key:N}} | {{ui:Polígono}} |
| {{key:A}} | {{ui:Arco}} |
| {{key:F}} | {{ui:Deslocar}} |
| {{key:B}} | {{ui:Pintar}} |
| {{key:P}} | {{ui:Empurrar/puxar}} |
| {{key:M}} | {{ui:Mover}} |
| {{key:Q}} | {{ui:Girar}} |
| {{key:S}} | {{ui:Escala}} |
| {{key:E}} | {{ui:Borracha}} |
| {{key:T}} | {{ui:Fita métrica}} de medição |
| {{key:D}} | {{ui:Cota}} |
| {{key:O}} | {{ui:Órbita}} |
| {{key:H}} | {{ui:Pan}} |
| {{key:Z}} | {{ui:Zoom}} |

As letras das ferramentas funcionam só sem teclas modificadoras: {{key:Shift}} com uma letra não faz nada, exceto as abaixo.

## Modelo e arquivo

| Tecla | Faz |
|---|---|
| {{key:G}} | Cria um componente a partir da seleção |
| {{key:Shift+G}} | Cria um grupo a partir da seleção |
| {{key:Shift+Z}} | Zoom extensão (o modelo inteiro) |
| {{key:Shift+F}} | Filtro de seleção: percorre faces, arestas, vértices, objetos e volta para tudo. {{key:Shift+Alt+F}} o desliga. Veja [Selecionar coisas](topic:select) |
| {{key:Shift+L}} | Lista tudo sob o ponteiro, enxerga através do que está atrás e escolhe (ou mantenha o botão esquerdo parado por meio segundo). Veja [Selecionar coisas](topic:select) |
| {{key:Mod+Z}} | Desfazer |
| {{key:Mod+Y}} ou {{key:Mod+Shift+Z}} | Refazer |
| {{key:Mod+S}} | Salvar (baixa o arquivo `.modelcraft`) |
| {{key:Mod+O}} | Abrir um modelo |
| {{key:Mod+A}} | Selecionar tudo (no grupo aberto, se houver um aberto) |
| {{key:Mod+C}} | Copiar a seleção |
| {{key:Mod+X}} | Recortar a seleção |
| {{key:Mod+V}} | Colar: a cópia segue o ponteiro; clique onde ela deve ir |
| {{key:Mod+Shift+V}} | Colar no mesmo lugar (de onde foi copiada) |
| {{key:Mod+D}} | Duplicar: uma cópia se move com o ponteiro; clique para colocá-la |
| {{key:Delete}} ou {{key:Backspace}} | Apaga a seleção |
| {{key:PageDown}} / {{key:PageUp}} | Cena seguinte / anterior |
| {{key:F1}} | Abre ou fecha esta ajuda (também {{ui:Ajuda}} na barra de aplicativo; {{key:Esc}} dentro da ajuda a fecha) |
| {{key:Ctrl+Shift+F}} | Modo de tela: tela cheia, depois barras ocultas, depois normal (Control também no Mac) |

O menu {{ui:Arquivo}} (e o menu Ajuda dos estilos de menu) também traz {{ui:Sobre o ModelCraft}}, que mostra a versão e a edição que você está usando, um link para a página do aplicativo e um botão {{ui:Relatar um problema}}; a paleta de comandos também o encontra.

## Esc

{{key:Esc}} volta um nível a cada vez que você o pressiona:

1. Cancela o que a ferramenta está fazendo no momento (uma linha sendo desenhada, um empurrar/puxar, um mover). Tudo volta ao lugar.
2. Muda para {{ui:Selecionar}}.
3. Limpa a seleção.
4. Fecha o grupo que você está editando.

Também impede que as cenas sejam reproduzidas. Na caixa de valor, {{key:Esc}} apaga o que você digitou e volta para a vista.

## Enquanto uma ferramenta trabalha

| Tecla | Faz |
|---|---|
| Um dígito, ou um de `. , - ' " [ < * /` | Começa a digitar na caixa de valor |
| {{key:Enter}} | Aplica o que você digitou na caixa de valor |
| {{key:Right}} | Trava no eixo vermelho (pressione de novo para destravar) |
| {{key:Left}} | Trava no eixo verde |
| {{key:Up}} | Trava no eixo azul |
| {{key:Down}} | Trava paralelo à última aresta sobre a qual você passou antes do primeiro clique |
| Segurar {{key:Shift}} | Mantém a direção em que você está encaixado, enquanto estiver pressionado |
| {{key:Ctrl}}, {{key:Mod}} ou {{key:Alt}} (Mover) | Alterna entre mover e copiar |

As travas com as setas funcionam em {{ui:Linha}}, {{ui:Retângulo}}, {{ui:Círculo}}, {{ui:Polígono}}, {{ui:Mover}}, {{ui:Escala}} e {{ui:Fita métrica}} (ao medir a partir de um ponto), depois do primeiro clique. {{ui:Empurrar/puxar}} sempre se move na direção da face e não tem travas. Em {{ui:Girar}}, as setas mostram uma mensagem "Travado" depois do primeiro clique, mas não mudam o giro.

## Setas em outros momentos

Quando nenhuma ferramenta está no meio de uma ação, as teclas de seta movem a câmera:

| Tecla | Faz |
|---|---|
| {{key:Left}} {{key:Right}} {{key:Up}} {{key:Down}} | Órbita |
| {{key:Shift}} com uma seta | Pan |

## Mouse

| Ação | Faz |
|---|---|
| Clique | Usa a ferramenta atual |
| Pressionar, arrastar, soltar | Igual a dois cliques (para ferramentas de desenho); uma seleção por caixa (para {{ui:Selecionar}}); apaga pelo caminho (para {{ui:Borracha}}) |
| Duplo clique | {{ui:Selecionar}}: face com as suas arestas, aresta com as suas faces, abre um grupo; espaço vazio fecha o grupo. {{ui:Empurrar/puxar}}: repete a última distância |
| Triplo clique | {{ui:Selecionar}}: tudo o que está conectado |
| {{key:Shift}} + clique | {{ui:Selecionar}}: alterna entrar e sair da seleção |
| {{key:Mod}} + clique | {{ui:Selecionar}}: adiciona à seleção |
| {{key:Shift}} + {{key:Mod}} + clique | {{ui:Selecionar}}: remove da seleção |
| Arrastar com o botão do meio | Órbita, com qualquer ferramenta |
| {{key:Shift}} + arrastar com o botão do meio | Pan, com qualquer ferramenta |
| Arrastar com o botão direito | Pan, com qualquer ferramenta |
| Roda | Zoom em direção ao ponteiro |

Não há menu de clique direito.

## Trackpad

O que um deslize com dois dedos faz depende de {{ui:Configurações}} › {{ui:ModelCraft}} › Rolagem:

| Gesto | Trackpad (ou deduzido) | Roda do mouse |
|---|---|---|
| Deslize com dois dedos | Órbita | Zoom em direção ao ponteiro |
| {{key:Shift}} + deslize com dois dedos | Pan | Zoom |
| Pinça | Zoom em direção ao ponteiro | Zoom em direção ao ponteiro |
| Pressionar e arrastar com dois dedos (clique secundário mantido) | Pan | Pan |

Veja [Órbita, pan e zoom](topic:orbit-pan-zoom#on-a-trackpad) e [Configurações do ModelCraft](topic:settings#scrolling-mouse-wheel-or-trackpad).

## Teclas do modelador

Com {{ui:Configurações}} › {{ui:ModelCraft}} › Controles definido como estilo Modelador:

| Tecla | Faz |
|---|---|
| {{key:W}} ou {{key:Space}} | {{ui:Selecionar}} |
| {{key:L}} / {{key:B}} / {{key:C}} / {{key:N}} | {{ui:Linha}} / {{ui:Retângulo}} / {{ui:Círculo}} / {{ui:Polígono}} |
| {{key:E}} | {{ui:Empurrar/puxar}} (extrudar) |
| {{key:T}} | {{ui:Fita métrica}} de medição |
| {{key:D}} | {{ui:Cota}} |
| {{key:G}} | Move a seleção de uma vez, a partir do ponteiro |
| {{key:R}} | Gira a seleção em torno do seu meio (eixo azul) |
| {{key:S}} | Escala a seleção em torno do seu meio |
| {{key:X}} / {{key:Y}} / {{key:Z}} enquanto move ou gira | Trava o eixo vermelho / verde / azul (de novo para destravar) |
| Clique ou {{key:Enter}} | Coloca no lugar |
| {{key:Esc}} ou clique com o botão direito | Devolve ao lugar de origem |
| {{key:Shift+D}} | Duplica e move a cópia |
| {{key:X}} ou {{key:Delete}} | Apaga a seleção |
| {{key:A}} / {{key:Alt+A}} | Seleciona tudo / não seleciona nada |
| {{key:Tab}} | Abre o grupo ou componente selecionado; de novo para fechar |
| {{key:Mod+G}} / {{key:Mod+Shift+G}} | Criar grupo / criar componente |
| Teclado numérico {{key:1}} / {{key:3}} / {{key:7}} | Vista frontal / direita / superior ({{key:Mod}} para posterior / esquerda / inferior) |
| Teclado numérico {{key:5}} | Perspectiva ligada ou desligada |
| Teclado numérico {{key:.}} | Zoom para a seleção |
| {{key:Home}} ou {{key:Shift+C}} | Zoom extensão |
| {{key:Shift+Tab}} | Snap ligado ou desligado |
| Arrastar com o botão do meio / com {{key:Shift}} / com {{key:Mod}} | Órbita / pan / zoom |
| {{key:Alt}} + arrastar / {{key:Alt+Shift}} + arrastar | Órbita / pan (sem precisar do botão do meio) |

Copiar, colar, desfazer, salvar e abrir mantêm as teclas listadas acima. Valores digitados, a caixa de valor e {{ui:Empurrar/puxar}} funcionam igual nos dois estilos.

## Tela sensível ao toque

| Gesto | Faz |
|---|---|
| Toque | Um clique com a ferramenta atual |
| Toque duplo | Um duplo clique |
| Pressionar, arrastar, soltar | Igual a pressionar, arrastar e soltar com um mouse |
| Dois dedos: pinça | Zoom |
| Dois dedos: mover juntos | Pan ({{ui:Configurações}} › {{ui:ModelCraft}} › Tela sensível ao toque pode torná-lo Órbita) |
| Três dedos: mover juntos | Órbita (Pan quando dois dedos orbitam) |
| Manter um dedo parado | Finaliza a ferramenta, como Enter; sem nada em andamento, depois arraste para orbitar |
| Um segundo dedo durante uma ação de um dedo | Cancela essa ação |
| Ferramenta {{ui:Órbita}}, depois arrastar um dedo | Órbita |

Para digitar um valor em uma tela sensível ao toque, toque na caixa de valor embaixo, digite e pressione a tecla Enter (ou Ir) do teclado.

## Onde fica o Mover

O Mover fica na ferramenta {{ui:Mover}}, tecla {{key:M}}: escolha o que mover, clique em um ponto-base, depois em um segundo ponto ou digite uma distância. Veja [Mover, copiar e criar matrizes](topic:move-copy).
