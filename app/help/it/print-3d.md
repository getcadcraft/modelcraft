---
title: Preparare un modello per la stampa 3D
summary: Verifica che un modello sia chiuso e che le facce siano orientate correttamente, controlla dimensione, base e sporgenze, correggi ciò che non va, e scaricalo come STL o 3MF per il tuo slicer.
keywords: stampa 3d, stampa, stampante, stampa, slicer, stl, 3mf, a tenuta d'acqua, chiuso, varietà, solido, fori, rovesciato, sporgenza, supporti, base, piano, millimetri, esporta, correggi, ripara, svuota, dimensione piano, principiante, spessore parete, strumenti di stampa
from: c03f59b2
---

Lo slicer di una stampante 3D ha bisogno di una forma chiusa: nessun foro, ogni faccia rivolta verso l'esterno, nulla che attraversi se stesso. {{ui:Esporta}} › {{ui:Verifica per la stampa 3D (STL o 3MF)…}} cerca esattamente questo prima di scaricare il file.

## Verificare e scaricare

1. Selezionare ciò che si vuole stampare: uno o più gruppi o componenti, oppure alcune facce. Con nulla selezionato, si stampa tutto ciò che è mostrato.
2. Fare clic su {{ui:Esporta}} nel gruppo {{ui:File}}, poi su {{ui:Verifica per la stampa 3D (STL o 3MF)…}}.

   La finestra inizia con una riga: "Pronto per la stampa", quanti problemi risolvere prima di stampare, oppure quanti guardare prima. Ogni problema ha tre parti: cosa non va, perché conta, e cosa fare. Seguono la dimensione in millimetri, il volume, il numero di triangoli e il piano della stampante.

3. Se la finestra elenca cose da correggere, fare clic su {{ui:Correggi ciò che si può correggere}} (vedere sotto). La verifica si riesegue da sola.
4. Fare clic su {{ui:Scarica 3MF}} oppure {{ui:Scarica STL}}.

Ciò che viene stampato è ciò che si vede: le facce nascoste, i gruppi e i componenti nascosti, e tutto ciò che è su un tag nascosto vengono esclusi. Le dimensioni sono sempre in millimetri, l'unità che gli slicer si aspettano, qualunque sia l'unità mostrata dal modello.

:::tip
Preferire 3MF quando il proprio slicer lo legge: mantiene i colori e le unità. STL non ha nessuna delle due cose, e gli slicer presumono i millimetri.
:::

## Cosa verifica il controllo

Questi impediscono una stampa o la rovinano, e fanno dire alla finestra "Non pronto per la stampa":

