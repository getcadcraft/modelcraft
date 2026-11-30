---
title: Superfícies de forma livre (NURBS)
summary: Curvas e superfícies suaves para cascas de produtos, carrocerias e cascos de barcos — loft, varredura, redes de curvas, remendos de quatro arestas, mesclas, aparos — com continuidade G0, G1 e G2 medida nas superfícies exatas, sólidos com união, subtração e interseção, visualizações de zebra e curvatura, faces ajustadas a um escaneamento com o erro medido, e arquivos STEP ou IGES.
keywords: intermediárias, curvas entre duas curvas, nurbs, escaneamento, engenharia reversa, ajustar, malha para superfície, nuvem de pontos, stl, aparar, aparado, furo, cortar, sólido, sólidos, booleana, união, subtrair, interseção, diferença, costurar, fechado, forma livre, superfície, superfícies, b-spline, bspline, curva, spline, loft, varredura, trilho, rede, coons, remendo, concordância, continuidade, g0, g1, g2, tangente, curvatura, zebra, pontos de controle, nós, grau, step, iges, classe A
from: 732eaed9
---

O painel **Superfícies** cria curvas e superfícies suaves do tipo usado em cascas de produtos, carrocerias e cascos de barcos: NURBS, a mesma matemática que outros modeladores de superfície usam. Tudo é medido nas superfícies exatas, nunca nos triângulos que você vê. Os tamanhos no painel são em **milímetros**, qualquer que seja a unidade que o modelo mostra.

Abra-o pelo painel da direita: {{ui:Superfícies}} › {{ui:Abrir o painel Superfícies}}. Um modelo que já tem superfícies o abre sozinho.

## Como um comando funciona

1. Pressione um comando (por exemplo **Loft**). O painel informa o que ele ainda precisa: pontos, curvas, uma aresta de superfície ou uma extremidade de curva.
2. Selecione-os: clique neles na vista 3D, ou pressione **Escolher** (ou os botões de aresta e extremidade) ao lado de cada um na lista. Para uma aresta, clique perto dessa aresta da superfície.
3. Confira as opções (grau, tolerância, continuidade, …) e pressione **Criar**.

Curvas a partir de pontos recebem os pontos digitados, um por linha (`x, y, z` em mm), ou **Escolher pontos na vista**: cada clique usa o mesmo snap das ferramentas de desenho; pressione <kbd>Enter</kbd> ou clique duas vezes para terminar, <kbd>Esc</kbd> para parar.

## Curvas

- **Curva por pontos** passa por cada ponto. **Curva por pontos de controle** segue uma gaiola de pontos.
- **Inserir nó**, **Elevar grau** e **Reduzir grau** mudam como uma curva é descrita sem movê-la (reduzir é recusado quando a curva se moveria mais que a tolerância). **Refazer curva** lhe dá um novo número de pontos de controle e informa quanto ela se moveu.
- **Casar curva** faz a extremidade de uma curva encontrar a de outra com G0 (tocando), G1 (mesma direção) ou G2 (mesma curvatura também). **Mesclar curva** adiciona uma nova curva entre duas extremidades.
- **Unir curvas** e **Dividir curva**.
- **Curvas intermediárias** (0.12) cria um número de curvas entre duas curvas que você escolhe: digite **quantas** (1 a 500) e como os pontos são combinados. **Parâmetro** (o padrão) torna as duas curvas compatíveis sem alterar a forma e as mescla exatamente, então dois círculos geram círculos de tamanhos intermediários. **Comprimento de arco** emparelha os pontos na mesma fração do comprimento de cada curva e ajusta o resultado dentro da tolerância. **Reajustar** ajusta cada nova curva de novo com menos pontos de controle dentro da tolerância. Se as duas curvas correm em sentidos opostos, a segunda é girada, então não há torção. As novas curvas são adicionadas como curvas e as duas curvas escolhidas permanecem; a linha de resultado diz quantas foram criadas e o maior erro de ajuste.

## Superfícies

- **Loft** através de duas ou mais curvas, **Superfície regrada** entre duas, **Extrudar curva**, **Revolucionar curva**.
- **Varredura por um trilho** leva um perfil ao longo de um caminho sem torcê-lo; **Varredura por dois trilhos** mantém as extremidades do perfil nos dois trilhos. As varreduras são ajustadas: a linha de status diz quão próximo ficou da varredura verdadeira.
- **Superfície a partir de uma rede de curvas** passa por uma grade de curvas (as primeiras escolhas são os perfis, o restante as guias). **Remendo a partir de quatro arestas** preenche quatro curvas que se encontram nos cantos.
- **Casar superfície** faz uma aresta de superfície encontrar uma vizinha com G0, G1 ou G2; **Mesclar superfície** adiciona uma superfície entre duas arestas.
- **Deslocar superfície**, **Estender superfície** (a superfície continua como vinha), **Refazer superfície**, e nós e grau para superfícies.

