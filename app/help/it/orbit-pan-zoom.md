---
title: Orbita, pan e zoom
summary: Muoversi attorno al modello con mouse, trackpad, schermo tattile o tastiera, e passare alle viste standard.
keywords: orbita, pan, zoom, pressione prolungata, tre dita, due dita, tocco, navigare, telecamera, vista, ruotare la vista, trackpad, tocco, pizzico, pulsante centrale, pulsante destro, zoom sull'estensione, prospettiva, parallela, vista dall'alto, iso
from: 076bb1ec
---

Si può spostare la telecamera in qualsiasi momento, anche a metà di un disegno di una linea o di uno spingi/tira di una faccia: lo strumento aspetta dove era.

## Con un mouse a tre pulsanti

| Per | Fare questo |
|---|---|
| Orbitare | Trascinare con il pulsante centrale (premere la rotella) |
| Fare pan | Trascinare con il pulsante destro, oppure tenere premuto {{key:Shift}} e trascinare con il pulsante centrale. Premere o rilasciare {{key:Shift}} durante un trascinamento passa tra orbita e pan |
| Zoomare | Girare la rotella. Ingrandisce verso la faccia sotto il puntatore, oppure verso il punto sotto di esso alla profondità del centro della vista |
| Vedere l'intero modello | {{key:Shift+Z}} oppure {{ui:Estensione}} |

Orbitare fa ruotare la vista attorno alla parte del modello sotto il puntatore, così quel punto resta dov'è mentre tutto gira attorno ad esso. Su uno spazio vuoto gira attorno al centro della vista. Il pan mantiene sotto il puntatore il punto che si è afferrato.

Per orbitare sempre attorno al centro della vista, oppure per rendere orbita e pan più veloci o più lenti, aprire {{ui:Impostazioni}} ({{key:Mod+,}}), scheda {{ui:ModelCraft}}, **Orbita e pan**. Le velocità valgono per il mouse, il trackpad, il tocco e i tasti freccia.

Un clic destro senza trascinare non fa nulla; ModelCraft non ha un menu con il tasto destro.

## Senza pulsante centrale

Usare gli strumenti di camera nella barra degli strumenti, oppure la tastiera:

1. Premere {{key:O}} (oppure fare clic su {{ui:Orbita}}) e trascinare con il pulsante sinistro per orbitare. Tenere premuto {{key:Shift}} durante il trascinamento per fare pan.
2. Premere {{key:H}} (oppure fare clic su {{ui:Pan}}) e trascinare per fare pan.
3. Premere {{key:Z}} (oppure fare clic su {{ui:Zoom}}) e trascinare verso l'alto per ingrandire, verso il basso per rimpicciolire.
4. Premere {{key:Space}} per tornare a {{ui:Seleziona}}, oppure premere il tasto dello strumento successivo che si vuole.

Gli strumenti di camera sostituiscono lo strumento che si stava usando. Per guardarsi attorno a metà di un'operazione senza perderla, usare invece la tastiera:

- I tasti freccia orbitano.
- {{key:Shift}} con i tasti freccia fa pan.

Mentre uno strumento di disegno è a metà di un'operazione (dopo il suo primo clic), i tasti freccia bloccano le direzioni invece di orbitare. Vedere [Inferenza e aggancio](topic:inference#lock-a-direction).

## Su un trackpad

