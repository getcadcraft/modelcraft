---
title: Usare ModelCraft con un assistente IA
summary: Consenti al tuo assistente IA o allo script di vedere il modello e creare semplici solidi: permessi, collegamento tramite CadCraft Studio e registro delle attività.
keywords: ia, assistente, agente, mcp, model context protocol, script, automazione, modellazione, box, cilindro, render, coda di render, permessi, disconnetti, attività
from: 43fdc62f
---

## Cosa si impara

Come consentire a un assistente IA (o a uno script scritto dall'utente) di lavorare con ModelCraft, e come decidere a cosa può accedere.

ModelCraft **non ha un'IA propria** e non invia nulla da nessuna parte. Si porta l'assistente: qualsiasi programma che parla il Model Context Protocol (MCP). ModelCraft gli fornisce solo degli strumenti, e si sceglie quali.

## Attivarlo

1. Aprire {{ui:Impostazioni}} (l'ingranaggio nella barra dell'app, oppure {{key:Mod+,}}) e andare alla scheda {{ui:ModelCraft}}.
2. In {{ui:Assistenti}}, spuntare **Consenti agli assistenti IA e agli script di usare ModelCraft**. Resta disattivato finché non si spunta.
3. Scegliere cosa può fare: **Lettura** è spuntato all'inizio; spuntare **Modifica**, **Salva** o **Esporta** solo quando servono.

Gli strumenti fuori dai permessi spuntati non vengono offerti all'assistente, e se ne chiede uno comunque, ModelCraft lo rifiuta e lo annota nel registro delle attività. Disattivare l'interruttore termina subito ogni connessione; {{ui:Reimposta impostazioni di ModelCraft}} lo disattiva anch'esso.

## Collegare l'assistente

Gli assistenti si collegano tramite **CadCraft Studio** sul proprio computer: Studio avvia un piccolo server raggiungibile solo da questo computer, protetto da un token che crea ogni volta che si avvia. In Studio, scegliere {{ui:Collega un assistente}} e copiare indirizzo e token nell'assistente (Studio mostra le impostazioni esatte da incollare). Non condividere mai il token.

:::note
Una scheda del browser non può aprire una connessione per un assistente: nelle app del browser l'interruttore non ha effetto finché non si usa CadCraft Studio sul proprio computer.
:::

## Restare al comando

- **Ogni modifica è un unico passo di annullamento**, etichettato con il nome che l'assistente le ha dato (per esempio "Assistente: box"). {{key:Mod+Z}} annulla nel complesso l'ultima modifica dell'assistente.
- **Si sa quando ne è collegato uno.** Un pulsante nella barra dell'app indica il nome dell'assistente mentre è collegato; fare clic per vedere cosa può fare, o per **Disconnetti**.
- **Attività.** {{ui:Impostazioni}} › {{ui:ModelCraft}} › {{ui:Assistenti}} › {{ui:Attività}} elenca ogni chiamata: quando, quale strumento, eseguita o rifiutata. {{ui:Salva il registro}} ne conserva una copia.

## Cosa può chiedere un assistente

| Strumento | Permesso | Cosa fa |
|---|---|---|
| `app_info`, `model_describe` | Lettura | L'unità del modello, la dimensione e ogni gruppo e componente con la sua posizione, se è un solido chiuso e il suo volume |
| `view_screenshot` | Lettura | Un'immagine della vista 3D così come appare |
| `box_add`, `cylinder_add` | Modifica | Un parallelepipedo o un cilindro come nuovo gruppo, in un luogo e con una dimensione dati da chi lo chiede ("3m", "10'" o un numero nell'unità del modello) |
| `instance_move`, `instances_erase` | Modifica | Sposta o cancella gruppi e componenti |
| `faces_list`, `materials_list` | Lettura | Le facce di un gruppo o della geometria sciolta (direzione, area e centro di ciascuna); i materiali e i colori con cui può dipingere |
| `push_pull` | Modifica | Spinge o tira una faccia, come fa {{ui:Spingi/tira}} |
| `paint` | Modifica | Dipinge facce o un intero gruppo con un colore o un materiale |
| `group_make` | Modifica | Crea un gruppo o un componente da facce e gruppi sciolti |
| `scene_add`, `scene_show` | Modifica | Salva la vista come scena; passa a una scena salvata |
| `mesh_add` | Modifica | Un oggetto mesh da cui partire (cubo, sfera, cilindro …), come lo aggiunge l'area di lavoro {{ui:Mesh}} |
| `modifiers_list`, `modifier_add`, `modifier_set`, `modifier_remove` | Lettura / Modifica | La pila di modificatori di una mesh: specchio, serie, suddivisione, smusso e gli altri; nulla viene applicato in modo definitivo |
| `usd_export` | Esporta | Il modello come OpenUSD (.usda, .usdc o .usdz), come lo scrive il salvataggio del modello in USD ([USD](topic:usd)); in una cartella consentita in Studio, altrimenti come download |
| `render_still` | Esporta | Un'immagine renderizzata della vista o di una scena salvata, come la fa il pulsante {{ui:Render}} della finestra di dialogo {{ui:Render}}, con le impostazioni di render, salvo che ne chieda altre (un preset di scena: esterno, interno, sezione, notte o automatico; veloce o alta qualità, dimensione, campioni, cielo); un PNG che può esaminare, oppure un file PNG, EXR o di render in una cartella consentita in Studio ([Render di un'immagine](topic:render)) |
| `render_queue` | Esporta | Aggiunge immagini di alta qualità alla coda della finestra di dialogo Render (la vista o le scene salvate) ed esegue la coda; le immagini finite vanno in una cartella consentita, oppure restano in {{ui:Coda di render}} della finestra di dialogo Render. Richiede WebGPU |
| `link_push` | Modifica | Aggiorna un modello collegato da un altro programma (vedi [Tenere vivo un modello .3dm](topic:live-3dm-link)) |
| `link_status` | Lettura | Indica se un modello collegato è ancora presente e quando è stato aggiornato l'ultima volta |
| `undo` | Modifica | Annulla i propri passi |

