---
title: Teclas e ações do mouse
summary: Cada atalho de teclado, ação do mouse, gesto de trackpad e gesto de toque no ModelCraft, agrupados pelo que fazem.
keywords: teclado, atalhos, teclas, teclas de atalho, mouse, trackpad, toque, gestos, cola de atalhos, ctrl, comando, teclas de seta
from: 5d93b4cf
---

Estas são as teclas de empurrar/puxar, com as quais o ModelCraft começa. Para o outro estilo, veja [Teclas de modelagem](topic:keyboard#modeler-keys) abaixo e [Configurações do ModelCraft](topic:settings).

Os atalhos funcionam quando a vista 3D ou um botão da barra de ferramentas tem o foco. Se você acabou de digitar em um campo de painel ou alterou uma lista em {{ui:Estilo}}, clique antes na vista 3D, senão suas teclas vão para esse campo. Veja [Teclas, mouses e trackpads](common:keys) para saber como as teclas são escritas em cada computador.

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
| {{key:T}} | Medir com {{ui:Fita métrica}} |
| {{key:D}} | {{ui:Cota}} |
| {{key:O}} | {{ui:Órbita}} |
| {{key:H}} | {{ui:Pan}} |
| {{key:Z}} | {{ui:Zoom}} |

As letras das ferramentas funcionam só sem teclas modificadoras: {{key:Shift}} com uma letra não faz nada, exceto as duas abaixo.

## Modelo e arquivo

| Tecla | Faz |
|---|---|
| {{key:G}} | Criar componente com a seleção |
| {{key:Shift+G}} | Criar grupo com a seleção |
| {{key:Shift+Z}} | Zoom extensão (o modelo inteiro) |
| {{key:Mod+Z}} | Desfazer |
| {{key:Mod+Y}} ou {{key:Mod+Shift+Z}} | Refazer |
| {{key:Mod+S}} | Salvar (baixa o arquivo `.modelcraft`) |
| {{key:Mod+O}} | Abrir um modelo |
| {{key:Mod+A}} | Selecionar tudo (no grupo aberto, se houver um aberto) |
| {{key:Mod+C}} | Copiar a seleção |
| {{key:Mod+X}} | Recortar a seleção |
| {{key:Mod+V}} | Colar: a cópia segue o ponteiro; clique onde ela deve ficar |
| {{key:Mod+Shift+V}} | Colar no mesmo local (de onde foi copiado) |
| {{key:Mod+D}} | Duplicar: uma cópia se move com o ponteiro; clique para soltá-la |
| {{key:Delete}} ou {{key:Backspace}} | Apagar a seleção |
| {{key:PageDown}} / {{key:PageUp}} | Cena seguinte / cena anterior |
| {{key:F1}} | Abre ou fecha esta ajuda ({{ui:Ajuda}} também está na barra do aplicativo; {{key:Esc}} dentro da ajuda a fecha) |
| {{key:Ctrl+Shift+F}} | Modo de tela: tela cheia, depois com as barras ocultas, depois normal (Control também no Mac) |

O menu {{ui:Arquivo}} (e o menu {{ui:Ajuda}} dos estilos de menu) também tem {{ui:Sobre o ModelCraft}}, que mostra a versão e a edição que você está usando, um link para a página do aplicativo e um botão {{ui:Relatar um problema}}; a paleta de comandos também o encontra.

## Esc

{{key:Esc}} volta um nível cada vez que você o pressiona:

1. Cancela o que a ferramenta está fazendo no momento (uma linha sendo desenhada, um empurrar/puxar, um mover). Tudo volta ao estado anterior.
2. Muda para {{ui:Selecionar}}.
3. Limpa a seleção.
4. Fecha o grupo que você está editando.

Também interrompe a reprodução de cenas. Na caixa de valor, {{key:Esc}} limpa o que você digitou e volta para a vista.

## Enquanto uma ferramenta está em uso

| Tecla | Faz |
|---|---|
| Um dígito, ou um dos sinais `. , - ' " [ < * /` | Começa a digitar na caixa de valor |
| {{key:Enter}} | Aplica o que você digitou na caixa de valor |
| {{key:Right}} | Trava no eixo vermelho (pressione de novo para destravar) |
| {{key:Left}} | Trava no eixo verde |
| {{key:Up}} | Trava no eixo azul |
| {{key:Down}} | Trava paralelo à última aresta sobre a qual você passou o ponteiro antes do primeiro clique |
| Segurar {{key:Shift}} | Mantém a direção em que você está com snap, enquanto segura |
| {{key:Ctrl}}, {{key:Mod}} ou {{key:Alt}} (Mover) | Alterna entre mover e copiar |

Os travamentos por setas funcionam em {{ui:Linha}}, {{ui:Retângulo}}, {{ui:Círculo}}, {{ui:Polígono}}, {{ui:Mover}}, {{ui:Escala}} e {{ui:Fita métrica}} (ao medir a partir de um ponto), depois do primeiro clique. {{ui:Empurrar/puxar}} sempre se move na direção da face e não tem travamentos. Em {{ui:Girar}}, as setas mostram a mensagem "Travado" depois do primeiro clique, mas não mudam o giro.

## Setas em outros momentos

Quando nenhuma ferramenta está no meio de uma operação, as setas movem a câmera:

| Tecla | Faz |
|---|---|
| {{key:Left}} {{key:Right}} {{key:Up}} {{key:Down}} | Órbita |
| {{key:Shift}} com uma seta | Pan |

## Mouse

| Ação | Faz |
|---|---|
| Clique | Usa a ferramenta atual |
| Pressionar, arrastar, soltar | Igual a dois cliques (para ferramentas de desenho); uma seleção por caixa (para {{ui:Selecionar}}); apaga pelo caminho (para {{ui:Borracha}}) |
| Clique duplo | {{ui:Selecionar}}: face com as suas arestas, aresta com as suas faces, abre um grupo; espaço vazio fecha o grupo. {{ui:Empurrar/puxar}}: repete a última distância |
| Clique triplo | {{ui:Selecionar}}: tudo o que está conectado |
| {{key:Shift}} + clique | {{ui:Selecionar}}: entra e sai da seleção (alterna) |
| {{key:Mod}} + clique | {{ui:Selecionar}}: adiciona à seleção |
| {{key:Shift}} + {{key:Mod}} + clique | {{ui:Selecionar}}: remove da seleção |
| Arrastar com o botão do meio | Órbita, com qualquer ferramenta |
| {{key:Shift}} + arrastar com o botão do meio | Pan, com qualquer ferramenta |
| Arrastar com o botão direito | Pan, com qualquer ferramenta |
| Roda | Zoom em direção ao ponteiro |

Não há menu de clique com o botão direito.

## Trackpad

O que um deslize com dois dedos faz depende de {{ui:Configurações}} › {{ui:ModelCraft}} › {{ui:Rolagem}}:

| Gesto | Trackpad (ou detectado automaticamente) | Roda do mouse |
|---|---|---|
| Deslizar com dois dedos | Órbita | Zoom em direção ao ponteiro |
| {{key:Shift}} + deslizar com dois dedos | Pan | Zoom |
| Pinça | Zoom em direção ao ponteiro | Zoom em direção ao ponteiro |
| Pressionar e arrastar com dois dedos (clique secundário mantido) | Pan | Pan |

Veja [Órbita, pan e zoom](topic:orbit-pan-zoom#on-a-trackpad) e [Configurações do ModelCraft](topic:settings#scrolling-mouse-wheel-or-trackpad).

## Teclas de modelagem

Com {{ui:Configurações}} › {{ui:ModelCraft}} › Controles definidos com o estilo {{ui:Modelagem}}:

| Tecla | Faz |
|---|---|
| {{key:W}} ou {{key:Space}} | {{ui:Selecionar}} |
| {{key:L}} / {{key:B}} / {{key:C}} / {{key:N}} | {{ui:Linha}} / {{ui:Retângulo}} / {{ui:Círculo}} / {{ui:Polígono}} |
| {{key:E}} | {{ui:Empurrar/puxar}} (extrudar) |
| {{key:T}} | Medir com {{ui:Fita métrica}} |
| {{key:D}} | {{ui:Cota}} |
| {{key:G}} | Mover a seleção na hora, a partir do ponteiro |
| {{key:R}} | Girar a seleção em torno do seu meio (eixo azul) |
| {{key:S}} | Escalar a seleção em torno do seu meio |
| {{key:X}} / {{key:Y}} / {{key:Z}} enquanto move ou gira | Trava o eixo vermelho / verde / azul (de novo para destravar) |
| Clique ou {{key:Enter}} | Solta a seleção |
| {{key:Esc}} ou clique com o botão direito | Devolve à posição original |
| {{key:Shift+D}} | Duplica e move a cópia |
| {{key:X}} ou {{key:Delete}} | Apaga a seleção |
| {{key:A}} / {{key:Alt+A}} | Seleciona tudo / nada |
| {{key:Tab}} | Abre o grupo ou componente selecionado; de novo para fechar |
| {{key:Mod+G}} / {{key:Mod+Shift+G}} | Criar grupo / criar componente |
| Numpad {{key:1}} / {{key:3}} / {{key:7}} | Frontal / direita / superior ({{key:Mod}} para posterior / esquerda / inferior) |
| Numpad {{key:5}} | Perspectiva ligada ou desligada |
| Numpad {{key:.}} | Zoom na seleção |
| {{key:Home}} ou {{key:Shift+C}} | Zoom extensão |
| {{key:Shift+Tab}} | Snap ligado ou desligado |
| Arrastar com o botão do meio / com {{key:Shift}} / com {{key:Mod}} | Órbita / pan / zoom |
| {{key:Alt}} + arrastar / {{key:Alt+Shift}} + arrastar | Órbita / pan (sem precisar do botão do meio) |

Copiar, colar, desfazer, salvar e abrir mantêm as teclas listadas acima. Valores digitados, a caixa de valor e {{ui:Empurrar/puxar}} funcionam igual nos dois estilos.

## Tela de toque

| Gesto | Faz |
|---|---|
| Toque | Um clique com a ferramenta atual |
| Toque duplo | Um clique duplo |
| Pressionar, arrastar, levantar | Igual a pressionar, arrastar e soltar com o mouse |
| Dois dedos: pinça | Zoom |
| Dois dedos: mover juntos | Pan (em {{ui:Configurações}} › {{ui:ModelCraft}} › Tela de toque, pode virar Órbita) |
| Três dedos: mover juntos | Órbita (Pan quando dois dedos fazem órbita) |
| Manter um dedo parado | Conclui a ferramenta, como {{key:Enter}}; sem nada em andamento, arrastar em seguida para orbitar |
| Um segundo dedo durante uma ação com um dedo | Cancela essa ação |
| Ferramenta {{ui:Órbita}}, depois arrastar um dedo | Órbita |

Para digitar um valor em uma tela de toque, toque na caixa de valor embaixo, digite e pressione a tecla Enter (ou Ir) do teclado.

## Onde fica o Mover

O Mover fica na ferramenta {{ui:Mover}}, tecla {{key:M}}: escolha o que mover, clique em um ponto base e depois em um segundo ponto ou digite uma distância. Veja [Mover, copiar e criar matrizes](topic:move-copy).
