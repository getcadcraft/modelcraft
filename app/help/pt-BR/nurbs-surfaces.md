---
title: Superfícies livres (NURBS)
summary: Curvas e superfícies suaves para cascos de produtos, carrocerias e cascos de barcos — loft, varredura, redes de curvas, remendos de quatro arestas, mesclagens, aparos — com continuidade G0, G1 e G2 medida sobre as superfícies exatas, sólidos com união, subtração e interseção, vistas de zebra e de curvatura, faces ajustadas a um escaneamento com o erro medido, e arquivos STEP ou IGES.
keywords: tween, intermediária, curvas entre duas curvas, nurbs, escaneamento, engenharia reversa, ajustar, malha para superfície, nuvem de pontos, stl, aparar, aparado, furo, cortar, sólido, sólidos, booleana, união, subtração, interseção, diferença, costurar, fechado, livre, forma livre, superfície, superfícies, b-spline, bspline, curva, spline, loft, varredura, trilho, rede, coons, remendo, mesclar, continuidade, g0, g1, g2, tangente, curvatura, zebra, pontos de controle, nós, grau, step, iges, classe A, isocurva, isoparamétrica, curva sobre superfície, extrair curva, u, v
from: 035f16db
---

O painel **Superfícies** faz curvas e superfícies suaves do tipo usado em cascos de produtos, carrocerias de carros e cascos de barcos: NURBS, a mesma matemática de outros modeladores de superfície. Tudo é medido sobre as superfícies exatas, nunca sobre os triângulos que você vê. Os tamanhos no painel estão em **milímetros**, qualquer que seja a unidade que o modelo mostra.

Abra-o pelo painel direito: {{ui:Superfícies}} › {{ui:Abrir o painel Superfícies}}. Um modelo que já tenha superfícies o abre sozinho.

## Como um comando funciona

1. Pressione um comando (por exemplo **Loft**). O painel diz o que ele ainda precisa: pontos, curvas, uma aresta de superfície ou uma extremidade de curva.
2. Escolha-os: clique neles na vista 3D, ou pressione **Escolher** (ou os botões de aresta e de extremidade) ao lado de cada um na lista. Para uma aresta, clique perto dessa aresta da superfície.
3. Confira as opções (grau, tolerância, continuidade, …) e pressione **Criar**.

Curvas a partir de pontos recebem os pontos digitados, um por linha (`x, y, z` em mm), ou **Escolher pontos na vista**: cada clique usa o mesmo encaixe das ferramentas de desenho; pressione <kbd>Enter</kbd> ou dê um duplo clique para terminar, <kbd>Esc</kbd> para parar.

## Curvas

- **Curva por pontos** passa por cada ponto. **Curva por pontos de controle** segue uma gaiola de pontos.
- **Inserir nó**, **Elevar grau** e **Reduzir grau** mudam como uma curva é descrita sem movê-la (reduzir recusa quando a curva se moveria mais do que a tolerância). **Reconstruir curva** lhe dá um novo número de pontos de controle e informa quanto ela se moveu.
- **Igualar curva** faz uma extremidade de uma curva encontrar outra com G0 (tocando), G1 (mesma direção) ou G2 (mesma curvatura também). **Mesclar curva** adiciona uma curva nova entre duas extremidades.
- **Unir curvas** e **Dividir curva**.
- **Interpolar curvas** (0.12) cria um número de curvas entre duas curvas que você escolhe: digite **quantas** (1 a 500) e como os pontos são pareados. **Parâmetro** (o padrão) torna as duas curvas compatíveis sem mudar a forma delas e as mistura exatamente, então dois círculos dão círculos com os tamanhos intermediários. **Comprimento de arco** pareia os pontos na mesma parte do comprimento de cada curva e ajusta o resultado dentro da tolerância. **Reajustar** ajusta cada curva nova de novo com menos pontos de controle, dentro da tolerância. Se as duas curvas correm em sentidos opostos, a segunda é virada, então não há torção. As curvas novas são adicionadas como curvas e as duas curvas escolhidas permanecem; a linha de resultado diz quantas foram criadas e o maior erro de ajuste.

## Superfícies