I solidi creati da un assistente entrano come gruppi, quindi non si fondono mai con ciò che si è disegnato. Non esiste uno strumento che salvi il modello: il salvataggio resta a carico dell'utente, ed esportare o renderizzare richiede **Esporta** spuntato. Un render non modifica nulla nel modello; renderizzare una scena salvata sposta la vista su di essa, come fa {{ui:Scene}}.

## Se qualcosa non funziona

- **L'assistente non vede gli strumenti di ModelCraft:** verificare che l'interruttore sia acceso in questa finestra e che la finestra sia aperta in Studio.
- **"Serve il permesso di modifica":** spuntare **Modifica** sotto {{ui:Assistenti}}, poi chiedere di nuovo.
- **Errori "401" o "token":** il token è cambiato (Studio si è riavviato, oppure {{ui:Nuovo token}}). Copiare il nuovo token nelle impostazioni dell'assistente.

## Iniziare da ciò che può fare, e lavori lunghi

Prima di iniziare, un assistente collegato tramite Studio può chiedere una panoramica: quali app sono aperte e accettano assistenti, cosa è consentito in ciascuna, cosa può leggere, modificare, salvare o esportare lo strumento di ogni app (una riga per ciascuno), quali solo verificano, le unità in cui lavora ogni app, i flussi di lavoro pronti che le corrispondono e quali strumenti vanno insieme (per esempio: provare una modifica con un'anteprima, poi eseguire un controllo). È costruita da ciò che le app e gli add-on consentiti offrono in quel momento, quindi non è mai obsoleta.

L'assistente viene anche avvisato quando questo elenco cambia. Quando si apre un'app, si attivano o disattivano assistenti, si cambia ciò che è consentito, o si consentono o revocano gli strumenti di un add-on, un assistente collegato con il comando di connessione di Studio viene avvisato entro pochi secondi e richiede da solo il nuovo elenco. Un assistente che si collega con indirizzo e token vede la modifica alla richiesta successiva.

I lavori lunghi indicano a che punto sono e si possono interrompere. Quando un assistente smette di attendere una chiamata lunga, anche Studio smette di attendere e dice all'app di fermarsi. Una modifica già in corso viene completata, mai lasciata a metà, quindi resta un unico passo che si può annullare. Le note di avanzamento arrivano agli assistenti che usano il server a riga di comando; tramite Studio non ancora.

## Vedi anche

- [Ricette per assistenti IA](common:assistants-recipes): esempi svolti, ciascuno con gli strumenti che usa.
