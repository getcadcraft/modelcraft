---
title: O que há de novo na 0.9 (anterior)
summary: Etapa de impressão com nosso próprio fatiador e envio por USB, Klipper, OctoPrint e PrusaLink, fatiamento para resina e complementos de arquivo, fluxo de material, gêmeo digital e chão de fábrica como complementos, concordâncias e espessamento de NURBS, ajuste a varreduras, AR no local e dez métodos de arco.
keywords: novidades 0.9, versão anterior, novidades, notas de lançamento, registro de alterações, 0.9, etapa de impressão, impressão 3D, enviar para impressora 3D, fatiador, cadcraft basic, gcode, usb, klipper, moonraker, octoprint, prusalink, kiri moto, prusaslicer, orcaslicer, bambu, resina, impressão em resina, goo, sl1, ctb, anycubic, teste de exposição, fluxo de material, gêmeo digital, chão de fábrica, clp, transportador, nurbs, concordância, espessar, ajuste a varredura, ar, no local, métodos de arco, unidades, alterações, 0.8, 0.8.1, versão, novos recursos, motor de renderização, motor, abrir em, usd, gltf, unreal, motor de complementos, superfícies, loft, varredura, continuidade, g0, g1, g2, zebra, step, iges, diga a cena, cena, clima, hora do dia, estação, assistente, material a partir de foto, foto, foto de esboço, mobiliar, mobiliar um ambiente, inclinado, corte inclinado, dividir, verificação de impressão, problemas, grade de propriedades, lâmpadas, idiomas, dispositivos de entrada, linhas da barra de ferramentas, dwg, ao vivo
from: ae2560ea
---

Isto é o que mudou no ModelCraft 0.9, em comparação com a 0.8.1. Agora o ModelCraft chega à impressora e ao chão de fábrica: você pode colocar peças em uma mesa de impressão e enviá-las sem exportar, fatiar para filamento ou resina e montar uma linha de movimentação de materiais. Este é o CadCraft Studio 0.9 e seus oito aplicativos; a maioria dos novos recursos abaixo são complementos.

## Novidades

### Impressão 3D

- **Etapa de impressão.** Clique em {{ui:Etapa de impressão}} na barra de ferramentas. Adicione itens da Biblioteca à mesa da impressora, organize-os, veja as camadas fatiadas e pressione {{ui:Enviar para impressora 3D}}, sem precisar exportar um STL. Ela pertence ao complemento Impressão 3D, que vem ativado por padrão e pode ser removido como qualquer complemento. Veja [Colocar peças na mesa de impressão e enviá-las a uma impressora](topic:print-stage).
- **Nosso próprio fatiador de filamento.** {{ui:CadCraft basic (incluído, o mais rápido)}} é o fatiador na lista **Fatiador** do cartão: paredes, peles, preenchimento, suportes e uma saia, em um processo em segundo plano para que a página continue utilizável. {{ui:Visualizar camadas}} com o controle deslizante **Camada** mostra as camadas antes de você enviar. Perfis de impressora, como os estilos Ender-3 e Prusa MK4, trazem o próprio G-code inicial.
- **Envio.** Por USB (Chrome ou Edge em um computador, com a página aberta), ou para Klipper (Moonraker), OctoPrint ou PrusaLink na sua rede. Nada se conecta nem envia sem um clique, e o envio pede confirmação antes.
- **Outros fatiadores.** Kiri:Moto, PrusaSlicer e OrcaSlicer são complementos próprios, desativados por padrão; adicione-os pelo cartão ou em {{ui:Configurações}} › {{ui:Complementos}}. PrusaSlicer e OrcaSlicer usam a sua cópia instalada no CadCraft Studio. O complemento de impressoras Bambu Lab fatia com o seu OrcaSlicer e seus predefinidos P2S, e precisa do Studio em um computador.
- **Impressão em resina.** Os complementos de resina (desativados por padrão) criam imagens de camadas para a tela da sua impressora, com interiores ocos e furos de ventilação, uma base de sustentação e suportes, uma prévia das camadas e o tempo, a resina e o custo. Complementos de formato de arquivo gravam Elegoo GOO, SL1, Chitubox (CBDDLP e CTB 2 a 5) e Anycubic (PWMX e PWS). Um teste de exposição de resina faz uma escada de cinco exposições. Veja [Fatiar para uma impressora de resina](topic:resin-printing).
- **Sem alterações.** {{ui:Exportar}} › {{ui:Verificar para impressão 3D (STL ou 3MF)…}}, as ferramentas de impressão e Dividir para impressão funcionam como na 0.8. Veja [Preparar um modelo para impressão 3D](topic:print-3d).

