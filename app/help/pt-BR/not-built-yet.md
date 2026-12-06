---
title: Ainda não implementado
summary: O que esta versão do ModelCraft ainda não faz e o que fazer no lugar, hoje.
keywords: faltando, ainda não, limitações, roteiro, materiais, texturas, texto, camadas, aparar, dividir, nuvem, desktop
from: 632c654a
---

O ModelCraft é uma versão inicial. Esta página lista o que ele ainda não faz, para que você não fique procurando, e o caminho mais próximo para concluir o trabalho hoje.

## Ferramentas de desenho

| Ainda não | No lugar, hoje |
|---|---|
| Desenho à mão livre | Clique nos pontos com {{ui:Curva}} |
| Alterar o número de segmentos de um arco ou círculo depois de desenhá-lo | Apague-o e desenhe de novo depois de digitar `24s` |
| Escolher uma fonte para o [texto 3D](topic:text3d), ou editar suas palavras depois de colocá-lo | Apague-o e adicione o texto de novo |
| Alterar um ângulo digitando em uma cota angular, ou o tamanho de um cilindro pela cota do seu círculo | Gire as arestas com {{ui:Girar}}; escale o cilindro com {{ui:Escala}} |
| Cotas em arquivos de modelo exportados | As cotas aparecem em imagens, impressões e PDFs da vista; os arquivos de modelo levam apenas a geometria |
| Aparar, Dividir e Casca externa | [União, Subtração e Interseção](topic:solids) de grupos fechados, ou [interseccionar faces](topic:intersect) e apagar o que não precisa |
| Escolher o eixo de rotação com as teclas de seta | Clique no centro de {{ui:Girar}} em uma face voltada para a direção em que o eixo deve apontar |
| Travas em mais de uma inferência ao mesmo tempo | Trave uma direção com uma tecla de seta, depois encaixe em um ponto |
| Redimensionar ao longo de uma inclinação, ou a partir de uma extremidade de cota que não esteja em um canto | Coloque a cota sobre dois cantos, ao longo de uma aresta ou ao longo do vermelho, verde ou azul |

## Animação

