---
title: Modellare su una planimetria da DWG o DXF
summary: Porta una planimetria o una pianta CAD come linee sul terreno, rispondi alla domanda sulle unità, e ricalcala in facce e masse.
keywords: planimetria, dwg, dxf, cad, importa, schizzo, foto di schizzo, schizzo a mano, schizzo su tovagliolo, foto, carta, colori penna, blocchi dinamici, stati di visibilità, testo, tratteggio, spline, ellisse, faccia 3d, ricalca, pianta, lotto, confine di proprietà, unità, sottofondo, contesto, colori penna
from: ce2ad137
---

ModelCraft può portare le linee di un disegno CAD 2D, una planimetria o una pianta, e disporle sul terreno, così da poter modellare sopra di esse.

## Importare il disegno

1. Fare clic su {{ui:Importa}} nel gruppo {{ui:File}} (oppure trascinare il file sulla vista 3D).
2. Scegliere un file `.dwg` o `.dxf`.

   Un DWG grande richiede un momento: la barra di stato dice "Lettura di plan.dwg…" finché non è dentro.

3. Se il disegno non dice quali siano le sue unità, una finestra intitolata "Unità del disegno" chiede: "Quanto vale un'unità del disegno?" Scegliere {{ui:Pollici}}, {{ui:Piedi}}, {{ui:Millimetri}} oppure {{ui:Metri}}. Le planimetrie statunitensi sono di solito in piedi, le piante architettoniche in pollici, e le planimetrie metriche in millimetri.

   Il disegno arriva come un gruppo di spigoli sul terreno, selezionato, e la vista si avvicina per mostrarlo. La barra di stato dice quanti spigoli sono arrivati, per esempio "Importato site.dwg: 1697 spigoli sul terreno, in un gruppo. Esplodilo per disegnarci direttamente sopra."

## Cosa arriva

- Linee, polilinee (incluse le loro curve), cerchi e archi, e blocchi con tutto ciò che contengono, dallo **spazio modello** soltanto. Le curve diventano brevi pezzi dritti.
- Linee, polilinee, archi, cerchi, ellissi e spline atterrano piatte sul terreno, come spigoli.
- I **tratteggi** diventano facce sul terreno, con le loro isole come fori, così si può spingere/tirare un'area tratteggiata subito.
- Le **facce 3D** e i riempimenti solidi diventano facce; le facce 3D mantengono le loro altezze.
- Il **testo** (testo su una riga, testo multilinea e valori di attributo) viene disegnato come spigoli in un semplice lettering a tratto singolo, all'altezza, all'angolo e all'allineamento propri del testo. Il suo carattere non è quello del disegno, quindi le parole possono risultare un po' più lunghe o più corte. I caratteri per cui il lettering non ha una forma vengono disegnati come piccole caselle e contati.
- Le **quote** vengono disegnate come le mostra il disegno (le loro linee, frecce e testo, come spigoli e facce).
- I **blocchi dinamici** arrivano come li mostra il disegno: ogni blocco posizionato nello stato di visibilità in cui è stato salvato, e solo le linee di quello stato. La barra di stato li elenca con gli stati mostrati e gli altri stati che ciascuno ha, per esempio "Receptacle mostrato come Duplex ×38, GFI ×7 (stati: Duplex, GFI)". ModelCraft non cambia stato.
- I **solidi 3D, regioni e corpi** (i dati ACIS del disegno) arrivano come gruppi propri: un solido chiuso come solido, una regione o un corpo aperto come facce. Le facce piane arrivano intere; le facce curve (cilindri, coni, sfere, tori, semplici superfici spline) come piccoli triangoli con spigoli morbidi tra di essi, così si vedono solo gli spigoli propri del solido. Una faccia su un altro tipo di superficie viene lasciata fuori ed elencata: "Non ancora disegnato (solidi 3D): …".
- Non importati: punti, tabelle, multiruote, immagini e altri tipi di oggetto. La barra di stato li elenca per tipo, come "Non importato: 12 POINT." Anche ciò che sta su un layout (spazio carta) viene lasciato fuori, senza essere elencato.
- I layer non vengono mantenuti: tutte le linee arrivano allo stesso modo.

Se il disegno è lontano dalla sua origine (coordinate di piano statale, per esempio), viene comunque importato, ma può atterrare lontano dall'origine di ModelCraft. I disegni che superano i 10.000 km dalla loro origine vengono rifiutati: spostare prima il disegno più vicino a 0,0 nel programma CAD.

## Come vengono disegnate le facce curve dei solidi 3D

