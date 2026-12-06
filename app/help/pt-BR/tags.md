---
title: "Etiquetas: mostrar e ocultar conjuntos de coisas"
summary: Dê a grupos e componentes uma etiqueta, como Móveis ou Paredes, e oculte ou mostre tudo com essa etiqueta de uma só vez.
keywords: etiquetas, etiqueta, camadas, camada, mostrar, ocultar, visibilidade, organizar, móveis, paredes, sem etiqueta, renomear etiqueta, excluir etiqueta
from: 88066aac
---

Uma etiqueta é um nome que você dá a grupos e componentes, como **Móveis**, **Paredes** ou **Terreno**, para que você possa ocultar ou mostrar tudo com essa etiqueta de uma só vez. Etiquetas são o que os programas CAD chamam de camadas. Para ocultar uma coisa de cada vez, veja [Ocultar, isolar e reexibir](topic:hide-isolate).

## Criar uma etiqueta

1. Em {{ui:Etiquetas}} à direita, clique em {{ui:Adicionar etiqueta}}.
2. Digite o nome e pressione {{key:Enter}}.

Para renomear uma etiqueta, clique no nome dela em {{ui:Etiquetas}}, digite o novo e pressione {{key:Enter}}. Duas etiquetas não podem ter o mesmo nome.

## Etiquetar grupos e componentes

1. Selecione um ou mais grupos ou componentes.
2. Em {{ui:Informações da entidade}}, escolha a etiqueta em {{ui:Etiqueta}}. {{ui:Nova etiqueta…}} cria uma nova e etiqueta a seleção com ela.

{{ui:Sem etiqueta}} remove a etiqueta. O número ao lado de cada etiqueta em {{ui:Etiquetas}} diz quantos grupos e componentes a têm.

Etiquete grupos e componentes, não faces e arestas soltas: desenhe primeiro as coisas que quer etiquetar como grupos (selecione-as e pressione {{key:Shift+G}}).

## Ocultar e mostrar

Clique no olho ao lado de uma etiqueta. Tudo com essa etiqueta sai da vista, onde quer que esteja no modelo (também dentro de outros grupos), e cliques e encaixes passam por cima dela. Clique no olho de novo para mostrá-la. Coisas {{ui:Sem etiqueta}} são sempre mostradas.

Se você estiver editando dentro de um grupo cuja etiqueta você oculta, o grupo se fecha.

## Ordenar a árvore por etiqueta

A {{ui:Estrutura}} tem uma escolha de ordenação acima da sua lista: {{ui:Como foi criada}}, {{ui:Nome}} ou {{ui:Etiqueta}}. Com {{ui:Etiqueta}}, a lista se lê como cabeçalhos, um por etiqueta, na ordem do painel {{ui:Etiquetas}}, cada um com a sua contagem e os objetos abaixo dele pelo nome (Cadeira 2 antes de Cadeira 10). {{ui:Sem etiqueta}} vem por último. Uma etiqueta sem objetos nesse nível não tem cabeçalho.

- O cabeçalho de uma etiqueta oculta fica esmaecido, com os seus objetos ainda listados. O olho dela a mostra de novo.
- Clique em um cabeçalho, ou pressione {{key:Enter}} sobre ele, para selecionar todos os seus objetos nesse nível. As teclas de seta percorrem cabeçalhos e linhas.
- Arraste um objeto para um cabeçalho e ele recebe essa etiqueta. Solte-o em {{ui:Sem etiqueta}} e a etiqueta é removida. Cada soltura é uma etapa de desfazer.
- Dentro de um grupo que você abriu, esse nível é agrupado da mesma forma. Grupos aninhados sob uma linha permanecem como foram construídos.

A escolha fica guardada apenas neste navegador, não no arquivo: um arquivo abre em {{ui:Como foi criada}} em outro computador. Ordenar não muda o modelo nem a ordem em que os objetos foram feitos.

## Excluir uma etiqueta

Clique na lixeira ao lado dela. O que tinha a etiqueta passa a {{ui:Sem etiqueta}} e fica visível.

## Coisas a saber

- Etiquetas, os seus nomes e quais estão ocultas são salvos no arquivo do ModelCraft. Copiar um grupo etiquetado para outro modelo leva a etiqueta junto.
- Ocultar e mostrar uma etiqueta, e qualquer outra alteração nas etiquetas, é uma etapa de desfazer.
- As exportações incluem tudo, inclusive etiquetas ocultas, como acontece com as coisas ocultas.
- Camadas em plantas de implantação DWG e DXF ainda não entram como etiquetas: o desenho inteiro entra como um único grupo.