| Ainda não | No lugar, hoje |
|---|---|
| Animar faces, arestas, a hora do dia do sol, o estilo ou o que está oculto | Transforme a peça móvel em grupo ou componente; renderize um vídeo separado para outra hora do dia |
| Uma câmera que segue um caminho desenhado, ou que olha para um objeto em movimento | Defina mais chaves de câmera ao longo do caminho ([Animar](topic:animation)) |
| Som em vídeos, e vídeos de alta qualidade (rastreados por caminho) sem WebGPU | Adicione som em um editor de vídeo; sem WebGPU, renderize o vídeo com o renderizador rápido ([Renderizar o vídeo](topic:animation#render-the-video)) |
| Lâmpadas animadas (brilho, abertura, cor) em um vídeo renderizado, um ângulo de lente animado sem chaves de câmera em um vídeo, animar materiais ou configurações de renderização | As lâmpadas se animam na vista; para um vídeo, anime também a câmera para um zoom; renderize vídeos separados para configurações de lâmpada diferentes ([Animar qualquer propriedade](topic:animate)) |
| Espelhar pesos ou ossos de um lado para o outro, envelopes de ossos visíveis, mostrar pesos sombreados ponto a ponto (são mostrados por face), ver a malha em pose enquanto pinta pesos | Pinte os dois lados, ou faça uma metade e use um modificador Espelho antes de adicionar o esqueleto; alterne entre Pintar pesos e Pose para conferir |
| Ossos lidos de arquivos glTF, FBX ou USD como esqueleto, e esqueletos gravados nesses arquivos | Modelos com esqueleto entram em repouso com os pesos do arquivo; adicione os ossos na ordem de articulações do arquivo, depois {{ui:Usar os pesos do arquivo}} ([Animar](topic:animate)) |
| Mover um alvo de CI ou um polo arrastando-o na vista, escolher o espaço próprio de uma restrição (local ou mundo), esticar cadeias de CI, CI ao longo de uma curva | Digite o ponto do alvo, ou aponte para um objeto e mova esse objeto; mantenha as cadeias nos seus comprimentos |
| Tecidos, fluidos, corpos flexíveis, juntas e dobradiças entre corpos rígidos, colisão com a forma exata de um objeto (apenas caixas e esferas ao redor), uma simulação ao vivo enquanto você reproduz, uma velocidade ou giro inicial (os corpos começam em repouso) | Asse os corpos rígidos e reproduza as chaves; faça uma dobradiça com chaves; divida uma forma estranha em caixas (grupos) |
| Exportar a animação para glTF ou outros arquivos de modelo | Renderize um vídeo; o arquivo `.modelcraft` e um [arquivo USD](topic:usd) que o ModelCraft salvou ficam com ele para o ModelCraft |
| Digitar um comentário ou um título em um problema em RV, notas de voz, mover um plano de corte à mão em RV | Coloque o problema em RV, depois adicione as suas palavras em um programa BCF; defina um plano de corte na vista antes de entrar: veja [Revisar o modelo com um headset de RV](topic:vr-review) |
| Ver pessoas à mesa em RV (só aparecem pessoas em RV), gravar uma caminhada em RV | Peça que se juntem em RV, ou faça uma [animação](topic:animation) da caminhada |

## Malhas

| Ainda não | No lugar, hoje |
|---|---|
| Escultura por níveis (multirresolução), e Detalhe removendo triângulos que ficaram minúsculos | [Esculpir](topic:sculpt) uma malha subdividida; {{ui:Refazer malha}} para uniformizá-la de novo |
| Uma refeitura em faces de quatro lados que sigam a forma | {{ui:Refazer malha}} (triângulos uniformes), depois refaça com [Retopologia](topic:mesh-edit#retopology) |
| Pesos pintados em vértices para modificadores (Deslocar, Suavizar e Envolver funcionam sobre a malha inteira) | Aplique o modificador, depois esculpa ou edite as partes que precisam dele |
| Copiar e colar de vértices, arestas ou faces, um corte de faca que termina dentro de uma face, arestas de arame sem face | Duplique a malha em Modelo; corte com faca de aresta a aresta; [Extrudar](topic:mesh-edit#change-the-shape) arestas abertas em faces |

## Organização e visualização

| Ainda não | No lugar, hoje |
|---|---|
| Camadas de plantas de implantação em DWG e DXF como etiquetas | A planta entra como um grupo: exploda-o e agrupe as partes que quer etiquetar |
| Vários cortes de seção ao mesmo tempo, uma caixa de seção, ou o contorno de uma seção exportado como desenho | Um [plano de corte](topic:sections) corta por vez; exporte a vista como imagem |
| Mostrar arestas suaves tracejadas, ou suavizar enquanto arrasta um controle deslizante | [Suavizar por ângulo](topic:soften) em {{ui:Informações da entidade}}, e desfaça para tentar outro ângulo |
| Uma biblioteca online de modelos para pesquisar, ou componentes com opções a escolher (cor, estilo) | A [biblioteca inicial](topic:starter); importe modelos Collada, OBJ ou glTF; [estique](topic:stretch) uma cópia até o tamanho |
| Colocar plantas da biblioteca de plantas | [Espalhar](topic:live-view#scatter-plants-rocks-and-people) plantas na vista ao vivo, ou coloque uma árvore da biblioteca inicial |
| Cópias independentes de um grupo | Transforme-o em componente, depois {{ui:Tornar único}} (veja [Solução de problemas](topic:troubleshooting#editing-one-group-changed-another)) |

## Renderização

| Ainda não | No lugar, hoje |
|---|---|
| Renderização na vista (a área de trabalho {{ui:Renderizar}}), a fila de renderização, e as opções de câmera, imagem do céu, névoa e mistura de luz sem WebGPU | {{ui:Renderizar imagem…}} em {{ui:Alta qualidade}} usa o traçador de caminhos WebGL ali, sem essas opções ([Renderizar uma imagem](topic:render#high-quality)) |
| Outro programa desenhando a imagem Renderizar sem um complemento de motor de renderização (o CadCraft nunca executa um programa sob a licença GNU GPL); câmeras panorâmicas ou estéreo e uma imagem de céu por meio de outro programa; o plug-in do Unreal Engine (os arquivos são gravados, o plug-in que os abre não foi lançado) | Nossos próprios motores Rápido e Traçador de caminhos; o motor de um complemento ([desenhar a imagem com outro programa](topic:render-other-program)); uma pasta de arquivo USD, glTF ou Unreal, da lista de Motor, para levar a qualquer programa |
| Plantas e pedras espalhadas em {{ui:Renderizar imagem…}} | Aparecem na [vista ao vivo](topic:live-view), nos seus panoramas, no visualizador e no vídeo |

## Materiais e cores

| Ainda não | No lugar, hoje |
|---|---|
| Entradas além de cor base, rugosidade, metalicidade, opacidade, normal e emissão mudando ao longo de uma superfície em imagens de alta qualidade (usam a média delas) | [Crie materiais com nós](topic:shading): ligue-os mesmo assim, a vista os mostra variando |
| Deslocamento em faces de empurrar/puxar | Converta o objeto em malha para deslocamento |
| Compartilhar os seus próprios materiais com a Biblioteca a partir do aplicativo, e mapas empacotados (ARM/ORM) ou EXR em um conjunto de texturas importado | Mantenha-os no arquivo; importe os mapas separados como PNG ou JPEG |
| Materiais do arquivo em sessões do Live TeamWork (ficam no computador que os criou) | Salve o arquivo e compartilhe-o |
| Adesivos que se curvam em superfícies curvas, adesivos em Desfazer, ou pintar as texturas de várias faces de uma vez ao longo de uma costura | Coloque adesivos menores em cada peça; pinte cada lado de uma costura separadamente |
| Assar sobre faces de empurrar/puxar, assar vários objetos em uma imagem, uma gaiola que você molda à mão, ou iluminação assada de lâmpadas | Converta em malha e desdobre-a; asse cada objeto; aumente a distância de busca; renderize uma imagem para a luz das lâmpadas |
| Pintar rugosidade, metalicidade ou altura, pintar com imagens (carimbos) e pintura de textura maior que 512 × 512 | Pinte a cor base aqui; faça outros mapas em um editor de imagens e importe-os como um conjunto de texturas |
| Texturas em exportações Collada, STL, PLY, 3MF, IFC, DWG e DXF, e os grafos de nós dos materiais próprios do arquivo em modelos exportados | Esses formatos recebem a cor de cada material; glTF e OBJ levam as texturas importadas; exporte um material sozinho como [MaterialX](topic:shading#materialx); [USD](topic:usd) mantém o modelo inteiro para o ModelCraft |
| Texturas em arquivos Collada | São contadas e deixadas de fora na importação; texturas em arquivos `.skp` e `.glb` entram |

## Arquivos

| Ainda não | No lugar, hoje |
|---|---|
| Salvar arquivos do SketchUp, e os textos e cotas deles | [Importar](topic:import-sketchup-files) mantém faces, cores e texturas; exporte Collada (`.dae`) para voltar ao SketchUp |
| Cotas e linhas-guia em exportações DWG e DXF | Adicione-as no programa CAD depois de exportar |
| Pontos, tabelas e multichamadas de DWG e DXF | São contados e deixados de fora; o texto entra como escrita de traço único, não na fonte do desenho |
| Superfícies, malhas, tabelas e multichamadas de DWG e DXF; faces de sólidos 3D em superfícies varridas, lofts ou outras superfícies livres | Também são contadas e deixadas de fora (os próprios sólidos 3D entram). Exporte essas peças do programa CAD como OBJ ou Collada e importe isso |
| Tipos, propriedades ou materiais IFC | A exportação IFC tem [pavimentos](topic:formats#ifc-ifc) e elementos genéricos; adicione o resto em um programa BIM |
| Enviar um modelo diretamente ao BimCraft | Exporte {{ui:IFC para o BimCraft (.ifc)}} e abra-o no BimCraft |
| Linhas soltas em glTF e STL | Use OBJ ou Collada para trabalhos de linha |
| Materiais de glTF e FBX além da cor base (metal, rugosidade, mapas de normal, vidro, verniz, brilho de tecido…) | São lidos e listados; o ModelCraft mantém a cor base ou a textura. Refaça o visual na [área de trabalho Sombreamento](topic:shading) |
| Ossos, animações e alvos de morph de glTF | Modelos com esqueleto entram em repouso como estão; anime na [linha do tempo](topic:animation) |
| Cores e nomes das peças da montagem em arquivos STEP | As peças entram como malhas no tamanho real; [pinte](topic:paint) e dê nomes a elas depois da importação |
| Objetos SubD, textos, cotas e luzes de arquivos `.3dm` | Veja [o que fica de fora](topic:import-3dm-files#what-is-left-out-and-said); converta SubD em malhas no programa que criou o arquivo |
| Texturas KTX2 e variantes de material em glTF | Exporte com texturas PNG ou JPEG; a variante padrão é usada |
| Gravar instanciamento glTF (EXT_mesh_gpu_instancing) | Componentes são gravados uma vez e colocados muitas vezes, o que todo visualizador lê |
| Animação Alembic (cada amostra de um cache), pontos e curvas Alembic, gravar Alembic | A primeira amostra entra; anime na [linha do tempo](topic:animation); grave glTF, USD ou OBJ |
| Mapas de relevo e de normal em materiais OBJ | Só a imagem de cor (`map_Kd`) entra |
| Ossos e animação FBX, texturas FBX na exportação, arquivos FBX 6 | Modelos com esqueleto entram em repouso; o FBX que você exporta leva cores, não imagens: exporte glTF para manter as texturas; salve arquivos antigos como FBX 2011 ou posterior |
| Skins, morphs, câmeras, luzes, transformações look-at e skew de Collada, referências externas | Deixados de fora na importação e contados na mensagem |
| Arquivos de backup | {{ui:Salvar como}} ({{key:Mod+Shift+S}}) salva outra cópia. Depois de uma falha, o ModelCraft oferece de volta o seu trabalho não salvo ("Recuperar seu trabalho?") |
| Salvamento na nuvem e sincronização entre computadores | Ainda não disponível. Salve os arquivos no seu computador e copie-os para onde precisar |

## Impressão 3D

| Ainda não | No lugar, hoje |
|---|---|
| Suportes reais de fatiador (interfaces, raft, o padrão exato de suporte) | A [visualização de suportes](topic:print-tools#supports-preview) mostra onde e aproximadamente quanto; a visualização do seu fatiador mostra os reais |
| Desembaraçar uma peça que passa por si mesma, ou arestas em que três ou mais faces se encontram | [Reparar](topic:print-tools#repair) as lista com onde estão; use [Interseccionar faces](topic:intersect) e apague o que está dentro |
| Padrões de preenchimento e uma treliça dentro de um oco | [Esvaziar](topic:print-tools#hollow) deixa vazio; seu fatiador adiciona preenchimento a uma peça sólida |
| Detalhes pequenos demais para o seu bico (além das paredes) | [Espessura de parede](topic:print-tools#wall-thickness) encontra paredes finas; a visualização de camadas do seu fatiador mostra o resto |

## Desempenho

O desfazer guarda uma cópia do modelo para cada etapa (uma [malha](topic:meshes) guarda apenas o que mudou), então importações muito grandes de geometria de empurrar/puxar tornam cada edição mais lenta. Mantenha as importações enxutas, e salve e reabra para limpar o histórico.

## Aplicativos e plataformas

- **Desktop:** o ModelCraft roda no navegador em Mac, Windows e Linux, e no CadCraft Studio, o aplicativo de desktop com os oito aplicativos em uma só instalação. No Android, o CadCraft Studio é instalado pelo seu APK em getcadcraft.com/download. Ainda não há versão para iPad ou iPhone.
- **Toque:** veja [Órbita, pan e zoom](topic:orbit-pan-zoom) para os gestos com o dedo. A pressão de uma caneta define o pincel em [Esculpir](topic:sculpt); em outros lugares, a pressão e a inclinação da caneta não são usadas.
- **Folhas:** o ModelCraft [imprime uma vista por página](topic:export-model#print-the-view-or-save-it-as-a-pdf); não há layouts de folha com várias vistas nem legenda. Exporte para DWG/DXF compatíveis com CadCraft para desenhos em escala.
