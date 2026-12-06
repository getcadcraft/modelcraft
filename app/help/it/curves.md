---
title: Oggetti curva
summary: Disegna curve Bézier, NURBS e a segmenti dritti, dai loro uno spessore, una larghezza o una rastremazione, riempi quelle piane, imposta un testo come curva e trasformale in mesh.
keywords: curva, curve, bezier, nurbs, spline, percorso, tubo, tubazione, cavo, corda, smusso, estrudi, rastremazione, inclinazione, raggio, riempimento, profilo, testo, lettere, logo, curva in mesh
from: 7b51a913
---

Un **oggetto curva** è una curva che genera una forma: un tubo lungo di essa (smusso), una fascia (estrudi), un corno rastremato (rastremazione) oppure, quando è piana e chiusa, una lastra piena o delle lettere. La forma segue la curva: se si sposta un punto, il tubo si sposta con esso. Quando la forma è corretta, la si trasforma in una mesh.

## Aggiungere una curva

Scegliere {{ui:Curve}} nell'elenco di {{ui:Area di lavoro}} e premere {{ui:Aggiungi}}:

| Tipo | Cos'è |
| --- | --- |
| Curva Bézier, cerchio Bézier | Passa per i suoi punti; ogni punto ha due maniglie che impostano la direzione della curva |
| Curva NURBS, cerchio NURBS, Percorso | Liscia, tracciata verso i suoi punti (inizia e finisce sui punti estremi); ogni punto ha un peso |
| Testo | Il testo come contorni di lettere piene |

Una nuova curva riceve un tubo sottile in modo che si veda e si possa selezionare; impostare la profondità dello smusso a 0 per avere una curva nuda.

È anche possibile partire da qualcosa di già disegnato: selezionare un arco, un cerchio, un poligono o una curva disegnata nell'area di lavoro Modello e premere {{ui:Crea un oggetto curva}} in {{ui:Informazioni sull'entità}}. Le linee disegnate restano.

## Modificare i punti

Fare doppio clic su un oggetto curva (oppure selezionarlo e scegliere {{ui:Curve}}) per modificarlo.

- Fare clic su un punto o una maniglia ({{key:Shift}} aggiunge o rimuove); trascinarlo per spostarlo. Trascinare su uno spazio vuoto per selezionare con un riquadro.
- {{ui:Estendi}} ({{key:E}}, oppure {{key:Ctrl}}+clic) aggiunge un punto dopo l'estremo selezionato, nel punto del puntatore.
- {{ui:Suddividi}} ({{key:W}}) inserisce un punto tra ogni coppia di vicini selezionati; una Bézier mantiene la sua forma.
- {{ui:Sposta}}, {{ui:Ruota}}, {{ui:Scala}} spostano i punti selezionati con il puntatore (tasti da modellatore {{key:G}} {{key:R}} {{key:S}}, tasti spingi/tira {{key:M}} {{key:Q}} {{key:S}}); fare clic per confermare, {{key:Esc}} per annullare.
- {{ui:Chiudi}} ({{key:C}}) chiude una spline aperta oppure apre una chiusa; {{ui:Inverti}} ({{key:Shift+R}}) la percorre nel senso opposto.
- Maniglie Bézier: {{ui:Leviga}} ({{key:V}}) le dispone per una curva liscia, {{ui:Spigolo}} ({{key:Shift+V}}) le punta verso i vicini, {{ui:Libera}} ({{key:Alt+V}}) le lascia dove le si è messe. Trascinare una maniglia la rende libera.
- {{ui:Bézier}}, {{ui:NURBS}} e {{ui:Poli}} cambiano il tipo delle spline selezionate, mantenendo i punti.

Ogni modifica è un solo passo di annullamento.

## Forma

