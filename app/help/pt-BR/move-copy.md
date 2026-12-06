---
title: Mover, copiar e criar matrizes
summary: Mova coisas clicando ou por uma distância exata, copie-as com uma tecla modificadora e crie uma fileira de cópias igualmente espaçadas.
keywords: mover, copiar, duplicar, matriz, fileira, espaçamento, dividir, deslocar, esticar, colunas, repetir, cópia múltipla, espalhar, aleatório, semente, girassol, espiral, distribuir
from: 295e569e
---

{{ui:Mover}} ({{key:M}}) move o que estiver selecionado de um ponto para outro. Segurando uma tecla modificadora, ele vira uma cópia, e depois de uma cópia você pode digitar quantas mais quiser.

## Mover algo

1. Selecione o que quer mover (veja [Selecionar coisas](topic:select)). Se nada estiver selecionado, Mover pega aquilo em que você clicar.
2. Pressione {{key:M}}.
3. Clique em um ponto de onde mover. Escolha algo significativo, como um canto: esse ponto cairá exatamente onde você clicar em seguida.
4. Mova o ponteiro. A seleção acompanha. Ela encaixa em pontos, arestas e nas direções vermelha, verde e azul, como uma linha.
5. Clique onde o ponto deve ir, ou digite uma distância e pressione {{key:Enter}}.

   A dica da barra de status volta para "Clique em um ponto de onde mover…" para o próximo movimento.

Uma distância digitada vai na direção para a qual você está apontando. Você também pode digitar um deslocamento exato, `<2m,0,0>` (2 m ao longo do vermelho), ou um destino exato para o ponto escolhido, `[0,0,0]` (a origem). Veja [Digitar tamanhos exatos](topic:value-box).

Para mover ao longo de um único eixo, pressione uma tecla de seta depois do primeiro clique: {{key:Right}} trava no vermelho, {{key:Left}} no verde, {{key:Up}} no azul. Pressione a mesma seta de novo para destravar.

## Mover parte de uma forma a estica

A geometria que não está agrupada é conectada. Se você selecionar uma face ou algumas arestas e movê-las, as faces presas a elas se esticam para acompanhar. Mova a face de cima de uma caixa para o lado e a caixa se inclina; mova uma aresta do telhado e o telhado muda de inclinação. Faces que não podem mais ficar planas se dobram em triângulos.

Para mover um objeto inteiro sem esticá-lo, selecione-o todo primeiro (dê um triplo clique nele) ou, melhor ainda, transforme-o em grupo ou componente (veja [Grupos e componentes](topic:groups-components)).

## Copiar algo

1. Selecione o que quer copiar.
2. Pressione {{key:M}}.
3. Segure {{key:Ctrl}} (ou {{key:Alt}}) e clique no ponto de onde mover. No Mac, {{key:Mod}} ou {{key:Alt}} faz o mesmo. A dica diz "Ctrl move em vez disso", o que significa que você está copiando.

   Você também pode pressionar e soltar {{key:Ctrl}} ou {{key:Alt}} depois do primeiro clique para alternar entre mover e copiar.

4. Clique onde a cópia deve ir, ou digite uma distância e pressione {{key:Enter}}.

   O original permanece onde estava, e a cópia fica selecionada.

## Copiar, recortar, colar e duplicar

- {{key:Mod+C}} copia a seleção, {{key:Mod+X}} a recorta (copia e depois apaga), {{ui:Copiar}} e {{ui:Colar}} também são botões no grupo {{ui:Editar}} da barra de ferramentas, e {{ui:Mais}} ao lado deles tem recortar, colar no mesmo lugar e duplicar.
- {{key:Mod+V}} cola: um contorno da cópia segue o ponteiro, encaixando como qualquer ferramenta, e um clique a coloca com o seu canto mais baixo ali. {{key:Esc}} cancela.
- {{key:Mod+Shift+V}} cola no mesmo lugar, exatamente de onde a cópia veio, útil para levar algo para dentro de um grupo que você abriu.
- {{key:Mod+D}} ({{key:Shift+D}} no estilo Modelador) duplica: uma cópia é feita e se move com o ponteiro imediatamente; clique para colocá-la, digite uma distância, ou pressione {{key:Esc}} para soltá-la. Logo depois, digite `3x` para mais cópias em sequência.

Um grupo colado vira um grupo novo. Um componente colado é outra colocação do mesmo componente, então editar uma ainda altera todas. As cópias também podem ser coladas em outra aba do ModelCraft neste navegador (entram como definições novas ali).

## Uma fileira de cópias

Logo depois de uma cópia, enquanto {{ui:Mover}} continua sendo a ferramenta:

- Digite `3x` (ou `*3`) e pressione {{key:Enter}} para três cópias em sequência, cada uma no mesmo espaçamento da primeira cópia. Você recebe três cópias novas além do original.
- Digite `/3` e pressione {{key:Enter}} para dividir em vez disso: três cópias espalhadas igualmente do original até onde você colocou a primeira cópia, a última naquele ponto. Use isto para preencher um vão: coloque uma cópia na extremidade distante e depois divida.

Você pode digitar outro número logo em seguida: `5x` substitui a fileira `3x`. A dica lembra: "Copiado. Digite 3x para mais cópias em sequência, ou /3 para dividir a distância."

### Exemplo: colunas a cada 6 metros