| Problema | Cosa significa | Cosa fare |
| --- | --- | --- |
| Una faccia su un lato solo | Un foro: uno spigolo ha una faccia da un lato e niente dall'altro | Disegnare la faccia mancante (spesso una linea attraverso il vuoto la chiude), oppure usare {{ui:Correggi}} (sotto) |
| Condivisa da tre o più facce | Le facce si incontrano in una pinna o in un muro dentro un solido | Cancellare la faccia interna |
| Facce rivolte in direzioni opposte | Alcune facce puntano dentro, altre fuori | Selezionare le facce che puntano dentro e fare clic su {{ui:Inverti faccia}} in {{ui:Informazioni sull'entità}} |
| Rovesciato | Un intero pezzo chiuso punta verso l'interno | Selezionarne le facce e invertirle |
| Attraversa se stesso | Un pezzo si piega dentro se stesso | {{ui:Modifica}} › {{ui:Altro}} › {{ui:Interseca con il modello}}, poi cancellare ciò che è dentro. Vedere [Intersecare facce](topic:intersect) |

Questi sono avvisi: il modello si stampa, ma è meglio dare un'occhiata prima.

- **Parti separate che si sovrappongono**, oppure **si toccano faccia a faccia**: gli slicer di solito le uniscono in una sola. Per un file più pulito, unirle con {{ui:Solidi}} › {{ui:Unione}}. Vedere [Strumenti solidi](topic:solids).
- **Nulla giace piatto sul fondo**: ruotare il modello in modo che una faccia poggi sul piano, altrimenti lo slicer aggiungerà supporti o una zattera.
- **Si inclina verso l'esterno più di 45° rispetto alla verticale**: quelle facce hanno bisogno di supporto. La finestra dice quanta superficie ne ha bisogno.
- **Meno di 1 mm di larghezza**: probabilmente modellato nell'unità sbagliata. Controllare l'unità nella barra di stato.

Una parte cava (una forma chiusa dentro un'altra) va bene: le sue facce puntano verso la cavità, e il suo volume viene sottratto.

## Correggere i problemi

Sotto **Dove sono i problemi**, la finestra indica ogni gruppo o componente con qualcosa che non va (le facce sciolte non in un gruppo sono elencate come "Facce non in un gruppo"), con ciò che non va al suo interno. Un componente posizionato più volte viene elencato una sola volta: correggerlo corregge ogni copia.

- {{ui:Mostra}} apre quel gruppo e seleziona gli spigoli e le facce sbagliate, così sono evidenziati.
- {{ui:Correggi ciò che si può correggere}} sistema tutto in una volta: chiude i fori i cui spigoli giacciono piatti, rimuove le facce dentro la forma e gli spigoli vaganti, e gira le facce nel verso giusto verso l'esterno. È un solo passo: {{key:Mod+Z}} lo annulla. La verifica poi si riesegue e mostra ciò che resta.

Ciò che non può correggere (un foro i cui spigoli non giacciono piatti, una parte che attraversa se stessa) resta nell'elenco con ciò che va fatto a mano. {{ui:Ripara}} sotto **Strumenti di stampa** va oltre: chiude i fori che non sono piatti, rimuove i pezzi vaganti e le facce doppie, ed elenca ogni correzione. Vedere [Supporti, spessore delle pareti, svuotamento e riparazione](topic:print-tools#repair). Si può anche correggere un gruppo alla volta: selezionarlo, poi usare {{ui:Mostra problemi}} e {{ui:Correggi}} in {{ui:Informazioni sull'entità}}. Vedere [Strumenti solidi](topic:solids).

## Una parte cava

{{ui:Svuota}} sotto **Strumenti di stampa** svuota una parte fino allo spessore di parete indicato, con fori di scarico dove si fa clic. Vedere [Svuota](topic:print-tools#hollow).

Si può anche disegnare la cavità da sé: un gruppo chiuso dentro la parte, non a contatto con essa, con tutte le sue facce invertite in modo che puntino dentro la cavità. La verifica lo conta come cavità e ne sottrae il volume; non viene elencato come qualcosa da correggere.

## Il piano della stampante

Scegliere la dimensione del piano della stampante in {{ui:Impostazioni}} › {{ui:ModelCraft}} › {{ui:Piano di stampa 3D}}. La verifica avvisa poi quando il modello è più grande del piano, girato in entrambi i sensi. Vedere [Impostazioni](topic:settings#3d-printer-bed).

## Strumenti di stampa

Sotto i risultati della finestra, **Strumenti di stampa** apre {{ui:Anteprima dei supporti}} (dove vanno i supporti e quanti), {{ui:Spessore delle pareti}} (pareti troppo sottili da stampare), {{ui:Svuota}} e {{ui:Ripara}}. Vedere [Supporti, spessore delle pareti, svuotamento e riparazione](topic:print-tools). {{ui:Dividi per la stampa}} taglia un modello troppo grande per il piano in pezzi con connettori e giunti numerati: vedere [Dividere un modello grande per la stampa](topic:print-split). {{ui:Immagine da stampare…}} trasforma una foto in una lastra sottile per una stampante: vedere [Immagine da stampare](topic:picture-to-print). {{ui:Vaso e vasetto…}} crea un vaso o un vasetto per piante stampabile, con un piattino e un coperchio: vedere [Vaso e vasetto](topic:vase-and-pot).

## Non verificato

Il controllo non fa lo slicing: i dettagli troppo sottili per il proprio ugello e i supporti reali sono compito dello slicer. Vedere [Non ancora implementato](topic:not-built-yet#3d-printing).