Il modo più semplice: aprire {{ui:Impostazioni}} ({{key:Mod+,}}), scheda {{ui:ModelCraft}}, e impostare Scorrimento su **Trackpad** (oppure lasciarlo su "Determina automaticamente"). Poi scorrere con due dita per orbitare, tenere premuto {{key:Shift}} e scorrere per fare pan, e pizzicare per zoomare — senza pulsanti della camera. Vedere [Impostazioni di ModelCraft](topic:settings#scrolling-mouse-wheel-or-trackpad).

Con Scorrimento impostato su **Rotella del mouse**:

:::mac
- **Zoom:** scorrere con due dita, oppure pizzicare. Entrambi ingrandiscono verso il puntatore.
- **Pan:** premere con due dita (un clic secondario) e tenere le dita giù mentre si trascina. Attivare "Clic secondario" in **Impostazioni di sistema**, poi **Trackpad**, se il clic con due dita non fa nulla.
- **Orbita:** premere {{key:O}} e trascinare con un dito, oppure usare i tasti freccia.
- Tenere premuto {{key:Ctrl}} mentre si clicca potrebbe non contare come clic destro in ModelCraft, a seconda del browser: potrebbe agire come un clic con {{key:Ctrl}} tenuto. Per fare pan usare la pressione a due dita.
:::

:::windows linux
- **Zoom:** scorrere con due dita. Anche il pizzico fa zoom dove il driver del touchpad lo invia come scorrimento con {{key:Ctrl}}.
- **Pan:** trascinare con il pulsante destro (su molti touchpad, premere l'angolo in basso a destra e trascinare), oppure premere {{key:H}} e trascinare.
- **Orbita:** premere {{key:O}} e trascinare, oppure usare i tasti freccia.
:::

Con la rotella del mouse, lo scorrimento a due dita fa zoom; non fa pan. È l'opposto di molte pagine web, ed è come si comporta la rotella del mouse nella maggior parte dei modellatori 3D.

:::tip
{{key:Space}} seleziona lo strumento {{ui:Seleziona}} in ModelCraft. Tenere premuto {{key:Space}} e trascinare non fa pan, come in alcune altre app.
:::

## Su uno schermo tattile

:::touch
- **Un dito** usa lo strumento corrente: **tocco** per cliccare, **pressione e trascinamento** per disegnare o trascinare.
- Mentre il dito di uno strumento di disegno è abbassato, una **lente** sopra di esso mostra ciò che c'è sotto il dito, così si vede l'estremo, il punto medio o lo spigolo a cui ci si aggancia prima di sollevarlo.
- **Tenere fermo** per mezzo secondo per terminare ciò che lo strumento sta facendo, come fa {{key:Enter}}: una curva, una catena di linee. Senza nulla in corso, tenere fermo e poi trascinare con lo stesso dito **orbita** finché non lo si solleva.
- **Due dita** trascinate insieme fanno **pan**; il **pizzico** fa zoom. Funzionano entrambi in un unico gesto.
- **Tre dita** trascinate insieme fanno **orbita**.
- Per scambiarli (due dita orbitano, tre fanno pan), aprire {{ui:Impostazioni}}, scheda {{ui:ModelCraft}}, Schermo tattile.
- Appoggiare un secondo dito **annulla** ciò che ha iniziato il primo dito (un rettangolo a metà, uno spingi/tira in corso). Sollevare le dita e ricominciare.
- Una piccola barra in fondo alla vista ha **Fine** ({{key:Enter}}), **Annulla** ({{key:Esc}}) e **Annulla**, per quando non c'è una tastiera.
- L'aggancio e la selezione arrivano un po' più lontano che con il mouse, e i pulsanti sono più grandi, così un dito può colpirli.
:::

:::mouse
Su uno schermo tattile, un dito usa lo strumento corrente (tocco per cliccare, tenere fermo per terminare, oppure tenere fermo e trascinare per orbitare), due dita fanno pan e pizzicano per zoomare, tre dita orbitano, e una piccola barra offre Fine, Annulla e Annulla.
:::

## Viste standard

1. Fare clic su {{ui:Viste}} nel gruppo {{ui:Camera}} della barra degli strumenti.
2. Scegliere {{ui:Iso}}, {{ui:Sopra}}, {{ui:Anteriore}}, {{ui:Destra}}, {{ui:Posteriore}}, {{ui:Sinistra}} oppure {{ui:Sotto}}.

La vista si gira in quella direzione e adatta l'intero modello. {{ui:Anteriore}} guarda a nord, lungo l'asse verde; {{ui:Sopra}} guarda dritto in basso con il nord in alto.

Il cubo di vista in alto a destra della vista fa lo stesso con un clic, più spigoli e angoli, un anello della bussola per girare il modello e un pulsante home. Vedere [Il cubo di vista](topic:view-cube).

## Prospettiva e proiezione parallela

Scegliere {{ui:Viste}}, poi {{ui:Prospettiva}}. Un segno di spunta indica che la prospettiva è attiva. Con essa disattivata, la vista è una proiezione parallela (ortogonale): le linee parallele nel modello restano parallele sullo schermo, che è ciò che si vuole per i prospetti da {{ui:Anteriore}} o {{ui:Destra}}. La barra di stato dice "Prospettiva." oppure "Proiezione parallela."

Ogni scena ricorda se era in prospettiva. Vedere [Salvare viste come scene](topic:scenes).

## Griglia del pavimento, assi e piatto girevole

Altri tre interruttori si trovano nel menu {{ui:Viste}}. Cambiano il modo di guardare il modello; nessuno di essi viene salvato nel file.

- {{ui:Griglia del pavimento}} disegna una griglia di linee sul pavimento degli assi di disegno (il piano rosso-verde), con le due linee che passano per l'origine più marcate. Le linee sono distanti 1, 2 o 5 volte una potenza di dieci, scelte in modo che ci stiano circa dieci linee attraverso il modello, e la griglia si estende oltre il modello su ogni lato. Se si sono spostati gli assi ([Spostare e ruotare gli assi di disegno](topic:axes)), la griglia si sposta con essi.
- {{ui:Assi}} mostra o nasconde le linee degli assi rosso, verde e blu. Sono accese all'inizio, e una vista di presentazione le nasconde comunque.
- {{ui:Piatto girevole}} gira lentamente la vista (15 gradi al secondo) attorno al centro della vista, come un pezzo su un piatto girevole, e mantiene la distanza e l'altezza. Toccare la vista o premere un tasto la ferma dov'è.
