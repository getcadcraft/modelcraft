---
title: Modelar sobre uma planta de implantação a partir de um DWG ou DXF
summary: Traga uma planta de implantação ou de piso em CAD como linhas no terreno, responda à pergunta sobre unidades e a rastreie em faces e massas.
keywords: planta de implantação, dwg, dxf, cad, importar, esboço, foto de esboço, esboço a mão, guardanapo, foto, papel, cores de caneta, blocos dinâmicos, estados de visibilidade, texto, hachura, spline, elipse, face 3d, rastrear, planta baixa, lote, divisa, unidades, base, contexto, cores de caneta
from: ce2ad137
---

O ModelCraft pode trazer as linhas de um desenho CAD 2D, uma planta de implantação ou uma planta baixa, e colocá-las no terreno para que você modele sobre elas.

## Importar o desenho

1. Clique em {{ui:Importar}} no grupo {{ui:Arquivo}} (ou solte o arquivo na vista 3D).
2. Escolha um arquivo `.dwg` ou `.dxf`.

   Um DWG grande leva um momento: a barra de status diz "Lendo plan.dwg…" até que ele esteja dentro.

3. Se o desenho não disser quais são as suas unidades, uma caixa de diálogo intitulada "Unidades do desenho" pergunta: "Qual é uma unidade do desenho?" Escolha {{ui:Polegadas}}, {{ui:Pés}}, {{ui:Milímetros}} ou {{ui:Metros}}. A maioria das plantas de implantação dos Estados Unidos é desenhada em pés, as arquitetônicas em polegadas, e as métricas em milímetros.

   O desenho chega como um grupo de arestas no terreno, selecionado, e a vista dá zoom nele. A barra de status diz quantas arestas entraram, por exemplo "Importado site.dwg: 1697 arestas no terreno, em um grupo. Exploda-o para desenhar sobre ele diretamente."

## O que entra

- Linhas, polilinhas (incluindo os seus arcos), círculos e arcos, e blocos com tudo o que há neles, a partir apenas do **espaço modelo**. Curvas viram pequenos pedaços retos.
- Linhas, polilinhas, arcos, círculos, elipses e splines pousam planos no terreno, como arestas.
- **Hachuras** viram faces no terreno, com as suas ilhas como furos, então você pode empurrar/puxar uma área hachurada imediatamente.
- **Faces 3D** e preenchimentos sólidos viram faces; faces 3D mantêm as suas alturas.
- **Texto** (texto de uma linha, texto de múltiplas linhas e valores de atributos) é desenhado como arestas em uma escrita simples de traço único, na altura, no ângulo e no alinhamento do próprio texto. A fonte não é a do desenho, então as palavras podem ficar um pouco mais longas ou mais curtas. Caracteres para os quais a escrita não tem forma são desenhados como pequenas caixas e contados.
- **Cotas** são desenhadas como o desenho as mostra (as suas linhas, setas e texto, como arestas e faces).
- **Blocos dinâmicos** entram como o desenho os mostra: cada bloco colocado no estado de visibilidade em que foi salvo, e só as linhas desse estado. A barra de status os lista com os estados mostrados e os outros estados que cada um tem, por exemplo "Receptacle mostrado como Duplex ×38, GFI ×7 (estados: Duplex, GFI)". O ModelCraft não troca estados.
- **Sólidos 3D, regiões e corpos** (os dados ACIS do desenho) entram como os seus próprios grupos: um sólido fechado como sólido, uma região ou corpo aberto como faces. Faces planas entram inteiras; faces curvas (cilindros, cones, esferas, toros, superfícies de spline simples) como pequenos triângulos com arestas suaves entre eles, então só as arestas do próprio sólido aparecem. Uma face de outro tipo de superfície é deixada de fora e listada: "Ainda não desenhado (sólidos 3D): …".
- Não importados: pontos, tabelas, multichamadas, imagens e outros tipos de objeto. A barra de status os lista por tipo, como "Não importado: 12 POINT." Qualquer coisa em um layout (espaço papel) também fica de fora, sem ser listada.
- As camadas não são mantidas: todas as linhas entram iguais.

Se o desenho estiver longe da sua origem (coordenadas de plano estadual, por exemplo), ele ainda é importado, mas pode cair longe da origem do ModelCraft. Desenhos que passam de 10,000 km da sua origem são recusados: aproxime o desenho de 0,0 no programa CAD antes.

## Como as faces curvas de sólidos 3D são desenhadas