## Verificando a qualidade

A tabela **Arestas compartilhadas** lista cada aresta que duas superfícies compartilham, com a folga (mm), o ângulo entre elas (°) e o salto de curvatura (1/mm), e se isso faz dela G0, G1 ou G2. Uma aresta pior do que você pediu também aparece em **Problemas** (o botão ⚠ na barra do aplicativo) com uma correção **Casar**.

**Mostrar como** › **Listras zebra** e **Curvatura (gaussiana)** vêm da superfície exata: listras que continuam sem quebra através de uma aresta significam G1; listras que também mantêm sua largura significam G2. A curvatura é azul onde a superfície é uma sela, vermelha onde é uma cúpula e branca onde é plana. **Pontos de controle** desenha as redes de controle.

G0–G2 são medidos em 33 pontos por aresta. **G3 e a qualidade "classe A" não são medidos** e não são afirmados.

## Aparar uma superfície

O grupo **Aparar** corta uma superfície sem alterar sua forma: a superfície mantém todos os seus pontos de controle, e apenas a parte dentro do contorno é mostrada, contada e gravada. **Aparar em um retângulo** e **Aparar com um círculo** trabalham em uma fração (0 a 1) da superfície em cada direção, então não precisam de escolha na vista; **Aparar por uma curva** recebe uma curva fechada que está sobre a superfície (ela é projetada na superfície, e recusada com uma mensagem quando está aberta ou a mais de uma tolerância de distância). Marque **Cortar um furo** para remover o interior do contorno; deixe desmarcado para manter só o interior. Uma superfície pode ter um contorno mantido e qualquer número de furos; um contorno que cruza outro é recusado. **Remover o aparo** mostra a superfície inteira de novo. As arestas cortadas seguem o contorno exatamente; o Desfazer do painel desfaz um aparo como qualquer outra etapa.

O STEP leva o aparo como os limites da face, e o IGES como uma superfície aparada (entidade 144); ambos o leem de volta.

## Sólidos e booleanas

O grupo **Sólidos** transforma superfícies em corpos fechados e as combina. Um sólido aqui é um conjunto de superfícies do próprio painel que juntas fecham um volume; suas faces permanecem superfícies NURBS exatas com seus aparos.

- **Sólido caixa**, **Sólido cilindro** e **Sólido esfera** criam um a partir de tamanhos digitados (em mm): uma caixa de seis faces planas, um cilindro de um lado redondo e duas extremidades planas aparadas no círculo, uma esfera de uma superfície revolucionada.
- **Sólido a partir de superfícies** agrupa superfícies que você criou. Escolha-as, ou não escolha nenhuma para usar todas as superfícies mostradas que ainda não estão em um sólido. Elas são costuradas dentro da tolerância: se não fecharem, nada muda e o painel diz quantas arestas permanecem abertas e quão próximas elas devem se encontrar.
- **União**, **Subtrair** (o segundo sólido é retirado do primeiro) e **Interseção** (somente o que ambos compartilham) recebem dois sólidos: clique em uma face de cada na vista, ou pressione **Escolher** na lista **Sólidos**. Marque **Manter os dois sólidos** para deixá-los ao lado do resultado.

Uma booleana mantém cada face em sua própria superfície exata e a corta com novos contornos de aparo ao longo da interseção. A linha de resultado dá os números medidos: quanto os pontos do motor de sólidos tiveram que se mover para ficar sobre as superfícies exatas (nunca mais que a tolerância), quão próximos os pontos de interseção estão das duas superfícies (geralmente alguns milionésimos de milímetro), o volume, e se as novas faces fecham de novo quando são costuradas outra vez a partir de suas superfícies exatas. Volumes são medidos em triângulos dentro da tolerância (0.05 mm, a menos que você defina outra), então o volume de uma esfera ou cilindro sai um pouco abaixo do exato: uma tolerância menor se aproxima mais. Uma booleana que não pode ser feita de forma limpa (os sólidos não têm nada em comum, um contorno cruzaria a si mesmo) é recusada com uma mensagem e nada muda. Uma booleana é uma etapa do **Desfazer** do painel.

Na lista **Sólidos**, **Desagrupar** mantém as faces como superfícies simples; a lixeira remove o sólido e suas faces.

**Adicionar ao modelo** (na lista **Sólidos**) coloca uma cópia do sólido no modelo como um grupo fechado, com suas faces como triângulos dentro de 0.05 mm, em uma etapa do Desfazer do modelo. Ele então funciona com a **União**, **Subtrair** e **Interseção** do próprio modelo, com empurrar/puxar e a verificação para impressão 3D; o sólido exato permanece no painel.

