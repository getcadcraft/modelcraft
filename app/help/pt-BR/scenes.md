---
title: Salvar vistas como cenas
summary: Salve uma câmera e um estilo como cena, atualize e renomeie-a, e avance ou reproduza cenas para apresentar um projeto.
keywords: cena, vista, vista salva, câmera, apresentação, animação, reproduzir, apresentação de slides, page up, page down, abas, percurso
from: d8fbfd3e
---

Uma **cena** guarda uma posição de câmera, um estilo e o que está oculto: de onde você está olhando, perspectiva ou paralela, o estilo das faces, as arestas, as configurações do sol, grupos ocultos, etiquetas desligadas e o corte de seção. As cenas são salvas no arquivo `.modelcraft`.

## Adicionar uma cena

1. Ajuste a vista: órbita, zoom, escolha um estilo, ajuste o sol.
2. No painel {{ui:Cenas}} à direita, clique em {{ui:Adicionar cena}}.

   A cena aparece na lista, com o nome "Cena 1", "Cena 2" e assim por diante, e como uma aba no topo da vista 3D. A barra de status diz "Cena 1 salva: esta câmera, estilo e o que está oculto."

## Ir para uma cena

- Clique na sua aba sobre a vista 3D, ou no seu nome na lista de {{ui:Cenas}}.
- Ou pressione {{key:PageDown}} para a próxima cena e {{key:PageUp}} para a anterior. {{ui:Próxima}} e {{ui:Anterior}} sob a lista fazem o mesmo.

A câmera desliza até a cena em pouco mais de meio segundo. Se o seu computador estiver configurado para reduzir movimento, ela salta até lá.

## Alterar, renomear ou excluir uma cena

Cada cena na lista tem três pequenos botões depois do seu nome:

- **Atualizar** (as setas circulares): salva a câmera, o estilo e o que está oculto atuais dentro dessa cena. "Cena 2 atualizada."
- **Renomear** (o lápis): abre uma caixa de diálogo "Renomear cena". Digite o novo nome e clique em {{ui:Salvar}}.
- **Excluir** (a lixeira): remove a cena. "Cena 2 excluída. Ctrl+Z a traz de volta."

Adicionar, atualizar, renomear e excluir cenas são etapas de desfazer, como as alterações no modelo.

Uma cena feita com [Ajustar foto](topic:match-photo) também guarda uma fotografia atrás do modelo. Escolhê-la traz a foto de volta; orbitar a oculta.

## Travar a câmera de uma cena

Quando você renderiza a mesma vista de novo e de novo conforme o projeto muda, trave a câmera dessa cena para que a vista nunca se mova por acidente.

1. Na lista de {{ui:Cenas}}, clique no botão **cadeado** (o cadeado aberto) depois do nome da cena. Ele fecha, e a aba da cena sobre a vista 3D mostra um pequeno cadeado. A barra de status diz "Cena 2: câmera travada."
2. Vá para a cena sempre que quiser renderizar: a câmera volta exatamente para a vista salva, para que as imagens feitas a partir dela fiquem alinhadas com as anteriores.

Com a câmera travada, **Atualizar** ainda salva o estilo e o que está oculto na cena, mas a câmera fica onde estava, mesmo que você tenha orbitado para longe. Clique no cadeado de novo para destravá-la; Atualizar então salva a vista atual de novo. Travar e destravar são etapas de desfazer, e o travamento é salvo no arquivo `.modelcraft`.

## Apresentar

1. Adicione duas ou mais cenas.
2. Clique em {{ui:Reproduzir}} sob a lista. O ModelCraft passa para a próxima cena a cada poucos segundos e volta à primeira depois da última.
3. Clique em {{ui:Parar}} (o mesmo botão) ou pressione {{key:Esc}} para parar.

Para um estudo de sol, adicione uma cena por hora com apenas a {{ui:Hora}} alterada, depois reproduza-as. Veja [Estilos e sombras do sol](topic:styles-shadows#a-sun-study).

Para apresentar sem as barras, pressione {{key:Ctrl+Shift+F}} duas vezes: tela cheia, depois tela cheia com as barras ocultas. As abas das cenas permanecem sobre a vista.

## O que uma cena mostra

Uma cena guarda o que estava oculto quando você a salvou: grupos e componentes que você [ocultou](topic:hide-isolate), [etiquetas](topic:tags) que você desligou, e qual [plano de corte](topic:sections) corta. Ir para a cena oculta e mostra essas coisas de novo. Então uma cena pode mostrar a casa inteira, a próxima a casa com a etiqueta do telhado desligada, a seguinte uma seção através dela.

Faces e arestas soltas ocultas não fazem parte das cenas. Ir para uma cena não cria uma etapa de desfazer. Cenas salvas por uma versão anterior do ModelCraft deixam o que está oculto como está; clique em Atualizar para salvá-lo nelas.

## Exportar uma animação

{{ui:Exportar animação}}, sob a lista, reproduz as cenas da primeira até a última, movendo a câmera suavemente entre elas, e salva o filme como um vídeo **WebM** (dois segundos de movimento e uma breve pausa por cena). Ele grava a vista como você a vê, no tamanho que aparece na tela, em [vista de apresentação](topic:styles-shadows#presentation-view) (sem eixos, linhas-guia ou seleção). Pressione {{key:Esc}} ou clique no botão de novo para parar sem salvar. WebM reproduz em navegadores e no VLC, e editores de vídeo o convertem.

Para um percurso renderizado (céu, sol, sombras, materiais) em um tamanho que você escolhe, use {{ui:Renderizar vídeo…}} em vez disso: sem chaves de animação, ele pega as cenas, em ordem, como o caminho da câmera. Veja [Animar a câmera e os objetos](topic:animation).

## Coisas a saber

- Alterar o estilo ou mover a câmera depois de ir para uma cena não altera a cena até que você clique em Atualizar.
- Cenas não são exportadas para Collada, OBJ, glTF, STL ou IFC.
