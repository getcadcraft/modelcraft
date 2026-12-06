---
title: Dividere uno spigolo o una curva in parti uguali
summary: Dividi una linea in parti uguali, oppure dai a un arco o a un cerchio un nuovo numero di segmenti, con lo strumento Dividi.
keywords: dividi, dividi spigolo, parti uguali, segmenti uguali, dividi spigolo, segmenti, suddividi, suddividi spigoli, segmenti dell'arco, segmenti del cerchio, punti lungo una linea
from: d98282af
---

{{ui:Dividi}} divide uno spigolo in parti uguali, con un angolo in ogni taglio. Usare gli angoli per agganciarsi, per iniziare linee oppure per spingere e tirare parti di una faccia.

## Dividere uno spigolo

1. Fare clic su {{ui:Dividi}} nella barra degli strumenti, oppure selezionare uno spigolo e fare clic su {{ui:Dividi…}} in {{ui:Informazioni sull'entità}}.
2. Puntare lo spigolo. I segni mostrano dove saranno i tagli: al centro dello spigolo sono due parti; spostarsi verso un estremo per averne di più.
3. Fare clic per dividerlo nelle parti mostrate. Oppure digitare un numero, come `5` (o `5s`, oppure `/5`), e premere {{key:Enter}}: divide subito.

I pezzi restano selezionati ed è un solo passo di annullamento. Una faccia a cui appartiene lo spigolo mantiene la sua forma e acquisisce i nuovi angoli.

## Dividere un arco o un cerchio

Puntare un segmento qualsiasi di un arco o di un cerchio: si divide tutto insieme.

- Un arco o un cerchio i cui angoli non sono usati da nient'altro, che giace piatto sulla sua faccia, viene **disegnato di nuovo con quel numero di segmenti** sull'arco reale. Le estremità restano dove sono, ed è ancora un'unica curva, quindi si può selezionare con un clic e cambiarne il raggio in {{ui:Informazioni sull'entità}}. Un cerchio a 24 lati diviso in 8 diventa un ottagono.
- Qualsiasi altra curva — il bordo di un cilindro tirato, una curva disegnata con {{ui:Curve}}, un arco con linee unite ai suoi angoli — riceve nuovi angoli a lunghezze uguali lungo di essa, e nulla si sposta.

## Con i tasti da modellatore

Lo strumento è lo stesso con i tasti da modellatore (Impostazioni › ModelCraft › Tasti, oppure lo stile menu Modellatore), dove si trova nel menu {{ui:Mesh}} come {{ui:Suddividi spigoli}}.

## Da sapere

- I numeri digitati vanno da 2 a 1000; spostando il puntatore si arriva fino a 100.
- Una curva disegnata con {{ui:Curve}} mantiene i suoi punti: dopo {{ui:Modifica punti}}, viene disegnata di nuovo a partire da essi e i nuovi angoli scompaiono.

Per tagliare un intero anello di facce invece di un solo spigolo, vedere [Aggiungere una fascia di spigoli con Taglio ad anello](topic:loop-cut). Vedere anche [Disegnare facce con linee, rettangoli, cerchi e archi](topic:draw-faces) e [Digitare misure esatte nel riquadro dei valori](topic:value-box).