- **Loft** através de duas ou mais curvas, **Superfície reglada** entre duas, **Extrudar curva**, **Revolver curva**.
- **Varredura em um trilho** leva um perfil ao longo de um caminho sem torcê-lo; **Varredura em dois trilhos** mantém as extremidades do perfil nos dois trilhos. As varreduras são ajustadas: a linha de status diz quão perto ela ficou da varredura verdadeira.
- **Superfície de rede de curvas** passa por uma grade de curvas (as primeiras escolhas são os perfis, as demais as guias). **Remendo de quatro arestas** preenche quatro curvas que se encontram em seus cantos.
- **Igualar superfície** faz uma aresta de superfície encontrar uma vizinha com G0, G1 ou G2; **Mesclar superfície** adiciona uma superfície entre duas arestas.
- **Superfície deslocada**, **Estender superfície** (a superfície continua como estava indo), **Reconstruir superfície**, e nós e grau para superfícies.

## Verificando a qualidade

A tabela **Arestas compartilhadas** lista cada aresta que duas superfícies compartilham, com a folga (mm), o ângulo entre elas (°) e o salto de curvatura (1/mm), e se isso faz dela G0, G1 ou G2. Uma aresta pior do que você pediu também aparece em **Problemas** (o botão ⚠ na barra de aplicativo) com uma correção **Igualar**.

**Mostrar como** › **Listras de zebra** e **Curvatura (Gaussiana)** vêm da superfície exata: listras que seguem sem interrupção através de uma aresta significam G1; listras que também mantêm a sua largura significam G2. A curvatura é azul onde a superfície é uma sela, vermelha onde é uma cúpula e branca onde é plana. **Pontos de controle** desenha as redes de controle.

G0–G2 são medidas em 33 pontos por aresta. **G3 e a qualidade "classe A" não são medidas** e não são afirmadas.

### Pente de curvatura e isocurvas

Duas caixas de seleção ficam ao lado de **Mostrar como**.

- **Pente de curvatura** desenha um pente em cada curva e nas quatro arestas de cada superfície: em 65 pontos ao longo da curva, um dente apontando para longe do centro da curvatura, do tamanho da curvatura ali. Uma única escala serve a todos os pentes, escolhida para que o dente mais longo seja um décimo da curva mais longa, para que você possa comparar curvas entre si; uma linha une as pontas dos dentes. Sob a caixa de seleção, o painel imprime a maior curvatura (1/mm) e o raio que ela significa (mm). Uma curva reta não tem dentes. Os números vêm da curva exata, não das linhas desenhadas.
- **Isocurvas** desenha 4, 8, 16 ou 32 linhas em cada direção em cada superfície visível (linhas de u constante e de v constante, igualmente espaçadas nos próprios parâmetros da superfície). Elas mostram como a superfície está disposta e onde ela é densa ou esticada.

Ambas mudam apenas a forma de ver; não são salvas no arquivo. Itens ocultos não mostram nenhuma delas.

### Inverter normal

**Inverter normal** (no grupo Superfícies) vira uma superfície do avesso: a mesma forma, com o lado que estava voltado para você agora sendo o de trás. Escolha a superfície e pressione Executar. Um aparo segue a superfície. Uma face de um sólido não é virada (as faces de um sólido sempre apontam para fora dele), e o painel informa isso. Desfazer devolve o primeiro lado.

### Extrair uma isocurva

**Isocurva** (no grupo Superfícies) mantém a curva de uma superfície em um lugar que você digita, como uma curva própria. Use-a como trilho ou seção para outro comando, ou para medir ao longo da superfície. Escolha a superfície, escolha as opções e pressione Executar.

- **Direção**: **Ao longo de u** dá uma curva que corre na direção u, **Ao longo de v** uma que corre na direção v, **Ambas** faz os dois conjuntos.
- **Onde (0 a 1)**: a fração da faixa própria da superfície na outra direção (0.5 é na metade). É usado quando **Quantas** é 1; fora de 0 a 1 é recusado com uma mensagem, e nada é criado.
- **Quantas** (1 a 64): com mais de uma, as curvas são espalhadas igualmente. **Incluir as arestas** ligado coloca a primeira e a última nas duas arestas; desligado deixa as arestas de fora.

As curvas são exatas (nenhum ponto é ajustado) e cada uma é uma curva livre na lista: todo comando de curva a aceita. A curva não segue a superfície se ela mudar depois. Em uma superfície aparada, a curva corre sobre a superfície inteira sob o aparo, e o painel informa isso. Uma face de um sólido é permitida; o sólido não muda. Desfazer remove todas as curvas de uma execução.

