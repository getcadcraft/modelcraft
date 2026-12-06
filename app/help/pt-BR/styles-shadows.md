---
title: Estilos e sombras do sol
summary: Mostre o modelo sombreado, como linhas ocultas, como estrutura de arame ou transparente, e estude as sombras que ele projeta em qualquer data, hora e lugar.
keywords: vista de apresentação, vista limpa, ocultar linhas-guia, ocultar eixos, estilo, sombreado, linha oculta, estrutura de arame, raio x, arestas, sombras, sol, estudo do sol, solar, data, hora, latitude, longitude, fuso horário, norte
from: b8a19d44
---

O painel {{ui:Estilo}} à direita muda como o modelo é desenhado. Nada nele altera o próprio modelo, e ele não faz parte do desfazer. Cada [cena](topic:scenes) guarda o seu próprio estilo, e o arquivo guarda o estilo que você tinha quando salvou.

## Faces

Escolha um na lista {{ui:Faces}}:

| Estilo | Parece |
|---|---|
| {{ui:Sombreado}} | Faces sólidas, iluminadas suavemente. Faces vistas por trás são azul-acinzentadas. As cores importadas aparecem. |
| {{ui:Linhas ocultas}} | Faces na cor de fundo com arestas em tinta: um desenho de linhas limpo, com as linhas ocultas removidas. Branco em {{ui:Papel}}, escuro em {{ui:Modelo}}. |
| {{ui:Estrutura de arame}} | Só arestas. As faces não são desenhadas, mas ainda contam quando você clica e encaixa: você não consegue escolher através delas. |
| {{ui:Raio X}} | Faces transparentes, para ver o que está atrás ou dentro. Como na estrutura de arame, cliques e encaixes ainda param na face mais próxima. |

{{ui:Mostrar arestas}} liga ou desliga as arestas em todos os estilos, exceto {{ui:Estrutura de arame}}. Com ela desligada, {{ui:Linhas ocultas}} mostra quase nada, já que as suas faces combinam com o fundo. Arestas suaves, como as laterais de um círculo puxado, nunca são desenhadas.

## Ligar as sombras do sol

1. Marque {{ui:Sombras do sol}}. As configurações do sol abaixo dela ficam ativas, e o modelo projeta sombras sobre si mesmo e sobre o chão.
2. Defina o lugar:
   - {{ui:Latitude}}: o norte é positivo, o sul negativo (Nova York fica perto de 40.7, Sydney perto de -33.9).
   - {{ui:Longitude}}: o leste é positivo, o oeste negativo (Nova York fica perto de -74.0).
   - {{ui:Deslocamento UTC}}: o deslocamento do local em relação ao UTC, em horas, como `-5` para Nova York no inverno. O ModelCraft não aplica horário de verão; use `-4` para Nova York no verão.
3. Defina a {{ui:Data}} (mês e dia) e arraste o controle deslizante de {{ui:Hora}}. A hora avança em passos de 15 minutos e aparece ao lado do controle, como "3:00 pm".

Uma linha sob as configurações diz onde o sol está, como "Sol 52° acima, 250° a partir do norte. O norte é o eixo verde." À noite, diz "O sol está abaixo do horizonte nesta hora."

Um modelo novo começa com o sol em 21 de junho às 3:00 pm, na latitude 40, longitude -105, deslocamento UTC -7.

## Apontar o modelo para o norte

O norte do ModelCraft é sempre o **eixo verde**. Para estudar um terreno real, gire o modelo de modo que o seu lado norte fique voltado ao longo do verde: selecione tudo ({{key:Mod+A}}), pressione {{key:Q}}, clique em um centro no chão, e gire-o pelo ângulo do terreno a partir do norte (veja [Girar e escalar](topic:rotate-scale)).

## Um estudo do sol

1. Defina o lugar e a data.
2. Adicione uma cena ({{ui:Adicionar cena}} em {{ui:Cenas}}).
3. Mova o controle de hora, depois adicione outra cena. Repita para cada hora que quiser.
4. Clique em {{ui:Reproduzir}} para percorrê-las. Veja [Salvar vistas como cenas](topic:scenes).

## Coisas a saber

- As sombras podem parecer serrilhadas em um modelo muito grande, já que um único mapa de sombras cobre o modelo inteiro.
- As sombras não são desenhadas em {{ui:Estrutura de arame}}.
- A posição do sol segue o cálculo solar da NOAA e é precisa a uma fração de grau, o que basta para estudos de volumetria. A refração atmosférica é ignorada, então ângulos muito baixos do sol perto do nascer e do pôr do sol podem ficar ligeiramente errados.

## Vista de apresentação

{{ui:Vistas}} › {{ui:Vista de apresentação}} (ou {{key:Shift+P}}) mostra só o modelo: os eixos, as linhas-guia e os pontos-guia, os contornos dos planos de corte (o corte permanece), as marcas das lâmpadas, a caixa de um grupo aberto, as marcas de encaixe e as dicas, e o destaque da seleção saem de cena. Use-a para olhar o modelo com clareza, ou antes de uma captura de tela. As ferramentas continuam funcionando e continuam encaixando; você só não vê as marcas. Pressione {{key:Shift+P}} de novo para trazê-las de volta. As cotas permanecem, pois fazem parte do desenho. Enquanto você edita dentro de um grupo, o restante do modelo deixa de ficar esmaecido: ele aparece como é, com texturas.

## Vista 3D vermelho e ciano

Apenas no laboratório: {{ui:Vistas}} › {{ui:3D vermelho e ciano}} mostra o modelo com profundidade para quem usa óculos de papel com uma **lente vermelha sobre o olho esquerdo e uma lente ciano sobre o direito**. Oriente, faça pan e zoom como de costume: o modelo se destaca da tela enquanto você se move. Sem os óculos, você vê franjas vermelhas e ciano nas bordas.

Dois controles deslizantes e uma escolha aparecem sob o item enquanto ele está ligado:

- {{ui:Distância entre os olhos}}: a distância entre os dois olhos, como uma parte da usual (100% é um trigésimo da profundidade). Aumente para mais profundidade, ou vá a 0% para uma imagem plana sem franjas.
- {{ui:Profundidade}}: a distância em que um objeto não tem franja nenhuma, como uma parte da distância até o ponto em torno do qual você orbita. Coisas mais perto que isso saem da tela; coisas mais longe ficam atrás dela. Ajuste até que a parte que você mostra fique sobre a tela.
- {{ui:Cores}}: {{ui:Cinza}} desenha cada olho em cinza, o que mantém a imagem limpa através dos óculos. {{ui:Cor}} mantém um pouco das cores do modelo.

Coisas boas de saber:

- Ela precisa da vista em **perspectiva** ({{ui:Vistas}} › {{ui:Perspectiva}}). Trocar para uma vista paralela a desliga e avisa; ela não pode ser ligada enquanto a vista é paralela.
- Funciona com os estilos de {{ui:Faces}} sombreado, linhas ocultas, estrutura de arame e raio X, e com sombras. O modelo é desenhado duas vezes por imagem, então um modelo muito grande desenha mais devagar com ela ligada; com ela desligada, nada muda.
- É como você olha o modelo agora: mantida para esta sessão, não salva no arquivo, e não guardada nas cenas. Clicar, encaixar e as marcas do desenho funcionam na vista do meio, então caem onde o ponteiro está.
- {{ui:Imagem da vista (.png)}} salva o que está sendo mostrado, com as franjas. Desligue a vista e a imagem volta a ser a comum.
- Não incluído: visão lado a lado ou estéreo de headset, outras cores de óculos, e a janela de quatro vistas (as suas outras vistas são desenhadas planas).
