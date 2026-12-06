---
title: Formatos de arquivo em detalhe
summary: Exatamente o que cada formato que o ModelCraft abre, importa e exporta mantém, converte e deixa de fora.
keywords: formatos, tipos de arquivo, modelcraft, json, 3dm, nurbs, skp, collada, dae, obj, mtl, gltf, glb, stl, step, stp, ap214, ap242, ply, alembic, abc, cache, fbx, 3mf, ifc, dwg, dxf, unidades, eixos, y para cima, z para cima, milímetros, limites
from: e2c4a69a
---

O modelo do ModelCraft está em metros com Z (azul) para cima. Todo formato abaixo é convertido de ou para esse sistema.

## ModelCraft (.modelcraft)

| O quê | Detalhes |
|---|---|
| Abrir | {{ui:Abrir}} ({{key:Mod+O}}) ou soltar na vista. Arquivos que terminam em `.json` também são aceitos |
| Salvar | {{ui:Salvar}} ({{key:Mod+S}}), como um download |
| Mantém | Tudo: geometria, faces e as suas cores, materiais e texturas importadas, lâmpadas, arestas suaves, grupos, componentes, nomes, linhas-guia, cenas, as unidades e a última câmera e estilo |
| Deixa de fora | O histórico de desfazer |
| Limite | 200 MB |

Um arquivo salvo por um ModelCraft mais novo que o seu é recusado: "Este modelo foi salvo por um ModelCraft mais novo (versão do arquivo …). Atualize o ModelCraft para abri-lo." Um arquivo que não é um modelo do ModelCraft diz "Este arquivo não é um modelo do ModelCraft (não é JSON)." ou "Este não é um arquivo do ModelCraft que possamos abrir: …".

## USD (.usd, .usda, .usdc, .usdz)

Abrir, importar, e {{ui:Salvar como}} ou {{ui:Exportar}} › {{ui:USD (.usda, .usdc, .usdz)…}}. Um arquivo USD que o ModelCraft salvou abre de novo sem nada perdido; arquivos USD de outros programas abrem como malhas, grupos, componentes, lâmpadas e câmeras. Veja [Salvar, abrir e exportar USD](topic:usd).

## Collada (.dae)

Importar e exportar. O melhor formato para trocar modelos com outros modeladores 3D.

- **Exportação:** Collada 1.4.1, Z para cima, metros. Uma geometria por definição de grupo ou componente; os componentes são gravados uma vez e colocados por referência, então permanecem compartilhados. Faces com furos ou contornos côncavos são divididas em triângulos. As cores viram materiais. Arestas soltas são gravadas como linhas. Nomes que não são válidos no formato são ajustados, e o nome exato é mantido ao lado.
- **Importação:** triângulos, polígonos (com furos), leques e tiras de triângulos viram faces; linhas viram arestas. As transformações dos nós, o eixo para cima do arquivo e a sua unidade são aplicados. Um nó colocado em vários lugares, ou uma geometria usada por vários nós, entra como componente; os demais nós entram como grupos. As cores difusas do material viram cores das faces.
- **Não importado:** texturas, skins e morphs, câmeras, luzes, alguns tipos de transformação (look-at e skew) e referências a outros arquivos. A barra de status os conta.
- **Perdido na exportação:** quais arestas são suaves. **Na importação,** superfícies trianguladas continuam triângulos, com as diagonais suavizadas para que áreas planas ainda sejam lidas como uma única superfície.

## OBJ (.obj, .mtl)

Importar e exportar.