Não implementado: uma curva presa à superfície, um clique sobre a superfície para dizer onde, isocurvas em um esboço do PartCraft, uma curva cortada ao aparo.

## Aparar uma superfície

O grupo **Aparar** corta uma superfície sem mudar a sua forma: a superfície mantém todos os seus pontos de controle, e só a parte dentro do contorno é mostrada, contada e gravada. **Aparar em um retângulo** e **Aparar com um círculo** trabalham sobre uma fração (0 a 1) da superfície em cada direção, então não precisam de escolha na vista; **Aparar por uma curva** recebe uma curva fechada que fica sobre a superfície (ela é projetada na superfície, e recusada com palavras se estiver aberta ou a mais da tolerância de distância). Marque **Cortar um furo** para remover o interior do contorno; deixe desmarcado para manter só o interior. Uma superfície pode ter um contorno mantido e qualquer número de furos; um contorno que cruza outro é recusado. **Remover o aparo** mostra a superfície inteira de novo. As arestas cortadas seguem o contorno exatamente; o Desfazer do painel desfaz um aparo como qualquer outra etapa.

No STEP, o aparo é guardado como os limites da face, e no IGES como uma superfície aparada (entidade 144); ambos o leem de volta.

## Sólidos e booleanas

O grupo **Sólidos** transforma superfícies em corpos fechados e os combina. Um sólido aqui é um conjunto das superfícies do próprio painel que, juntas, fecham um volume; suas faces continuam sendo superfícies NURBS exatas com os seus aparos.

- **Sólido caixa**, **Sólido cilindro** e **Sólido esfera** criam um a partir de tamanhos digitados (em mm): uma caixa de seis faces planas, um cilindro de lado redondo e duas tampas planas aparadas no círculo, uma esfera de uma superfície revolvida.
- **Sólido a partir de superfícies** agrupa superfícies que você fez. Escolha-as, ou não escolha nenhuma para usar todas as superfícies visíveis que ainda não estão em um sólido. Elas são costuradas dentro da tolerância: se não fecharem, nada muda e o painel diz quantas arestas ficam abertas e quão próximas elas precisam estar.
- **União**, **Subtração** (o segundo sólido é retirado do primeiro) e **Interseção** (só o que ambos compartilham) usam dois sólidos: clique em uma face de cada um na vista, ou pressione **Escolher** na lista **Sólidos**. Marque **Manter os dois sólidos** para deixá-los ao lado do resultado.

Uma booleana mantém cada face na sua própria superfície exata e a corta com novos contornos de aparo ao longo da interseção. A linha de resultado dá os números medidos: quanto os pontos do motor de sólidos tiveram de se mover para ficar sobre as superfícies exatas (nunca mais que a tolerância), quão próximos os pontos de interseção estão das duas superfícies (normalmente alguns milionésimos de milímetro), o volume, e se as novas faces fecham de novo quando são costuradas outra vez a partir das suas superfícies exatas. Volumes são medidos sobre triângulos dentro da tolerância (0.05 mm, a não ser que você defina outra), então o volume de uma esfera ou de um cilindro sai um pouco abaixo do exato: uma tolerância menor chega mais perto. Uma booleana que não pode ser feita de forma limpa (os sólidos não compartilham nada, um contorno se cruzaria) é recusada com palavras e não muda nada. Uma booleana é uma etapa do **Desfazer** do painel.

Na lista **Sólidos**, **Desagrupar** mantém as faces como superfícies simples; a lixeira remove o sólido e as suas faces.

**Adicionar ao modelo** (na lista **Sólidos**) põe uma cópia do sólido no modelo como um grupo fechado, com as faces como triângulos dentro de 0.05 mm, em uma etapa do Desfazer do modelo. Depois disso ele funciona com a própria **União**, **Subtração** e **Interseção** do modelo, empurrar/puxar e a verificação de impressão 3D; o sólido exato permanece no painel.

## Filetes e espessamento

