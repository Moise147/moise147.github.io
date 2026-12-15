# Știri importante

Site: https://moise147.github.io

La fiecare oră, un workflow GitHub Actions rulează `main.py`, care:

1. citește canalele Telegram și feed-urile RSS din `sources.json`;
2. trimite postările recente (ultimele 24 h) unui model AI, care le alege pe cele
   importante, le unește pe cele despre același eveniment, le traduce și le rezumă în română,
   cu scor de importanță 1-10;
3. trimite **alertă** pentru știrile cu importanță ≥ 9 și, o dată pe zi, **rezumatul zilei**;
4. scrie rezultatul în `data.json` și `digest.json`, afișate de `index.html`.

## Configurare (o singură dată)

1. Creează o cheie API pe https://console.anthropic.com și setează-i o limită de cheltuieli.
2. În repo: **Settings → Secrets and variables → Actions → New repository secret**:
   `ANTHROPIC_API_KEY` = cheia.
3. Alege cel puțin un canal de notificări (poți folosi ambele):

   **Telegram**
   - scrie-i lui `@BotFather` comanda `/newbot` și păstrează tokenul → secretul `TELEGRAM_BOT_TOKEN`;
   - trimite orice mesaj botului tău nou, apoi deschide în browser
     `https://api.telegram.org/bot<TOKEN>/getUpdates` și copiază `chat` → `id`
     → secretul `TELEGRAM_CHAT_ID`.

   **ntfy (notificări push, fără cont)**
   - instalează aplicația ntfy, abonează-te la un nume de topic greu de ghicit
     (oricine îl știe poate citi notificările), de exemplu `stiri-x7k2q9m4`;
   - pune același nume în secretul `NTFY_TOPIC`.
4. **Actions → actualizare știri → Run workflow**, cu „Trimite doar o notificare de test" bifat,
   ca să verifici canalul. Apoi rulează din nou, fără bife, pentru prima actualizare.

Opțional, în **Variables**: `NEWS_MODEL` pentru a schimba modelul (implicit `claude-haiku-5-5`).

Fără cheia Anthropic site-ul merge în continuare, dar cu o selecție simplă (cuvinte-cheie),
fără traducere, fără scoruri, fără alerte și fără rezumat.

## Cum funcționează alertele

- Alertă = știre cu importanță ≥ `alerts.min_importance` (implicit 9), apărută în ultimele
  `alerts.max_age_hours` ore (implicit 6). Importanța o dă modelul AI, deci poate greși în
  ambele direcții; știrile doar de pe Telegram sunt marcate „Neverificat".
- Aceeași știre nu este alertată de două ori (`state.json` ține minte linkurile alertate 3 zile).
- La prima rulare cu AI, știrile deja existente sunt memorate fără alertă, ca să nu primești
  un val de mesaje.
- Dacă trimiterea eșuează, alerta se reîncearcă la rularea următoare (cât timp e în fereastră).
- Latența: rularea e orară, deci o alertă poate întârzia până la ~1 oră. Pentru mai repede,
  schimbă `cron` în `.github/workflows/actions.yml` (de exemplu `'*/20 * * * *'`); costă
  proporțional mai multe apeluri API.

## Rezumatul zilnic

Generat o dată pe zi, la prima rulare după ora `digest.hour` (implicit 07:00, fus
`Europe/Bucharest`, ține cont de ora de vară), din știrile deja selectate. Apare în partea de
sus a paginii și se trimite pe canalele de notificări. Pentru unul imediat: **Run workflow**
cu „Generează acum rezumatul zilei" bifat.

## Surse și interese

Editează `sources.json`: canale Telegram, feed-uri RSS, lista de interese (folosită de AI
la decizia „ce e important"), pragurile de alertă, ora rezumatului și cuvintele-cheie pentru
selecția simplă. O sursă care nu răspunde este sărită; vezi în jurnalul rulării ce surse au eșuat.