Quando o DWG ou DXF tem sólidos 3D de outro programa, a importação pergunta {{ui:Faces curvas dos sólidos 3D}} antes de lê-los: **Grosso** (15° entre pedaços, menos triângulos), **Normal** (7.5°, como antes), **Fino** (3.75°, mais redondo, mais pesado) ou **Personalizado** com três limites: o ângulo entre pedaços vizinhos em graus, a distância da face verdadeira e a aresta mais longa, ambos nas unidades do arquivo (0 significa sem limite). A caixa de diálogo diz aproximadamente quantos triângulos a escolha gera, e a barra de status diz quantos entraram. Faces planas nunca mudam, e as faces sempre se encontram sem vãos.

Se uma escolha muito fina passar de 2 milhões de triângulos para um sólido, a importação diz "Limite atingido", informa a configuração que usou no lugar e não deixa nenhuma face de fora. A escolha fica guardada nas configurações do ModelCraft (Configurações › ModelCraft), não gravada no arquivo. Uma escolha mais fina deixa o modelo mais pesado. Não é oferecida para STEP ou outros formatos 3D, nem por sólido.

## Rastrear em faces

As linhas importadas raramente se fecham em faces por conta própria. Duas maneiras de trabalhar:

**Mantenha a planta como base (recomendado)**

1. Deixe a planta como o seu próprio grupo.
2. Desenhe o seu edifício por cima com {{ui:Retângulo}} e {{ui:Linha}}, encaixando nos cantos da planta ("Extremidade") e nas arestas ("Na aresta").
3. Empurre/puxe as suas faces para cima. A planta permanece intocada por baixo, e você pode apagar o grupo inteiro depois com um clique.

O encaixe funciona entre grupos: você pode encaixar nos cantos da planta sem abri-la.

**Desenhe sobre as linhas da própria planta**

1. Selecione o grupo da planta e clique em {{ui:Explodir}}. As linhas dele se tornam arestas soltas.
2. Onde um contorno fechado deveria ser uma face, desenhe uma linha sobre qualquer uma das suas arestas com {{ui:Linha}}, de canto a canto. Quando o contorno está fechado e plano, a face geralmente se preenche. Se não, procure um vão ou uma sobreposição no contorno e desenhe sobre ele.
3. Empurre/puxe-a.

Isto funciona melhor em uma planta limpa. Em um levantamento carregado, rastrear por cima é mais rápido.

## Problemas

- "Este é um DXF binário. Salve-o como DXF ASCII e tente de novo." Salve o DXF de novo no programa CAD como ASCII (texto).
- "…não tem linhas, arcos ou círculos no espaço modelo para trazer." O desenho provavelmente está todo em layouts, ou é só texto e hachuras.
- "Este desenho não pôde ser lido (…). Ele pode estar danificado, ou salvo em uma versão de DWG que o leitor não trata…" Os colchetes dizem o motivo, por exemplo "a versão DWG AC1009 não é suportada". Salve-o como DXF, ou como DWG do AutoCAD 2000 a 2018, a partir do programa CAD.
- A planta está no tamanho errado: você escolheu a unidade errada. Desfaça ({{key:Mod+Z}}) e importe de novo, ou [escale](topic:rotate-scale) o grupo pelo fator certo (12 entre pés e polegadas, 25.4 entre polegadas e milímetros).

Para transformar curvas de nível em terreno que você pode esculpir, veja [Terreno](topic:terrain).

## A partir de uma foto de um esboço a mão

**Arquivo › Importar foto de um esboço…** pega uma foto de um esboço no papel (JPEG, PNG ou TIFF; uma foto tirada direto de um celular serve) e faz o mesmo tipo de arestas no terreno. Diga qual papel é (ou deixe que ele encontre a folha, tomada como A4) e a escala do esboço, 1 : 100 por exemplo. A borda do papel é encontrada e a foto é endireitada, a tinta é rastreada em linhas e arcos, e cada cor de caneta (preto, vermelho, azul, verde) vira um grupo próprio com uma etiqueta (**Esboço preto**, **Esboço vermelho**, …), tudo dentro de um grupo com o nome da foto. É uma única etapa de desfazer, e tudo acontece neste computador: nada é enviado a lugar nenhum.

Quando nenhuma borda de papel pode ser encontrada, a foto inteira é tomada como a folha, e a linha de status diz isso: meça algo que você conhece e escale o grupo se ele estiver errado. Rastreie as linhas em faces como acima.