Le impostazioni sono nel pannello (e in {{ui:Informazioni sull'entità}} nell'area di lavoro Modello):

- **Forma:** le curve 3D possono andare in qualsiasi direzione; una curva piana resta nel suo piano e può essere riempita.
- **Riempi spline chiuse** (piana): i contorni diventano una lastra; un contorno interno a un altro è un foro, quindi le lettere mantengono i loro fori.
- **Estrudi:** metà della larghezza della fascia (curve aperte o 3D), oppure metà dello spessore della lastra (riempita).
- **Profondità smusso** e **arrotondamento:** un tubo tondo lungo la curva (con estrudi: una fascia arrotondata); su una forma riempita, uno spigolo arrotondato.
- **Chiudi le estremità:** tappi su un tubo aperto.
- **Rastrema lungo la curva:** scala in modo uniforme lungo ogni spline, per esempio `1, 0.2` per un corno, `0, 1, 0` per un fuso.
- **Levigatezza** e, per le NURBS, **ordine**: quanto finemente viene tracciata, e quanto è liscia (da 2 dritta … a 6 la più liscia).
- Con punti selezionati: **raggio** (lo spessore del tubo in quel punto, per lo smusso), **inclinazione** (fa ruotare la fascia attorno alla curva) e, per le NURBS, **peso**.

I modificatori funzionano sopra un oggetto curva come su una mesh: una serie lungo la curva, uno specchio, una superficie di suddivisione. Vedere [Modificatori su una mesh](topic:modifiers).

## Gonfiare una curva chiusa

Disegnare il contorno di un cuscino, di una foglia o di un logo morbido e ottenere in un solo passo il solido rigonfio. Aprire un oggetto curva chiuso e piano nell'area di lavoro Curva (un cerchio Bézier, una spline chiusa, un testo come curva) e scegliere {{ui:Gonfia}}; è presente anche nel gruppo Disegna dell'area di lavoro Modello quando è selezionato un solo oggetto curva chiuso e piano.

Un nuovo oggetto compare accanto alla curva mentre un pannello resta aperto; modificarlo in tempo reale, poi {{ui:OK}} lo conserva come un solo passo di annullamento, {{ui:Annulla}} non lascia nulla.

- **Altezza:** una lunghezza, oppure una quota della parte più larga (**Altezza è** una quota: 0,5 rende un cerchio una sfera).
- **Profilo:** Tondo (una lente morbida), Piano in cima (un cuscino con il centro piano) o A punta (una tenda). È più alto dove la forma è più larga e basso sulla punta stretta.
- **Lati:** entrambi i lati, oppure un lato con il dorso piano.
- **Dettaglio:** la spaziatura dei punti. Più piccola è più liscia e genera molti più triangoli; le forme più strette della spaziatura risultano piane.
- **Segui la curva:** se selezionato, modificare la curva ricostruisce la forma. Modificare la forma stessa nell'area di lavoro Mesh o Scultura chiede prima conferma, poi interrompe il collegamento (non può essere ricollegata).

I contorni con fori (un anello, la lettera O) restano aperti al centro. Il risultato è una mesh chiusa senza spigoli aperti, quindi il controllo per la stampa la accetta. Le facce sono triangoli, anche sul bordo. Gonfia rifiuta, con un messaggio e senza creare nulla, una curva aperta, piegata fuori dal suo piano o che si incrocia.

Non ancora implementato: altezze diverse nei punti contrassegnati. Non provato: contorni con più di 5.000 punti e testi con molte piccole isole.

## Trasformare in mesh

{{ui:In mesh}} (nell'area di lavoro Curva oppure in {{ui:Informazioni sull'entità}}, {{ui:Curva in mesh}}) trasforma l'oggetto curva nella mesh che mostra in quel momento; i suoi modificatori restano sopra. Poi modificarla nell'area di lavoro Mesh. Annulla la riporta a curva.

Per ottenere curve da un solido, tagliarlo a livelli con [Contorni](topic:contours-from-objects).

Vedere anche [Mesh](topic:meshes) e [Modificare una mesh](topic:mesh-edit).