### Fluxo de material, Gêmeo digital e Chão de fábrica

Estes três são complementos, desligados até você os ativar em {{ui:Configurações}} › {{ui:Complementos}}, e cada um tem sua própria ajuda quando estiver ativo.

- **Fluxo de material.** Um painel chamado Fluxo de material monta transportadores, estações, buffers e trajetos de AGV na vista 3D, roda uma simulação com semente fixa, reproduz e mostra vazão, prazos de entrega e filas, com os resultados salvos como CSV. Os pedidos podem vir de um arquivo CSV. Células de robô podem ser verificadas e exportadas. A conexão com CLP tem um modo virtual e um modo real sobre Modbus TCP, que funciona somente no CadCraft Studio.
- **Gêmeo digital.** Lê o layout do Fluxo de material e roda um CLP virtual sobre ele, com falhas que você pode forçar, testes de estoque, uma comparação de layouts e uma lista de materiais.
- **Chão de fábrica.** Transforma as estações em máquinas e células, lê-as ao vivo ou a partir de um simulador, e mantém uma fila de trabalhos e um OEE simples. Ele apenas lê: esta versão não consegue escrever em uma máquina ou em um CLP.

### Superfícies, modelos e desenho

- **Concordâncias, espessamento e booleanas em NURBS.** O painel {{ui:Superfícies}} tem {{ui:Concordância entre faces}}, {{ui:Concordância de várias arestas}}, {{ui:Dar espessura para formar um sólido}} e União, Subtração e Interseção, cada um com o desvio medido. Veja [Superfícies de forma livre (NURBS)](topic:nurbs-surfaces).
- **Ajustar superfícies a uma varredura.** Selecione uma malha escaneada e use {{ui:Ajustar superfícies ao escaneamento}} no grupo **Escaneamento**, depois {{ui:Costurar as superfícies em um sólido}}. É um primeiro ajuste, não um pacote completo de engenharia reversa.
- **Um link ao vivo de um modelador .3dm.** De uma via só, a partir do Rhino 8 ou do Grasshopper, e precisa do CadCraft Studio no mesmo computador. Veja [Manter um modelo .3dm ao vivo](topic:live-3dm-link).
- **Veja o modelo no local.** {{ui:Ver no local (AR, celular)}} no menu {{ui:Vistas}} funciona em um celular Android com Chrome. Veja [Ver o modelo no local com um celular Android (AR)](topic:ar-on-site).
- **Métodos de arco.** A lista {{ui:Métodos de arco}} oferece dez formas de desenhar um arco, incluindo {{ui:3 pontos}} e {{ui:Início, Centro, Fim}}.
- **Mais unidades.** Pesos (kg, lb, t, ton) e temperaturas (graus C, F, K e R) são entendidos onde você digita valores com unidades.

## Em todos os aplicativos

