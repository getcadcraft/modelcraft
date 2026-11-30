---
title: Menus, teclas e mouse
summary: Escolha um estilo de menu que combine com o modelador que você já conhece, dê a qualquer comando sua própria tecla, mova comandos entre menus, e defina o que a roda e os botões do meio e direito do mouse fazem.
keywords: estilo de menu, menus, barra de menus, barra de ferramentas, atalhos de teclado, teclas de atalho, teclas, estilo de teclas, mapa de teclas, personalizar, remapear, mouse, roda, inverter, direção do zoom, botão do meio, botão direito, órbita, pan, exportar, importar, troca, familiar, empurrar/puxar, modelagem
from: 6c4632ea
---

As ferramentas do ModelCraft são as mesmas, qualquer que seja o caminho até elas. Um **estilo de menu** define onde elas ficam na tela, como são chamadas ali e quais teclas as executam. Escolha um em {{ui:Configurações}} ({{key:Mod+,}}) › {{ui:ModelCraft}} › {{ui:Menus, teclas e mouse}}; a mudança é imediata, e este navegador a lembra.

## Os estilos

| Estilo | O que você recebe |
|---|---|
| {{ui:ModelCraft}} | A barra de ferramentas própria do ModelCraft (Arquivo, Editar, Câmera, a lista de Área de trabalho, depois Desenhar, Modificar e Organizar) e suas teclas de uma letra: {{key:L}} linha, {{key:R}} retângulo, {{key:P}} empurrar/puxar, {{key:M}} mover, {{key:Q}} girar, {{key:S}} escala, {{key:E}} borracha, {{key:O}} órbita. O inicial. |
| {{ui:Empurrar/puxar}} | Uma barra de menus (Arquivo, Editar, Exibir, Câmera, Desenhar, Ferramentas, Janela) sobre uma linha das ferramentas principais, com as mesmas teclas de uma letra. |
| {{ui:Modelagem}} | Uma barra de menus de cabeçalho (Arquivo, Editar, Exibir, Selecionar, Adicionar, Objeto, Malha) e as teclas de modeladores de malha: {{key:W}} selecionar, {{key:G}} mover, {{key:R}} girar e {{key:S}} escalar a seleção de uma vez ({{key:X}}, {{key:Y}} ou {{key:Z}} trava um eixo enquanto ela se move), {{key:E}} empurrar/puxar, {{key:B}} retângulo, {{key:X}} apagar, {{key:A}} selecionar tudo, {{key:Alt+A}} nada, {{key:Shift+D}} duplicar, {{key:Mod+G}} agrupar, {{key:H}} ocultar. O botão do meio faz órbita; {{key:Shift}} e o botão do meio fazem pan, {{key:Mod}} e o botão do meio fazem zoom; o botão direito cancela o que uma ferramenta está fazendo. |
| {{ui:Iniciante}} | Uma faixa de opções cuja aba {{ui:Criar}} tem poucos botões grandes: formas para soltar, furos, mover, girar e dimensionar, alinhar, {{ui:Grupo}} (furos recortados nas formas) e a verificação para impressão 3D; todas as outras ferramentas estão na aba {{ui:Mais ferramentas}}. O botão direito faz órbita, o botão do meio faz pan. Veja [O estilo Iniciante](topic:beginner). |

O estilo de teclas que você talvez conheça por {{ui:Chaves}}, no canto inferior direito da vista, e por {{ui:Editar}} › {{ui:Mais}} é a mesma escolha: escolher ali as teclas de modelagem escolhe o estilo {{ui:Modelagem}}, e escolher as teclas de empurrar/puxar o deixa para o estilo {{ui:ModelCraft}}. Se você tiver escolhido as teclas de modelagem em uma versão antiga, o ModelCraft abre uma vez no estilo {{ui:Modelagem}}, por conta própria.

:::tip
Uma tecla das teclas de empurrar/puxar que o seu estilo atribui a outro comando não faz nada, e a linha de status diz para onde foi o comando ("Em Modelagem, Empurrar/puxar é E"). {{key:Delete}}, {{key:Esc}}, {{key:Enter}}, {{key:Tab}}, {{key:Space}} e as setas sempre mantêm o seu significado, os números sempre vão para a caixa de valor, e enquanto uma ferramenta move algo, as próprias teclas dela prevalecem.
:::

## Faça do seu jeito

1. Escolha o estilo mais próximo do que você quer e clique em {{ui:Personalizar…}}.
2. Em {{ui:Teclas e menus}}, encontre um comando (a caixa de busca ajuda). Clique em {{ui:Adicionar uma tecla}} e pressione a tecla. Clique em uma tecla para removê-la.
3. Com uma barra de menus, {{ui:Onde fica}} move o comando para outro menu, ou para {{ui:Só por teclas}}.
4. Em {{ui:Mouse}}, defina a roda e o que os botões fazem na vista 3D.
5. Dê um nome e clique em {{ui:Salvar}}.

Salvar um estilo embutido cria a sua própria cópia ("Minha Modelagem"); o embutido nunca muda. Sua cópia lê as teclas do mesmo jeito que o estilo de onde partiu: uma criada a partir de {{ui:Modelagem}} mantém as teclas de mover, girar e escalar funcionando de imediato.

## Mouse

- **Roda do mouse**: {{ui:Rolar para cima aproxima}} (o inicial) ou {{ui:Rolar para cima afasta}}, e a velocidade. Uma pinça no trackpad sempre faz zoom no sentido em que seus dedos se movem.
- **Arrastar na vista 3D**: {{ui:Próprio de cada vista}} mantém os botões do ModelCraft (o botão do meio faz órbita; o botão direito, ou {{key:Shift}} com o botão do meio, faz pan). Ou defina os botões do meio e direito para órbita, pan, zoom ou nada; {{key:Shift}} com o botão troca órbita e pan. O botão esquerdo sempre pertence à ferramenta em uso.
- **Trackpads**: {{ui:Configurações}} › {{ui:ModelCraft}} › {{ui:Rolagem}} ainda decide se dois dedos orbitam (trackpad) ou fazem zoom (mouse). Veja [Órbita, pan e zoom](topic:orbit-pan-zoom).

## Leve com você

{{ui:Exportar}} salva o estilo em uso como um pequeno arquivo `.ccinput.json`; {{ui:Importar…}} adiciona um, de outro computador ou de um colega. Um arquivo importado só pode apontar para os comandos próprios do ModelCraft: qualquer outra coisa nele é deixada de fora e contada na linha de status. {{ui:Excluir este estilo}} remove um dos seus.

:::note
Estas configurações ficam neste navegador. {{ui:Usar este estilo em todos os aplicativos}}, sob os cartões de estilo, faz com que todos os aplicativos abram no estilo correspondente: {{ui:Empurrar/puxar}} combina com os estilos de barra de menus dos outros aplicativos. {{ui:Modelagem}} não tem equivalente nos outros aplicativos, então continua sendo uma escolha do ModelCraft.
:::

Relacionados: [Teclas e ações do mouse](topic:keyboard) · [Configurações do ModelCraft](topic:settings) · [Vindo de outros modeladores](topic:coming-from)