## Arredondamentos e espessamento

**Arredondamento entre faces** arredonda a aresta onde duas faces de um mesmo sólido se encontram: escolha as duas faces (na vista, ou com **Escolher** na lista), digite o **raio** e, para um raio que muda ao longo da aresta, o **raio no fim** (0 mantém um único raio). Uma esfera desse raio é rolada ao longo da aresta tocando as duas faces; o arredondamento é o arco circular exato que ela deixa em cada ponto, unido em uma única superfície, e as duas faces são aparadas onde a esfera as toca. Uma aresta externa perde material, um canto interno ganha. A linha de resultado dá o que foi medido: quão distante a superfície do arredondamento está da esfera rolante entre os pontos a partir dos quais foi construída (pontos são adicionados até ficar dentro de um quarto da tolerância), o maior ângulo entre o arredondamento e cada face ao longo das linhas de contato, e os mesmos números de uma União. Um raio que não cabe (a esfera sairia de uma face, ou uma face curva mais apertado que o raio) é recusado, citando a face, e nada muda.

**Arredondar várias arestas** arredonda muitas arestas em uma etapa: escolha as duas faces da primeira aresta, depois as duas faces da seguinte, e assim por diante (uma face pode estar em vários pares, por exemplo a face superior de uma caixa em quatro deles); todas as arestas recebem o raio que você digitar. Cada arredondamento é calculado sobre o sólido como estava, depois são cortados um após o outro, então a ordem não importa. Onde duas arestas arredondadas se encontram em um canto cujas outras arestas continuam vivas, os dois arredondamentos se encontram ao longo da curva de interseção (uma dobra). Onde três arestas externas arredondadas de três faces planas perpendiculares entre si se encontram com um raio, o canto é um **remendo de esfera** tangente aos três arredondamentos (desmarque **Cantos** para obter o canto com dobra); uma aresta deve ter pelo menos o dobro do raio de comprimento onde as duas extremidades são esses cantos. A linha de resultado diz quantas arestas foram arredondadas e como os cantos ficaram. Arestas internas também podem ser arredondadas juntas, mas um resultado que não fecha de novo só é informado (a linha diz isso), então confira.

**Engrossar em um sólido** dá a uma superfície uma espessura: escolha-a, digite a **espessura** e marque **Outro lado** para crescê-la para o outro lado. A face deslocada é ajustada à superfície e medida contra ela (a linha de resultado dá a maior diferença em relação à espessura); as paredes seguem cada aresta e cada contorno de aparo. Se a superfície curva mais apertado que a espessura naquele lado, ou outra parte dela fica mais perto que a espessura, a operação é recusada, citando a superfície e o lugar, e nada muda.

## Desfazer, o arquivo, STEP e IGES

O painel tem seu próprio **Desfazer** e **Refazer** (uma etapa por comando). As superfícies são salvas no arquivo `.modelcraft` junto com o modelo; elas não fazem parte do desfazer próprio do modelo, assim como os materiais do arquivo.

**STEP…** (AP242) e **IGES…** salvam as curvas e superfícies exatamente como estão (curvas e superfícies B-spline, nada convertido em triângulos). Cada superfície é sua própria face, com seu aparo; um sólido é gravado como uma única casca fechada, cada aresta compartilhada por suas duas faces, como os outros programas CAD esperam (a linha de status diz quantos sólidos saíram assim). No IGES, o mesmo sólido é um B-rep de sólido manifold único (entidade 186 sobre a casca fechada 514, faces 510, laços 508, uma lista de arestas 504 e uma lista de vértices 502); um sólido cujas faces não se emparelham aresta por aresta é gravado como faces separadas, e a linha informa isso. **Importar…** lê de volta um sólido desse tipo como sólido, a partir de STEP e de IGES. Ele lê curvas e superfícies gravadas assim, e conjuntos de remendos `.ccnurbs`; sólidos STEP de outros programas abrem com Arquivo › Importar como malhas.

## Superfícies a partir de um escaneamento (engenharia reversa)