**Filete entre faces** arredonda a aresta onde duas faces de um mesmo sólido se encontram: escolha as duas faces (na vista, ou com **Escolher** na lista), digite o **raio** e, para um raio que muda ao longo da aresta, o **raio na extremidade** (0 mantém um único raio). Uma bola desse raio é rolada ao longo da aresta tocando as duas faces; o filete é o arco circular exato que ela deixa em cada ponto, unido em uma única superfície, e as duas faces são aparadas onde a bola as toca. Uma aresta externa perde material; um canto interno ganha. A linha de resultado dá o que foi medido: quão distante a superfície do filete fica da bola rolante entre os pontos a partir dos quais foi construída (pontos são acrescentados até ficar dentro de um quarto da tolerância), o maior ângulo entre o filete e cada face ao longo das linhas de toque, e os mesmos números de uma União. Um raio que não cabe (a bola sairia de uma face, ou uma face curva mais fechada que o raio) é recusado, com o nome da face, e nada muda.

**Filete em várias arestas** arredonda muitas arestas em uma única etapa: escolha as duas faces da primeira aresta, depois as duas faces da próxima, e assim por diante (uma face pode estar em vários pares, por exemplo a face de cima de uma caixa em quatro deles); todas as arestas recebem o raio que você digitar. Cada arredondamento é calculado sobre o sólido como estava, depois eles são cortados um após o outro, então a ordem não importa. Onde duas arestas arredondadas se encontram em um canto cujas outras arestas permanecem vivas, os dois filetes se encontram ao longo da sua curva de interseção (um vinco). Onde três arestas externas arredondadas de três faces planas em esquadro se encontram com um raio, o canto é um **remendo esférico** tangente aos três filetes (desmarque **Cantos** para obter o canto vincado); uma aresta precisa ter pelo menos o dobro do raio de comprimento onde as duas extremidades são esses cantos. A linha de resultado diz quantas arestas foram arredondadas e como saíram os cantos. Arestas internas também podem ser arredondadas juntas, mas um resultado que não fecha de novo só é relatado (a linha diz isso), então confira.

**Espessar em um sólido** dá a uma superfície uma espessura: escolha-a, digite a **espessura** e marque **Outro lado** para crescê-la para o outro lado. A face deslocada é ajustada à superfície e medida contra ela (a linha de resultado dá a maior diferença em relação à espessura); as paredes seguem cada aresta e cada contorno de aparo. Se a superfície se curvar mais fechada que a espessura naquele lado, ou se outra parte dela ficar mais perto que a espessura, é recusado, com o nome da superfície e o lugar, e nada muda.

## Desfazer, arquivo, STEP e IGES

O painel tem o seu próprio **Desfazer** e **Refazer** (uma etapa por comando). As superfícies são salvas no arquivo `.modelcraft` junto com o modelo; não fazem parte do desfazer próprio do modelo, assim como os materiais do arquivo.

**STEP…** (AP242) e **IGES…** salvam as curvas e superfícies exatamente como são (curvas e superfícies B-spline, nada transformado em triângulos). Cada superfície é a sua própria face, com o seu aparo; um sólido é gravado como uma casca fechada, cada aresta compartilhada pelas suas duas faces, como esperam os outros programas CAD (a linha de status diz quantos sólidos saíram assim). No IGES, o mesmo sólido é um sólido B-rep manifold (entidade 186 sobre a casca fechada 514, faces 510, laços 508, uma lista de arestas 504 e uma lista de vértices 502); um sólido cujas faces não se emparelham aresta a aresta é gravado como faces separadas, e a linha diz isso. **Importar…** lê de volta um sólido desses como sólido, do STEP e do IGES. Ele lê curvas e superfícies gravadas dessa forma, e conjuntos de remendos `.ccnurbs`; sólidos STEP de outros programas são abertos com Arquivo › Importar como malhas.

## Superfícies a partir de um escaneamento (engenharia reversa)

Selecione a malha escaneada no modelo (nada selecionado significa tudo o que está visível), abra **Superfícies** e, no grupo **Escaneamento**, escolha **Ajustar superfícies ao escaneamento**. A ferramenta procura **planos**, **cilindros**, **esferas** e **cones** (as superfícies exatas de que uma peça usinada é feita; cada linha mostra o raio ou o meio-ângulo que encontrou), encontra **filetes** (arestas e cantos arredondados: um pequeno cilindro ou esfera que corre tangente a duas ou mais outras faces, mostrado com o seu raio e as faces que une), **filetes de borda** (um toro: a aresta arredondada onde uma face plana encontra um cilindro ou cone, mostrado com o seu raio e o raio do anel), e **filetes variáveis** (uma aresta arredondada cujo raio muda ao longo dela, mostrada com o raio em cada extremidade), ajusta **um remendo de forma livre** a um pedaço suave e levemente curvo, e corta cada face até o contorno da parte do escaneamento de onde ela veio, para que furos e cantos sejam mantidos. Opções: a **tolerância** (quão longe, em mm, um ponto do escaneamento pode estar de um plano ou cilindro e ainda pertencer a ele, e o alvo para um remendo de forma livre), a **menor peça** (uma fração da área da superfície) e as **mais faces**. O mesmo escaneamento e as mesmas opções sempre dão as mesmas faces.