1. Faça uma coluna e transforme-a em componente ({{key:G}}), para que todas as cópias mudem juntas depois.
2. Pressione {{key:M}}, segure {{key:Ctrl}} e clique no canto da base da coluna.
3. Mova ao longo do eixo vermelho e digite `6m`, depois {{key:Enter}}.
4. Digite `4x` e {{key:Enter}}. Você tem cinco colunas, a 6 m umas das outras.

Uma matriz de cópias idênticas pode ser feita para que sejam diferentes: selecione todas e use {{ui:Escalar cada…}} (veja Girar e escalar) para redimensionar cada uma em torno do seu próprio meio, de forma aleatória ou em gradiente.

## Espalhar cópias

Uma pedra, um pino ou uma pequena planta, e você quer duzentos deles sobre uma superfície, não em fileiras. Transforme a coisa em grupo ou componente, selecione as faces sobre as quais ela deve ficar (ou não selecione nada) e escolha {{ui:Espalhar cópias…}} (menus Editar e Objeto). A janela lista os grupos e componentes do grupo que você está editando: marque o que copiar e dê a cada um um peso (pesos 3 e 1 dão cerca de três cópias do primeiro para cada uma do segundo). As coisas que você tinha selecionado já vêm marcadas. As faces que você tinha selecionado são a área; sem nenhuma selecionada, as cópias ficam no chão, em um círculo ou em um retângulo em torno da origem própria do grupo.

Três layouts:

- **Aleatório:** posições escolhidas ao acaso sobre a área, com mais delas onde as faces são maiores. Dê um número de cópias, ou cópias por metro quadrado, e uma distância mínima se duas não puderem ficar mais próximas. Se a área não tiver espaço, a janela informa quantas não couberam.
- **Girassol:** o padrão de cabeça de girassol. A cópia número k fica em k × 137.5° e a uma distância de espaçamento × √k do meio da área; cópias que cairiam fora das faces são deixadas de fora, e a janela informa quantas.
- **Espiral:** cópias ao longo de uma espiral com um número de voltas, de um raio a outro, a um passo de distância (a distância reta entre vizinhos). Com uma elevação por volta, a espiral sobe no ar; com elevação 0, as cópias são deixadas sobre as faces.

**Experimente.** Desenhe uma face quadrada de 2 m e um cone pequeno, e transforme o cone em grupo. Selecione a face quadrada e escolha {{ui:Espalhar cópias…}}. Marque o cone, escolha Aleatório, defina a contagem em 50, a distância mínima em 100 mm, a semente em 7, e pressione OK: cinquenta cones ficam sobre a face, nenhum mais próximo que 100 mm, e um {{ui:Desfazer}} remove todos. Faça de novo com a semente 7 para os mesmos lugares, ou com a semente 8 para outros. Depois escolha Girassol com contagem 200 e espaçamento 60 mm para o padrão de cabeça de girassol em torno do meio da face. Em uma face menor, a janela informa quantos cairiam fora antes de você pressionar OK.

**Semente.** As posições e as diferenças vêm de um número, a semente. A mesma semente e as mesmas configurações dão o mesmo resultado, então você pode voltar a ele; {{ui:Nova semente}} escolhe outra. As posições e a variação têm fluxos separados, então mudar a faixa de tamanho ou o giro não move nenhuma cópia.

**Como cada cópia difere.** Um fator de tamanho entre dois números, um giro em torno do seu próprio eixo vertical (até o ângulo que você der em qualquer sentido), uma inclinação de até um ângulo, e "maior para fora" para fazer as cópias maiores (ou menores) a partir do meio. As cópias ficam em esquadro com a face; marque Vertical para pô-las ao longo da vertical mesmo numa face inclinada.

A janela calcula "n cópias" a cada alteração sem construir nada. Acima de 5000 ela avisa; acima de 20000 ela recusa e informa o número. OK cria um grupo novo que contém as cópias, como uma etapa de desfazer, e o seleciona. {{ui:Espalhar de novo}} usa uma semente nova e substitui o grupo que acabou de criar (de novo, uma etapa de desfazer cada). Um grupo que você copia é transformado em componente antes, então as cópias são instâncias de uma mesma definição e o arquivo continua pequeno; o original permanece onde está.

Isto é diferente do Espalhar da vista ao vivo, que só desenha plantas, pedras e pessoas da biblioteca na vista ao vivo: veja [Espalhar plantas, pedras e pessoas](topic:live-view#scatter-plants-rocks-and-people). Espalhar cópias faz cópias reais no modelo.

Não implementado: formas ramificadas como árvores e corais, tufos, espalhar ao longo de uma curva desenhada, cópias que se mantêm afastadas de outros objetos, um campo de ruído a partir de uma imagem. As faces são tomadas no grupo que você está editando; faces de um grupo que você não abriu não são usadas.

## Coisas a saber

- Pressione {{key:Esc}} antes do segundo clique para cancelar; tudo volta ao lugar.
- Mover funciona dentro do grupo que você está editando. Para mover um grupo inteiro, feche-o primeiro e selecione-o de fora.
- Com {{ui:Colisão}} ligado (canto inferior direito, e em [Configurações do ModelCraft](topic:settings#solids-stop-where-they-touch)), um movimento para onde a seleção toca outro sólido em vez de atravessá-lo. Clique em {{ui:Colisão}} para desligá-lo em um movimento que deve atravessar.
- Para pôr uma cópia dentro de outro grupo: copie-a, abra o outro grupo e cole ({{key:Mod+Shift+V}} mantém no mesmo lugar).
