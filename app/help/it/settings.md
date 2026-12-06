---
title: Impostazioni di ModelCraft
summary: Scegli lo stile di tasti che conosci, fai orbitare e fare pan a un trackpad senza i pulsanti della camera, e attiva o disattiva l'aggancio e le collisioni dei solidi.
keywords: impostazioni, preferenze, controlli, stile tasti, mappa tasti, scorciatoie, blender, trackpad, touchpad, scorrimento, orbita, pizzico, aggancio, snap, collisione, sovrapposizione, attraversa, cerca impostazioni, trova un'impostazione
from: 5e7b5211
---

Aprire {{ui:Impostazioni}} con l'ingranaggio nella barra dell'app oppure con {{key:Mod+,}}. La prima scheda, {{ui:ModelCraft}}, contiene le impostazioni proprie di questa app; {{ui:Generali}} contiene quelle che tutte le app di CadCraft condividono (tema, barra degli strumenti, pannelli). Le impostazioni di ModelCraft esistono solo nell'app: si cambiano qui, e questo browser le ricorda.

## Controlli: quali tasti e pulsanti del mouse

Due stili di tasti. Cambiarli qui, con {{ui:Tasti: spingi/tira}} / {{ui:Tasti: modellatore}} in basso a destra della vista, oppure alla fine del menu {{ui:Altro}} della barra degli strumenti:

- **Stile spingi/tira** (l'inizio; le lettere dei modellatori spingi/tira come SketchUp): una lettera sceglie uno strumento — {{key:L}} linea, {{key:R}} rettangolo, {{key:P}} spingi/tira, {{key:M}} sposta, {{key:Q}} ruota, {{key:S}} scala, {{key:G}} crea componente. Vedere [Tasti e azioni del mouse](topic:keyboard).
- **Stile modellatore** (i tasti dei modellatori di mesh come Blender): prima selezionare, poi agire subito sulla selezione. {{key:G}} la sposta, {{key:R}} la ruota e {{key:S}} la scala a partire dal puntatore — nessun primo clic. Mentre si sposta, {{key:X}}, {{key:Y}} o {{key:Z}} bloccano l'asse rosso, verde o blu, un numero digitato imposta la distanza (o i gradi, o il fattore), e un clic o {{key:Enter}} la posa; {{key:Esc}} oppure un clic destro la rimettono a posto. Poi si torna a {{ui:Seleziona}}.

Lo stile dei tasti è la stessa scelta dello stile dei menu: lo stile dei tasti modellatore è lo stile menu {{ui:Modellatore}}, e sceglierne uno sceglie l'altro. Vedere [Menu, tasti e mouse](topic:menus-keys-and-mouse). La lista completa del Modellatore è in [Tasti e azioni del mouse](topic:keyboard#modeler-keys). Le descrizioni comandi della barra degli strumenti e della scheda iniziale seguono lo stile scelto.

## Scorrimento: rotella del mouse o trackpad

- **Determina automaticamente** (l'inizio): ModelCraft osserva lo scorrimento. Lo scorrimento laterale o a piccoli passi, come lo invia un trackpad, orbita; le tacche intere della rotella fanno zoom.
- **Rotella del mouse**: lo scorrimento fa sempre zoom verso il puntatore.
- **Trackpad**: scorrere con due dita per orbitare, tenere premuto {{key:Shift}} e scorrere per fare pan, pizzicare per zoomare. Non servono mai i pulsanti {{ui:Orbita}}, {{ui:Pan}} o {{ui:Zoom}}.

Un pizzico fa zoom in ogni scelta. Se "Determina automaticamente" indovina male per il proprio mouse o trackpad, scegliere quello che si ha.

:::tip
Nello stile Modellatore si può anche orbitare tenendo premuto {{key:Alt}} e trascinando, e fare pan con {{key:Alt+Shift}} e un trascinamento — utile su un portatile senza pulsante centrale.
:::

## Aggancio

**Aggancia a punti, spigoli e assi** (attivo all'inizio) attira il puntatore verso estremi, punti medi, spigoli, guide e gli assi rosso, verde e blu — vedere [Inferenza](topic:inference). Disattivarlo quando si vuole posizionare qualcosa liberamente vicino ad altra geometria senza che salti. Facce, terreno e blocchi degli assi funzionano ancora con l'aggancio disattivato.

Il pulsante {{ui:Snap}} in basso a destra della vista fa lo stesso per il lavoro di questa sessione (viene anche salvato). Nello stile Modellatore, {{key:Shift+Tab}} lo commuta.

## I solidi si fermano dove si toccano

**Fermare i solidi quando si toccano** (attivo all'inizio) impedisce che un muro venga trascinato attraverso un altro muro. Con {{ui:Sposta}} (e {{key:G}}, e incolla-poi-sposta con {{key:Mod+D}}) la selezione scivola fino all'altro solido e si ferma toccandolo; con {{ui:Spingi/tira}} una faccia si ferma dove incontra un altro solido. Appoggiarsi su qualcosa e scorrerci sopra va bene — si ferma solo il passaggio all'interno.
Le cose che già si sovrappongono all'inizio possono comunque essere separate.

Per spingere qualcosa attraverso di un altro di proposito, fare clic su {{ui:Collisione}} in basso a destra (oppure disattivare l'impostazione), fare lo spostamento, e fare di nuovo clic.

:::note
Le collisioni vengono controllate per gli spostamenti e lo spingi/tira. {{ui:Ruota}} e {{ui:Scala}} non le controllano ancora, e la geometria sciolta che si tocca si unisce ancora, come sempre: tenere le cose separate in [gruppi](topic:groups-components) così restano separate.
:::

## Piano di stampa 3D

La dimensione del piano della propria stampante: {{ui:Non impostato}} (l'inizio), 180 × 180 × 180, 220 × 220 × 250, 256 × 256 × 256 o 300 × 300 × 400 mm, oppure {{ui:Enter your own}}. Con {{ui:Enter your own}}, indicare larghezza, profondità e altezza del volume di stampa della propria stampante in millimetri, ciascuna da 10 a 5000. [Verifica per la stampa 3D](topic:print-3d) dice poi quando un modello è più grande del piano; con {{ui:Non impostato}} la dimensione non viene verificata.

## Orbita e pan

**Orbita attorno a ciò che è sotto il cursore** (attivo all'inizio): l'orbita gira attorno alla parte del modello sotto il puntatore, e il pan mantiene quel punto sotto il puntatore; su uno spazio vuoto entrambi usano il centro della vista. Disattivarlo per orbitare sempre attorno al centro della vista. **Velocità orbita** e **Velocità pan** vanno da 0,25× a 3× (1× è l'inizio) e valgono per il mouse, il trackpad, il tocco e i tasti freccia. Vedere [Orbita, pan e zoom](topic:orbit-pan-zoom).

## Cursore

La croce e il riquadro di selezione nella vista 3D: **Piccolo**, **Medio** (l'inizio), **Grande** o **Schermo intero** (le linee vanno da un bordo all'altro, per controllare ciò che è allineato). Un riquadro di selezione più grande seleziona anche da un po' più lontano. Con lo strumento {{ui:Seleziona}} si vedono le linee e il riquadro; mentre uno strumento sceglie un oggetto, solo il riquadro; mentre prende punti, solo le linee. Gli strumenti di orbita, pan e zoom, un trascinamento della camera e il pennello della scultura mostrano il puntatore normale.

**Compensazione della croce per le dita** (disattivata all'inizio): su uno schermo tattile, un dito muove una croce spostata rispetto ad esso, così il dito non copre il punto. Premere **Clic** (tenerlo premuto per trascinare) oppure toccare con un secondo dito per scegliere. Una pressione prolungata oppure **Invio** termina ciò che lo strumento sta facendo. Si può scegliere il lato e la distanza.

## Indicatore d'angolo

Cosa appare nell'angolo della vista 3D: **Cubo di vista** (l'inizio; in alto a destra — fare clic su una faccia, uno spigolo o un angolo per guardare da lì, trascinarlo per orbitare, trascinare il suo anello della bussola per girare il modello), **Icona assi** (un piccolo marcatore X, Y, Z in basso a sinistra che gira con la vista: X rosso, Y verde, Z blu) oppure **Nessuno**. Vedere [Il cubo di vista](topic:view-cube).

## Cercare nelle impostazioni

Digitare nella casella **Cerca impostazioni** in cima a {{ui:Impostazioni}} (oppure premere {{key:Ctrl+F}} mentre Impostazioni è aperto) per trovare un'impostazione senza sapere in quale scheda o sezione si trova. La ricerca guarda il nome dell'impostazione, il suo testo di aiuto e il nome della sezione in cui si trova, su entrambe le schede. Ogni parola digitata restringe l'elenco; una sezione il cui nome corrisponde mostra tutto ciò che contiene. Mentre si cerca, l'elenco delle sezioni si fa da parte e ogni corrispondenza viene mostrata una dopo l'altra, con le parti ripiegate che contengono una corrispondenza aperte. Se nulla corrisponde, Impostazioni dice "Nessuna impostazione corrisponde". Premere {{key:Esc}} per svuotare la casella (premere di nuovo per chiudere Impostazioni), oppure scegliere una scheda per tornare alla vista normale.