O resultado é uma tabela, uma linha por face: o seu tipo, quantos triângulos deram origem a ela, e o erro **medido do escaneamento até a face** (rms, o maior, e a parcela de pontos dentro da tolerância). Os pontos medidos são os vértices do escaneamento e o meio de cada triângulo. O erro não é medido no sentido inverso (face até o escaneamento), então uma face que se estende além do escaneamento não apareceria. A nota sob a tabela também diz quanta área era pequena demais para ser ajustada. Na vista, os pontos do escaneamento são coloridos pelo seu **mapa de desvio**: azul sobre a face, verde na metade da tolerância, vermelho na tolerância ou mais (desmarque **Mostrar o mapa de desvio** para ocultá-lo). Pedaços que se dobram sobre si mesmos (um tubo fechado ajustado com remendos de forma livre, por exemplo) são listados como não ajustados, nunca forçados a uma única superfície.

**Costurar as superfícies em um sólido** costura cada superfície visível que não está em um sólido em um único sólido fechado. Pontos de escaneamento se encontram apenas dentro do próprio erro do escaneamento, então ela tenta a menor distância de junção que fecha (nunca mais que a **distância de costura** que você definir) e recusa com palavras quando as faces não fecham. Ela nunca remenda uma falha. Uma caixa com arestas arredondadas é costurada quando os seus filetes foram encontrados como faces próprias; a distância de junção que fechou aparece no resultado. O sólido então funciona com União, Subtração, Interseção e **Adicionar ao modelo**.

O que não faz: um **filete de borda** (um toro) é procurado só em torno do eixo de um cilindro ou cone já encontrado, e um **filete variável** só ao longo de uma aresta bastante reta (as suas seções são cortadas em esquadro com uma direção); em outros lugares, saem como remendos de forma livre quando suficientemente suaves, e são deixados de fora quando não. Esferas, cones e filetes são encontrados por amostragem aleatória, então um muito pequeno (poucos triângulos) pode passar despercebido; o mapa de desvio mostra a distância do escaneamento até as faces, não o contrário; escaneamentos muito grandes (mais de 300.000 triângulos) são recusados aqui. Faces de um cilindro de volta completa são cortadas em torno de furos, com a costura colocada onde não há furo. Confira cada face contra o seu escaneamento antes de confiar nela.

## Superfícies a partir de uma gaiola SubD

Selecione um objeto de malha feito de quads (por exemplo **Adicionar › Grade** na área de trabalho Malha, moldado como quiser), abra **Superfícies** e, no grupo **Gaiola SubD**, escolha **Gaiola SubD para superfícies exatas**. A malha é lida como uma gaiola de subdivisão: cada quad cujos quatro cantos têm quatro arestas cada, com os vizinhos em volta, vira uma superfície B-spline bicúbica que é exatamente a superfície suave (Catmull-Clark) da gaiola ali, não uma aproximação, e superfícies vizinhas se encontram suavemente. A linha de resultado diz quantos quads viraram superfícies e por que os outros não: quads na borda da malha, quads que tocam um canto com três, cinco ou mais arestas, e quads cujos vizinhos não fecham. A malha-base é usada, não o resultado dos seus modificadores. As superfícies são superfícies comuns do painel: confira-as, apare-as, e **Exportar › STEP** ou **IGES** as grava exatamente.

## Não implementado

Arredondar arestas que se encontram em um canto de faces curvas ou com raios diferentes (uma mesclagem de vértice), um filete entre faces que não se encontram, um filete interno que termina em uma face inclinada ou curva, e booleanas e filetes calculados sobre as superfícies sem triângulos (aqui o motor de sólidos trabalha sobre triângulos dentro da tolerância, e cada ponto é então recolocado sobre as superfícies exatas).