- **Dicas.** O texto ao passar o mouse sobre botões e rótulos cortados é uma dica de ferramenta do Bootstrap.
- **Cartão de dica inicial que se fecha.** O cartão de dica na área de desenho vazia tem um pequeno x para fechar. Ele fica fechado, e a paleta de comandos pode mostrá-lo de novo.
- **Faixas de guias com rolagem.** A faixa de guias de um painel que não cabe rola, em vez de ser cortada.
- **Títulos de guia.** Com um documento aberto, a guia do navegador começa com o nome do documento, depois ModelCraft e CadCraft. Um ponto vem primeiro enquanto ele não estiver salvo.
- **Layout.** {{ui:Configurações}} › {{ui:Geral}} › Layout reúne os layouts em uma lista suspensa, com uma opção para usar um layout só neste aplicativo e um botão para redefinir o layout.
- **Idiomas.** A lista de idiomas nas Configurações segue os arquivos de idioma que a versão contém. Idiomas diferentes do inglês são rascunhos de máquina.
- **Ao vivo e Biblioteca.** O Live TeamWork mostra cursores e nomes em tempo real, e as coleções da Biblioteca dão a cada aplicativo uma coleção padrão.

## Corrigido

- {{ui:Reproduzir}} vira {{ui:Pausar}} enquanto uma animação toca, e {{key:Space}} reproduz e pausa enquanto a linha do tempo está aberta.
- A renderização de imagem volta ao WebGL quando a placa de vídeo não consegue iniciar o path tracer. A vista de renderização ao vivo ainda pode mostrar o erro; isto não foi verificado em uma máquina Windows com esse driver.
- O modo real do Fluxo de material volta a conectar depois que uma ligação terminou com respostas de exceção do CLP.

## Limites honestos

- Nada foi impresso em uma impressora real: nem filamento, nem resina, nem pelo Bambu Connect. Os arquivos de resina foram lidos de volta somente pelos leitores próprios do CadCraft.
- O gêmeo digital e o Chão de fábrica foram testados somente contra simuladores e respostas conhecidas, sem CLP, linha ou protocolo reais. São auxílios de verificação, não uma validação de segurança. A física cobre apenas caixas, até oito cargas.
- O link com Rhino e Grasshopper nunca foi executado nos programas reais.
- Idiomas que não são o inglês são rascunhos de máquina.

## Anteriores: 0.8 e 0.8.1

Isto é o que mudou no ModelCraft 0.8 (2026-11-01) e 0.8.1 (2026-11-02), em comparação com a 0.7. A caixa de diálogo {{ui:Renderizar imagem…}} agora pode enviar a cena para outro programa, o painel {{ui:Superfícies}} cria superfícies de forma livre suaves, e um assistente que você conecta pode definir uma cena inteira a partir de uma frase.

### Novidades

**Renderização**

- **Uma escolha de motor.** A caixa {{ui:Renderizar imagem…}} tem uma lista **Motor** acima de Modo. Nossos dois motores próprios, Rápido e o path tracer, são o padrão e funcionam em todo lugar. Outras opções salvam a cena como um pacote (o modelo como arquivo USD, mais um arquivo de configurações com os valores exatos dos materiais, as lâmpadas ligadas, o sol, o céu, a exposição e a câmera) para levar a outro programa. Uma imagem feita por outro programa informa qual programa e qual versão a fizeram. Veja [Escolher qual programa desenha a imagem](topic:render-engines).
- **Abrir em outro programa.** A lista Motor pode salvar a cena como arquivo USD, arquivo glTF (`.glb`) ou pasta de projeto Unreal (`.zip`), no navegador e no CadCraft Studio. No Studio, também pode iniciar o usdview ou o programa do próprio computador para o arquivo. Veja [Abrir a cena em outro programa](topic:render-open-in).
- **Enviar para um motor de jogo a partir do Studio.** O Studio grava a cena em um projeto do Unreal Engine e a mantém em sincronia a cada envio, em um sentido só. Suas próprias edições ficam em uma camada que o CadCraft nunca grava. Veja [Enviar a cena para um motor de jogo](topic:render-unreal).
- **Motores de complementos.** Um complemento pode adicionar um motor à lista. Um feito em JavaScript desenha no navegador e no Studio; um que executa um programa precisa da sua autorização no Studio. Veja [Desenhar a imagem com outro programa](topic:render-other-program) e [Adicionar um motor de renderização com um complemento](topic:render-engine-addons).
- **Diga a cena.** Diga ao seu assistente conectado "crepúsculo, chuva leve, árvores de outono, pessoas na praça", e o ModelCraft a monta em um passo: o sol se move para a data e a hora, para que as sombras acompanhem; o céu muda; aparecem superfícies molhadas; e árvores e pessoas são colocadas como objetos reais, em etiquetas que você pode ocultar, mover ou excluir. Hora do dia, data ou estação, e clima (limpo, nublado, neblina, chuva leve, chuva, tempestade), também funcionam sozinhos, e um pedido posterior muda a mesma cena. A névoa aparece na imagem de alta qualidade na placa de vídeo; os outros motores mostram o céu, a luz e as superfícies molhadas. A chuva não é desenhada como riscos caindo.