- **Importação:** solte o `.obj` junto com o seu `.mtl` e as imagens de textura (ou importe só o `.obj`: ele entra sem materiais, e a barra de status cita o `.mtl` que ele queria). Lido em metros, com Y para cima. Cada objeto (`o`, senão `g`) vira uma [malha](topic:meshes), com as suas faces mantidas como estão (quads continuam quads). Coordenadas de textura, normais e cores por vértice são mantidas. A imagem de cor de um material (`map_Kd`, PNG, JPEG ou WebP) entra como textura, com as suas opções de escala e deslocamento; caso contrário, a sua cor (`Kd`). Arestas onde as normais do arquivo se quebram são rígidas; sem normais, os grupos de suavização do arquivo decidem. Outros mapas (relevo, normal), pontos, linhas e curvas são contados e deixados de fora. OBJ não tem unidade, então um modelo feito em milímetros ou polegadas chega no tamanho errado: escale-o depois da importação (veja [Girar e escalar](topic:rotate-scale#fix-an-import-that-came-in-the-wrong-size)).
- **Exportação:** metros, Y para cima, coordenadas do mundo. Um objeto por colocação de grupo; componentes são escritos por completo em cada colocação. As malhas mantêm as próprias faces, coordenadas de textura e normais; faces unidas por [arestas suaves](topic:soften) recebem uma normal por canto. Quando o modelo tem cores, um `.mtl` é baixado ao lado do `.obj`. Quando tem texturas importadas, o `.obj`, o `.mtl` e as imagens são baixados juntos em um único `.zip`.
- **Limite:** 2 milhões de vértices ou faces; 64 MB de texto.

## glTF (.glb, .gltf)

Importar e exportar, glTF 2.0.

- **Importação:** um `.glb`, ou um `.gltf` junto com os seus arquivos `.bin` e de textura: solte-os na vista todos de uma vez (ou escolha o `.glb`). Um `.gltf` dado sozinho informa qual arquivo ele precisa: "Este arquivo .gltf precisa de "…": abra a versão .glb, ou solte o .gltf junto com os seus arquivos."
  - **Malhas** entram como [malhas](topic:meshes), uma por malha do arquivo, com as normais, coordenadas de textura e cores por vértice do arquivo mantidas. Arestas onde as normais do arquivo se quebram são rígidas; o resto é suave. Uma malha usada em vários lugares continua compartilhada.
  - **Nós** viram grupos, com o nome que têm no arquivo. Malhas instanciadas (EXT_mesh_gpu_instancing) entram como uma malha colocada muitas vezes.
  - **Materiais:** uma textura de cor base (PNG, JPEG ou WebP) entra como textura, posicionada pelas coordenadas de textura do arquivo (com qualquer transformação de textura), e é mantida ao salvar; caso contrário, a cor base. Metal, rugosidade, mapas de normal, vidro, verniz, brilho de tecido e as demais extensões de material são lidos, mas ainda não mantidos: a barra de status informa isso.
  - **Luzes** (KHR_lights_punctual): luzes pontuais e spot viram [lâmpadas](topic:lights). Luzes direcionais são contadas: o sol ilumina o modelo.
  - **Câmeras** viram [cenas](topic:scenes).
  - **Personagens com esqueleto** entram em pose de repouso, como o arquivo os deixa; os seus ossos e animações, e os morph targets, são contados e ainda não são mantidos.
  - **Arquivos comprimidos** (Draco, meshopt) e dados quantizados são lidos. Os decodificadores são carregados apenas para um arquivo que os precisa.
  - Pontos e linhas são contados e deixados de fora (uma malha guarda faces). Texturas KTX2 ficam de fora; as faces mantêm a sua cor.
- **Exportação** (`.glb`): glTF 2.0 binário, metros, Y para cima. Uma malha por definição, então os componentes continuam compartilhados. As malhas mantêm as suas normais, coordenadas de textura e cores por vértice; faces unidas por [arestas suaves](topic:soften) carregam normais suaves. Cores e materiais viram materiais (um material como a sua cor); texturas importadas são gravadas como texturas. Lâmpadas ligadas viram luzes pontuais e spot (lâmpadas de área não têm equivalente em glTF e ficam de fora); cenas viram câmeras. Arestas soltas são deixadas de fora.
- **Limite:** arquivos de até 300 MB; cerca de 130 milhões de números de geometria.

## STL (.stl)

Importar e exportar.

- **Importação:** binário ou ASCII. STL não tem unidade: é lido como **milímetros**, do jeito que as impressoras e a própria exportação do ModelCraft o escrevem. Cantos no mesmo ponto são unidos, então uma peça fechada entra como uma [malha](topic:meshes) fechada. As cores no arquivo (as convenções VisCAM / SolidView e Materialize) pintam as faces.
- **Exportação,** para impressão 3D: STL binário, **milímetros**, Z para cima. Somente triângulos: grupos e arestas soltas são deixados de fora. Faces pintadas levam a sua cor na convenção VisCAM / SolidView, que outros programas ignoram se não a leem. Exporte sólidos fechados para uma impressão limpa.

## STEP (.step, .stp)

Somente importação. STEP é o que os modeladores de peças e os fornecedores enviam: arquivos AP203, AP214 e AP242.

- **Importação:** o ModelCraft lê o arquivo por conta própria, na página, e transforma cada sólido em uma [malha](topic:meshes) fechada de triângulos: faces planas continuam planas; faces curvas (cilindros, cones, esferas, toros, superfícies B-spline) viram muitas pequenas faces planas, com as arestas dentro de uma mesma face curva suaves e as arestas entre duas faces vivas. Arquivos STEP informam a sua unidade; o modelo entra no tamanho real. Uma montagem entra com cada peça onde o arquivo a coloca, cada peça como a sua própria malha, em um grupo com o nome do arquivo. Cores, nomes das peças na árvore da montagem e tolerâncias (PMI) não são lidos.
- **Mensagens:** o que foi pulado ou desenhado mais grosseiro é acrescentado à linha de status ("Observações: …"); um arquivo sem sólido, um arquivo danificado ou um que passe dos limites diz o motivo e não adiciona nada.
- **Limite:** arquivos de até 300 MB; 400 000 faces e 8 milhões de triângulos.

## SolidCraft (.sc, .solidcraft)

Somente importação. Um arquivo de projeto SolidCraft salva os sólidos acabados do projeto junto à sua lista de recursos.

- **Importação:** o ModelCraft lê os sólidos salvos e faz de cada corpo a sua própria [malha](topic:meshes), em um grupo com o nome do projeto, com nome e cor como no projeto, colocado como o projeto o coloca, em **milímetros**. Faces planas continuam planas; faces curvas viram muitas pequenas faces planas (dentro de uma pequena distância da face exata); e um corpo que é fechado no arquivo entra fechado, então passa na {{ui:Verificar para impressão 3D…}}. Uma etapa de desfazer.
- **O que fica no arquivo:** as dimensões e o histórico de recursos do projeto não entram, só as formas. Para alterar uma dimensão, abra o arquivo no PartCraft.
- **Mensagens:** a linha de status diz quantos corpos entraram e quantos estão fechados, e cita o que ficou de fora: corpos ocultos, corpos que não puderam ser lidos, cores de faces (entra uma cor por corpo). Um arquivo sem sólidos salvos, como a forma de texto simples `.solidcraft`, informa isso e não adiciona nada.

## .3dm

Somente importação. Arquivos `.3dm` guardam modelos NURBS: polissuperfícies, superfícies, malhas, curvas e blocos.

- **Importação:** o ModelCraft lê o arquivo por conta própria, na página. As malhas entram como estão; cada face de uma polissuperfície ou extrusão vem da malha de renderização salva com ela no arquivo, senão o ModelCraft a converte em malha (planos, superfícies NURBS, superfícies de revolução, curvas extrudadas, extrusões; aparadas pelas suas arestas, e polissuperfícies fechadas como malhas fechadas). Curvas viram arestas, blocos viram componentes (blocos dentro de blocos são mantidos), camadas viram etiquetas (ocultas quando desligadas), e a cor do objeto (a sua própria, a da sua camada ou a do seu material) pinta as suas faces. O arquivo informa a sua unidade; o modelo entra no tamanho real. Passo a passo: [Trazer um modelo .3dm](topic:import-3dm-files).
- **Mensagens:** a linha de status diz quantas faces vieram de malhas salvas e quantas foram convertidas pelo ModelCraft, e cita o que ficou de fora: pontos, nuvens de pontos, textos, cotas, hachuras, luzes, objetos SubD, faces de tipos de superfície ainda não lidos, blocos vinculados.
- **Limite:** arquivos de até 300 MB.

## PLY (.ply)

Importar e exportar, para malhas com cores (escaneamentos, impressão 3D em cores, outros modeladores).

- **Importação:** ASCII e binário. As faces viram uma [malha](topic:meshes), com as suas normais, coordenadas de textura e cores por vértice mantidas; cada face é pintada com a mais próxima de 4,096 cores, para que você veja as cores agora. PLY não tem convenção de unidade nem de eixo: as coordenadas entram como estão (metros, Z para cima). Um PLY só com pontos é uma nuvem de pontos: abra-o no BimCraft ou no CivilCraft.
- **Exportação:** PLY binário com posições, normais e cores (e coordenadas de textura quando o modelo as tem), em metros, Z para cima.

## FBX (.fbx)

Importar e exportar. Arquivos FBX 7 (a partir de 2011), binários ou ASCII, são lidos pelo leitor próprio do ModelCraft; a exportação grava FBX 7.4 binário.

- Malhas entram como [malhas](topic:meshes), com as suas normais, coordenadas de textura (todos os conjuntos UV) e cores por vértice; uma malha que vários objetos usam continua compartilhada. Objetos viram grupos com as suas transformações (pivôs, deslocamentos e pré-rotações incluídos).
- Materiais: a textura difusa — incorporada ao arquivo, ou uma imagem solta junto com o `.fbx` — entra como textura (imagens TGA são mantidas como PNG); caso contrário, a cor difusa. Outras configurações de material aguardam o novo modelo de material.
- O eixo para cima e a unidade do arquivo são aplicados: tudo entra com Z para cima, em metros.
- Luzes pontuais e spot viram [lâmpadas](topic:lights) (uma intensidade FBX de 100 é a lâmpada padrão do ModelCraft, 800 lúmens: intensidades FBX não têm unidade). Câmeras viram [cenas](topic:scenes).
- Personagens com esqueleto entram em repouso; ossos e animações são contados e ainda não são mantidos. Luzes direcionais e de área, e geometria que não é malha (NURBS, curvas), são contadas e deixadas de fora.
- Arquivos FBX 6 e anteriores são recusados: salve-os de novo como FBX 2011 ou posterior.
- **Exportação:** {{ui:Exportar}} › {{ui:FBX com cores (.fbx)}} grava um único arquivo FBX 7.4 binário com as malhas, as suas normais e coordenadas de textura, um material por pintura com a sua cor base, os nomes de grupos e componentes como objetos nomeados, e o aninhamento do modelo como a árvore do arquivo. Um componente colocado várias vezes continua sendo uma única malha compartilhada. O arquivo está na própria unidade do modelo (a unidade é gravada no arquivo, então um programa que converte para a sua unidade obtém o tamanho real) e com Y para cima; o arquivo informa isso nas suas configurações. Colocações ocultas e faces ocultas são deixadas de fora. Imagens (texturas) não são gravadas: uma face pintada com uma imagem leva a cor média da imagem; exporte glTF para manter as imagens. A cor base é gravada como valores lineares, do jeito que o ModelCraft os lê de volta; se outro programa mostrar uma cor um pouco diferente, confira uma cor ali na primeira vez.

## Alembic (.abc)

Somente importação: caches de geometria de programas de animação e de efeitos.

- Malhas (de polígonos e de subdivisão) entram como [malhas](topic:meshes), com as suas coordenadas de textura e normais; transformações viram grupos. Alembic é Y para cima e é girado para Z para cima; metros.
- Um cache com muitas amostras (uma animação) entra na sua primeira amostra; a barra de status diz quantas ele tem.
- Pontos, curvas, superfícies NURBS, câmeras e luzes são contados e deixados de fora. Arquivos no antigo layout HDF5 são recusados: salve-os de novo como arquivo Alembic Ogawa.

{{ui:Verificar para impressão 3D (STL ou 3MF)…}} verifica a forma primeiro e grava a seleção, ou tudo o que está visível. Veja [Preparar um modelo para impressão 3D](topic:print-3d).

## 3MF (.3mf)

Somente exportação, a partir de {{ui:Verificar para impressão 3D (STL ou 3MF)…}}. 3MF core: uma malha em **milímetros**, Z para cima, com as suas cores como materiais. A maioria dos fatiadores o lê e, diferente do STL, ele informa a sua unidade. Coisas ocultas são deixadas de fora. Veja [Preparar um modelo para impressão 3D](topic:print-3d).

## Exportação DWG e DXF (.dwg, .dxf)

Para programas CAD. O modelo é gravado na sua própria unidade: polegadas para modelos em pés e polegadas; caso contrário, milímetros, centímetros ou metros (a barra de status informa qual).

- **Faces** viram faces 3D (triângulos). Linhas dentro de uma face e arestas suaves são gravadas invisíveis, então as faces parecem as do ModelCraft.
- **Arestas soltas** viram linhas.
- **Grupos e componentes** viram blocos: um componente é gravado uma vez e colocado tantas vezes quantas for usado, incluindo cópias giradas e espelhadas. Um grupo que foi esticado depois de girado (então fica inclinado) é gravado no próprio lugar.
- **Cores:** DWG mantém exatamente a cor de cada face; DXF usa a mais próxima das 255 cores padrão de CAD.
- **Versões:** DWG é gravado como AutoCAD 2004 (AC1018), que programas CAD de 2004 em diante abrem. DXF é R12 (AC1009), a versão que todo programa CAD lê; R12 não tem campo de unidade, então informe ao programa CAD qual unidade usar.
- **Não gravados:** linhas-guia, cotas, cenas e a câmera.

## IFC (.ifc)

Somente exportação, para o BimCraft e outros programas BIM. IFC4 com um projeto, um sítio, um edifício e os seus pavimentos. Cada grupo ou componente de nível superior vira um proxy de elemento de construção com o seu nome; os fechados são gravados como formas sólidas (breps facetados), os abertos como modelos de superfície; furos nas faces são mantidos. Geometria solta no nível superior vira um único elemento chamado "Geometria solta". Sem tipos, propriedades ou materiais.

**Pavimentos:** {{ui:Exportar}} › {{ui:Pavimentos IFC…}} os lista, cada um com um nome e uma elevação ({{ui:Adicionar pavimento}}, ou {{ui:Deduzir a partir do modelo}}, que cria um pavimento para cada altura em que os seus grupos de nível superior se apoiam). Na exportação, cada grupo ou componente vai para o pavimento na altura ou abaixo do seu ponto mais baixo, e mantém o seu lugar. Sem pavimentos, tudo vai para um único pavimento, "Nível 1", na elevação 0. Os pavimentos são salvos no arquivo do ModelCraft.

## DWG (.dwg) e DXF (.dxf)

Importação como linhas no terreno (hachuras e faces 3D como faces); exportação como descrito acima. Veja [Modelar sobre uma planta de implantação](topic:site-plan).

- **Leitura:** linhas, polilinhas (com arcos), polilinhas 3D, círculos, arcos e referências de bloco, incluindo matrizes, a partir do espaço modelo. Objetos invisíveis (como os estados ocultos de um bloco dinâmico) ficam de fora. Curvas viram 48 pedaços retos por volta completa.
- **Lido desde 0.4:** splines e elipses (como arestas), texto, texto de múltiplas linhas e valores de atributos (como arestas em uma escrita de traço único), hachuras (faces com furos), faces 3D e preenchimentos sólidos (faces), e cotas (desenhadas a partir dos próprios blocos de cota do desenho).
- **Lido desde 0.7:** sólidos 3D, regiões e corpos (os seus dados ACIS, em DWG e DXF de todas as versões), cada um como o seu próprio grupo; os fechados como sólidos. Faces em superfícies que não sejam planos, cilindros, cones, esferas, toros e superfícies de spline simples ficam de fora e são listadas.
- **Não lido:** pontos, tabelas, multichamadas, imagens e qualquer coisa no espaço papel.
- **Unidades:** tiradas do desenho quando ele as informa. Se não informar, o ModelCraft pergunta.
- **DXF** precisa ser ASCII. DXF binário é recusado.
- **DWG** do AutoCAD R13 até o formato atual (AutoCAD 2018 e posteriores; AC1012 a AC1032) é lido pelo leitor DWG próprio do ModelCraft, na página; ele faz parte do ModelCraft, então funciona off-line sempre que o ModelCraft funciona. Versões mais antigas (R12 e anteriores) e arquivos muito danificados não podem ser lidos; salve-os como DXF.
- **Limites:** coordenadas a mais de 10,000 km da origem, ou mais de 2 milhões de pedaços de linha, são recusadas.

## Arquivos SKP

{{ui:Importar}} (ou soltar o arquivo na vista) lê arquivos do SketchUp com o leitor próprio do ModelCraft, na página: nada é enviado, e funciona off-line sempre que o ModelCraft funciona. Testado com arquivos do SketchUp 3, 6, 7, 2014, 2017, 2018, 2020, 2025 e 2026; outras versões devem abrir também, mas ainda não foram testadas. O modelo entra como um grupo com o nome do arquivo. Um {{key:Mod+Z}} o remove de novo. Passo a passo: [Trazer um modelo SKP](topic:import-sketchup-files).

- **Mantido:** faces com os seus furos, grupos (como grupos) e componentes (como componentes, compartilhados), os seus nomes e colocações, cores, etiquetas em grupos e componentes, arestas que não fazem parte de uma face, e arestas suaves e lisas, para que superfícies curvas continuem lisas.
- **Cores:** o material próprio de uma face dá a sua cor. Um material pintado em um grupo ou componente vira a pintura dessa colocação, então as faces internas sem cor própria a recebem, como no SketchUp; um componente pintado com duas cores continua sendo um componente.
- **Etiquetas** em grupos e componentes viram etiquetas do ModelCraft, mostradas ou ocultas como estavam. Etiquetas em faces e arestas soltas não são mantidas (o ModelCraft etiqueta apenas grupos e componentes); a barra de status as conta.
- **Coisas ocultas entram ocultas** (faces, arestas, grupos, componentes, e faces e arestas em uma etiqueta oculta), então você vê o que o SketchUp mostrava; {{ui:Reexibir tudo}} as mostra.
- **Texturas:** uma face pintada com um material texturizado mantém a sua textura, posicionada como no arquivo, e o arquivo do ModelCraft mantém a imagem. Uma textura em um grupo ou componente inteiro, uma textura ausente do arquivo, ou uma imagem que os navegadores não mostram (como um arquivo do Photoshop) mantém apenas a cor do seu material.
- **Deixado de fora e contado na barra de status:** imagens colocadas no modelo. Textos, cotas, linhas-guia, planos de corte, cenas e estilos não são lidos.
- **Unidades:** arquivos do SketchUp são internamente em polegadas; o ModelCraft os converte, então os tamanhos saem certos em qualquer unidade.
- **Salvar `.skp`** não está implementado. Para levar um modelo de volta ao SketchUp, exporte Collada (`.dae`).

## Não suportado

O ModelCraft não consegue abrir arquivos 3DS ou IFC, e não consegue salvar arquivos 3DS, STEP, `.3dm` ou SketchUp (`.skp`).