Selecione a malha escaneada no modelo (nada selecionado significa tudo o que está mostrado), abra **Superfícies** e, no grupo **Escaneamento**, escolha **Ajustar superfícies ao escaneamento**. A ferramenta procura **planos**, **cilindros**, **esferas** e **cones** (as superfícies exatas de que é feita uma peça usinada; cada linha mostra o raio ou o meio-ângulo que encontrou), encontra **arredondamentos** (arestas e cantos arredondados: um pequeno cilindro ou esfera que corre tangente a duas ou mais outras faces, mostrado com seu raio e as faces que une), **arredondamentos de aro** (um toro: a aresta arredondada onde uma face plana encontra um cilindro ou cone, mostrada com seu raio e seu raio de anel) e **arredondamentos variáveis** (uma aresta arredondada cujo raio muda ao longo dela, mostrada com o raio em cada extremidade), ajusta **um remendo de forma livre** a uma peça suave e levemente curva, e corta cada face até o contorno da parte do escaneamento de onde veio, de modo que furos e cantos permanecem. Opções: a **tolerância** (a que distância, em mm, um ponto do escaneamento pode estar de um plano ou cilindro e ainda pertencer a ele, e o alvo para um remendo de forma livre), a **menor peça** (uma fração da área da superfície) e as **mais faces**. O mesmo escaneamento e as mesmas opções sempre dão as mesmas faces.

O resultado é uma tabela, uma linha por face: seu tipo, de quantos triângulos veio e o erro **medido do escaneamento até a face** (rms, o maior, e a fração de pontos dentro da tolerância). Os pontos medidos são os vértices do escaneamento e o meio de cada triângulo. O erro não é medido no sentido contrário (face até o escaneamento), então uma face que se estende além do escaneamento não apareceria. A nota abaixo da tabela também diz quanta área era pequena demais para ajustar. Na vista, os pontos do escaneamento são coloridos pelo seu **mapa de desvio**: azul sobre a face, verde a meio caminho da tolerância, vermelho na tolerância ou acima (desmarque **Mostrar o mapa de desvio** para ocultá-lo). Peças que se dobram sobre si mesmas (um tubo fechado ajustado com remendos de forma livre, por exemplo) são listadas como não ajustadas, nunca forçadas em uma única superfície.

**Costurar as superfícies em um sólido** costura cada superfície mostrada que não está em um sólido em um único sólido fechado. As faces do escaneamento só se encontram dentro do próprio erro do escaneamento, então ela tenta a menor distância de união que fecha (nunca mais que a **distância de costura** que você definir) e recusa com uma mensagem quando as faces não fecham. Ela nunca cobre uma lacuna. Uma caixa com arestas arredondadas se costura quando seus arredondamentos foram encontrados como faces próprias; a distância de união que fechou aparece no resultado. O sólido então funciona com União, Subtrair, Interseção e **Adicionar ao modelo**.

O que ela não faz: um **arredondamento de aro** (um toro) só é procurado em torno do eixo de um cilindro ou cone já encontrado, e um **arredondamento variável** só ao longo de uma aresta bastante reta (suas seções são cortadas em ângulo reto em uma direção); em outros casos eles saem como remendos de forma livre quando suficientemente suaves, e são deixados de fora caso contrário; esferas, cones e arredondamentos são encontrados por amostragem aleatória, então um muito pequeno (poucos triângulos) pode passar despercebido; o mapa de desvio mostra a distância do escaneamento até as faces, não o contrário; escaneamentos muito grandes (acima de 300.000 triângulos) são recusados aqui. Faces de um cilindro de volta completa são cortadas em torno de furos, com a costura colocada onde não há furo. Confira cada face contra o seu escaneamento antes de confiar nela.

## Superfícies a partir de uma gaiola SubD

Selecione um objeto de malha feito de quadriláteros (por exemplo **Adicionar › Grade** na área de trabalho Malha, moldado como quiser), abra **Superfícies** e, no grupo **Gaiola SubD**, escolha **Gaiola SubD para superfícies exatas**. A malha é lida como uma gaiola de subdivisão: cada quadrilátero cujos quatro cantos têm cada um quatro arestas, com seus vizinhos em volta, torna-se uma superfície B-spline bicúbica que é exatamente a superfície suave (Catmull–Clark) da gaiola ali, não uma aproximação, e as superfícies vizinhas se encontram suavemente. A linha de resultado diz quantos quadriláteros viraram superfícies e por que os outros não: quadriláteros na borda da malha, quadriláteros que tocam um canto com três, cinco ou mais arestas, e quadriláteros cujos vizinhos não fecham. A malha base é usada, não o resultado de seus modificadores. As superfícies são superfícies comuns do painel: confira-as, apare-as, e **Exportar › STEP** ou **IGES** as grava exatamente.

## Ainda não implementado

Arredondar arestas que se encontram em um canto de faces curvas ou com raios diferentes (uma mistura de vértice), um arredondamento entre faces que não se encontram, um arredondamento interno que termina em uma face inclinada ou curva, e booleanas e arredondamentos calculados nas superfícies sem triângulos (aqui o motor de sólidos trabalha com triângulos dentro da tolerância, e cada ponto é então devolvido às superfícies exatas).