**Materiais**

- **Um material a partir de uma foto.** Dê ao ModelCraft uma foto de uma superfície (uma parede, um piso, pedra), e ele cria um material de ladrilho: a iluminação ao longo da foto é nivelada, as bordas são feitas para se unir, e um mapa de cor, um mapa de rugosidade e um mapa de normal são calculados a partir da imagem. É um processamento de imagem simples da sua própria foto, sem modelo treinado. A rugosidade é uma estimativa. Uma foto plana, quadrada e de frente gera o melhor ladrilho; um padrão forte, como tijolos, pode mostrar um fantasma suave onde a união é mesclada.

**Superfícies**

- **Superfícies de forma livre.** O painel {{ui:Superfícies}} cria curvas NURBS e superfícies sem aparar: curvas por pontos, loft, regradas, extrusão, revolução, varreduras ao longo de um ou dois trilhos, superfícies a partir de uma rede de curvas, remendos a partir de quatro arestas, casar e mesclar. Cada aresta compartilhada é medida como G0, G1 ou G2 (vão, ângulo, salto de curvatura) nas superfícies exatas, e uma aresta pior do que você pediu aparece no painel Problemas com uma correção **Casar**. Listras zebra e cores de curvatura são desenhadas a partir das superfícies exatas. Arquivos STEP e IGES saem e entram. Veja [Superfícies de forma livre (NURBS)](topic:nurbs-surfaces).

**Local e ambientes**

- **Um esboço fotografado no chão.** {{ui:Arquivo}} › {{ui:Importar foto de um esboço…}} transforma uma foto de celular de um esboço à mão em arestas no chão, na escala que você informar: um grupo, com uma etiqueta para cada cor de caneta. O papel é encontrado e endireitado no seu computador, e nada é enviado para lugar nenhum. Veja [Modelar sobre uma planta de implantação](topic:site-plan).
- **Mobiliar um ambiente.** Selecione um piso e use {{ui:Organizar}} › {{ui:Mobiliar um ambiente…}}. Móveis de quarto, sala de estar, sala de jantar, cozinha, banheiro ou escritório são posicionados por regras, contra as paredes e livres de portas e janelas, em um grupo que você pode remover em um único passo. É um arranjo padrão para você revisar, não um projeto. Veja [Biblioteca inicial](topic:starter).

**Impressão 3D**

- **Cortes inclinados.** Dividir para impressão pode inclinar seus cortes em até 60 graus, o que dá às peças mais área de colagem. Os conectores ficam perpendiculares ao corte. Veja [Dividir um modelo para impressão](topic:print-split).
- **A verificação de impressão em Problemas.** Os achados da verificação de impressão 3D aparecem no painel Problemas, com marcadores no modelo, e {{ui:Reparar}} os corrige a partir dali. Veja [Suportes, espessura de parede, esvaziamento e reparo](topic:print-tools).

**Em todos os aplicativos**