Quando il DWG o il DXF contengono solidi 3D di un altro programma, l'importazione chiede {{ui:Facce curve dei solidi 3D}} prima di leggerli: **Grossolano** (15° tra i pezzi, meno triangoli), **Normale** (7,5°, come prima), **Fine** (3,75°, più tondo, più pesante) oppure **Personalizzato** con tre limiti: l'angolo tra pezzi vicini in gradi, la distanza dalla faccia vera e lo spigolo più lungo, entrambi nelle unità del file (0 significa nessun limite). La finestra dice circa quanti triangoli comporta la scelta, e la barra di stato dice quanti ne sono arrivati. Le facce piane non cambiano mai, e le facce si incontrano sempre senza spazi.

Se una scelta molto fine supererebbe 2 milioni di triangoli per un solido, l'importazione dice "Limite raggiunto", indica l'impostazione che ha usato al suo posto e non lascia fuori nessuna faccia. La scelta viene conservata nelle impostazioni di ModelCraft (Impostazioni › ModelCraft), non scritta nel file. Una scelta più fine rende il modello più pesante. Non viene offerta per STEP né per altri formati 3D, né per singolo solido.

## Ricalcare in facce

Le linee importate raramente si chiudono in modo pulito in facce da sole. Due modi per lavorare:

**Tenere la pianta come sottofondo (consigliato)**

1. Lasciare la pianta come gruppo proprio.
2. Disegnare il proprio edificio sopra con {{ui:Rettangolo}} e {{ui:Linea}}, agganciandosi agli angoli della pianta ("Estremo") e ai suoi spigoli ("Su spigolo").
3. Spingere/tirare le proprie facce verso l'alto. La pianta resta intatta sotto, e si può cancellare l'intero gruppo più tardi con un solo clic.

L'aggancio funziona tra i gruppi: ci si può agganciare agli angoli della pianta senza aprirla.

**Disegnare sulle linee proprie della pianta**

1. Selezionare il gruppo della pianta e fare clic su {{ui:Esplodi}}. Le sue linee diventano spigoli sciolti.
2. Dove un contorno chiuso dovrebbe essere una faccia, disegnare una linea sopra uno qualsiasi dei suoi spigoli con {{ui:Linea}}, da angolo ad angolo. Quando il contorno è chiuso e piatto, la faccia di solito si riempie. Se non lo fa, cercare un vuoto o una sovrapposizione nel contorno e disegnare sopra di esso.
3. Spingere/tirare.

Questo funziona meglio su una pianta pulita. Su un rilievo affollato, ricalcare sopra è più veloce.

## Problemi

- "Questo è un DXF binario. Salvarlo come DXF ASCII e riprovare." Salvare di nuovo il DXF dal programma CAD come ASCII (testo).
- "…non ha linee, archi o cerchi nello spazio modello da importare." Il disegno è probabilmente tutto nei layout, oppure è tutto testo e tratteggi.
- "Questo disegno non può essere letto (…). Potrebbe essere danneggiato, oppure salvato in una versione DWG che il lettore non gestisce…" Le parentesi dicono perché, per esempio "La versione DWG AC1009 non è supportata". Salvarlo come DXF, oppure come DWG da AutoCAD 2000 a 2018, dal programma CAD.
- La pianta ha la dimensione sbagliata: si è scelta l'unità sbagliata. Annullare ({{key:Mod+Z}}) e importare di nuovo, oppure [scalare](topic:rotate-scale) il gruppo del fattore giusto (12 tra piedi e pollici, 25,4 tra pollici e millimetri).

Per trasformare le linee di livello in terreno da scolpire, vedere [Terreno](topic:terrain).

## Da una foto di uno schizzo a mano

**File › Importa la foto di uno schizzo…** prende una foto di uno schizzo su carta (JPEG, PNG o TIFF; va bene direttamente da un telefono) e crea lo stesso tipo di spigoli sul terreno. Dire quale carta è (oppure lasciare che la trovi, presa come A4) e la scala dello schizzo, per esempio 1 : 100. Il bordo del foglio viene trovato e la foto raddrizzata, l'inchiostro viene ricalcato in linee e archi, e ogni colore di penna (nero, rosso, blu, verde) diventa un gruppo proprio con un tag (**Schizzo nero**, **Schizzo rosso**, …), tutto dentro un unico gruppo con il nome della foto. È un solo passo di annullamento, e tutto avviene su questo computer: non viene inviato nulla da nessuna parte.

Quando non si trova alcun bordo di carta, l'intera foto viene presa come foglio e la riga di stato lo dice: misurare qualcosa che si conosce e scalare il gruppo se è sbagliato. Ricalcare le linee in facce come sopra.