- **Idiomas.** Ajuda e aplicativos vêm em 54 idiomas. Dez são novos: lituano, letão, bósnio, marata, telugu, albanês, africâner, filipino, suaíli e uzbeque. Idiomas diferentes do inglês são rascunhos de máquina até que um falante nativo os tenha revisado, e os tópicos de ajuda podem ainda estar em inglês.
- **Dispositivos de entrada.** Um trackpad, uma caneta, um mouse 3D, um controle de jogo e controles MIDI podem operar os aplicativos, para todos eles ou para um só.
- **Linhas da barra de ferramentas.** {{ui:Configurações}} › {{ui:Geral}} › Linhas da barra de ferramentas define Quebrar (como antes), 2 linhas ou 1 linha. Uma barra que não cabe rola para o lado, em vez de tirar espaço do desenho. Quebrar continua sendo o padrão.
- **Grade de propriedades.** Os campos de lâmpada do ModelCraft usam a grade compartilhada: categorias recolhíveis, colunas de rótulo e valor, e densidade Compacta. A aritmética digitada, como `2*450`, continua funcionando.
- **Problemas.** O painel Problemas (o botão de aviso na barra do aplicativo) é compartilhado por todos os aplicativos. No ModelCraft, ele contém a verificação de impressão e os avisos de continuidade de superfície.
- **Ao vivo.** Uma sessão do Live TeamWork mostra quem está onde. Veja [Modelar junto com o Live TeamWork](topic:work-live).
- **Complementos.** Complementos podem adicionar motores de renderização, como acima.
- **Conecte sua IA.** Os contratos de ferramentas e as verificações dos oito aplicativos passam, com 454 ferramentas ao todo. Conexão com um clique dentro do Studio, um conector hospedado para assistentes de navegador, sua própria chave dentro do Studio e um pacote publicado ainda não estão prometidos. Os aplicativos não têm IA própria. Veja [Usar o ModelCraft com um assistente de IA](topic:use-with-ai-assistants).

### Corrigido na 0.8.1

- **Seção de classes do DWG.** A seção de classes de um arquivo DWG era lida com o tipo errado, o que podia quebrar o arquivo na importação. Agora ela é lida corretamente, no ModelCraft e nos outros aplicativos que leem DWG.
- **Tablets na vertical.** O espaço de grade que sobra vai para a tela de desenho, e o layout da folha começa em 760 pixels de largura ou menos. A folha de estilos do ModelCraft também tem a mudança.
- **Idioma no Studio.** O CadCraft Studio e as edições empacotadas podem trocar de idioma enquanto estão em execução; antes, eram somente em inglês. Isto ainda não foi testado em todas as plataformas: avise-nos se o idioma não mudar.

### Não nesta versão

- **Sem assinatura de código.** O Windows pode mostrar o SmartScreen: escolha {{ui:Mais informações}} e depois {{ui:Executar mesmo assim}}. Em um Mac, clique com o botão direito e escolha {{ui:Abrir}}. As versões para loja estão suspensas, e a versão para iPad e iPhone não foi refeita para a 0.8.1.
- Outro programa desenhando a imagem sem um complemento de motor de renderização, câmeras de panorama ou estéreo, e uma imagem de céu por meio de outro programa, e o plug-in que abre o palco do Unreal ainda não estão aí. Os arquivos são gravados; o plug-in não foi lançado e não foi executado no Unreal.
- Superfícies de forma livre: G3 e classe A não são medidas nem garantidas, e aparar e sólidos vêm depois.
- Imagens de outros programas não são pixel a pixel iguais às nossas: somente a câmera, o sol, as lâmpadas e a exposição coincidem.
- A correção da troca de idioma no Studio, na 0.8.1, não foi testada em todas as plataformas.

Todo o restante está em [Ainda não implementado](topic:not-built-yet). Para a versão anterior, veja [O que há de novo na 0.7](topic:whats-new-0-7).
