# Știri importante

Site: https://moise147.github.io

La fiecare 30 de minute, un workflow GitHub Actions rulează `main.py`, care:

1. citește canalele Telegram și feed-urile RSS din `sources.json`;
2. rulează modelul AI local **Qwen2.5 3B** prin Ollama pentru a alege știrile importante,
   a uni poveștile despre același eveniment, a traduce și a rezuma în română;
3. trimite **alertă** pentru știrile cu importanță ≥ 9 și, o dată pe zi, **rezumatul zilei**;
4. scrie rezultatul în `data.json` și `digest.json`, afișate de `index.html`;
5. adaugă în `news_archive.txt` doar știrile noi, fără subiecte repetate.

## Configurare locală

Instalează Ollama, apoi descarcă modelul implicit:

```powershell
ollama pull qwen2.5:3b
ollama serve
```

Într-un alt terminal:

```powershell
pip install -r requirements.txt
python main.py
```

Pentru un alt model Ollama, setează `NEWS_MODEL`:

```powershell
$env:NEWS_MODEL="qwen2.5:3b"
$env:OLLAMA_HOST="http://127.0.0.1:11434"
python main.py
```

Pentru a dezactiva temporar Ollama:

```powershell
$env:AI_DISABLED="true"
python main.py
```

Fără Ollama, site-ul produce în continuare date prin selecția euristică, fără traducere,
scoruri AI, alerte sau rezumat.

## Configurare în GitHub Actions

Workflow-ul instalează Ollama, descarcă `qwen2.5:3b` și rulează modelul la fiecare execuție.
Nu este necesară nicio cheie API sau secret pentru model.

În **Variables** poți seta opțional:

- `NEWS_MODEL` — numele modelului Ollama, implicit `qwen2.5:3b`.

Pentru notificări, setează cel puțin un canal în **Settings → Secrets and variables → Actions**:

**Telegram**
- creează un bot cu `@BotFather` și pune tokenul în `TELEGRAM_BOT_TOKEN`;
- copiază chat id-ul în `TELEGRAM_CHAT_ID`.

**ntfy**
- abonează-te la un topic greu de ghicit;
- pune acel nume în `NTFY_TOPIC`.

Rulați **Actions → actualizare știri → Run workflow** pentru prima actualizare.

## Cum funcționează alertele

- Alertă = știre cu importanță ≥ `alerts.min_importance` (implicit 9), apărută în ultimele
  `alerts.max_age_hours` ore (implicit 6).
- Aceeași știre nu este alertată de două ori (`state.json` ține minte linkurile 3 zile).
- La prima rulare cu AI, știrile existente sunt memorate fără alertă.
- Știrile marcate „unverified” provin exclusiv din Telegram.

## Rezumatul zilnic

Rezumatul este generat o dată pe zi, după ora `digest.hour` (implicit 07:00,
`Europe/Bucharest`). Poți bifarea „Generează acum rezumatul zilei” la rularea manuală.

## Surse și interese

Editează `sources.json` pentru canale Telegram, feed-uri RSS, interese, pragurile de alertă,
ora rezumatului și cuvintele-cheie pentru fallback-ul simplu.

## Cache-ul modelului Ollama

GitHub Actions păstrează modelul în cache-ul Actions, nu în repository:

- prima rulare descarcă `qwen2.5:3b`;
- rulările următoare restaurează modelul din cache;
- Ollama nu descarcă din nou modelul când cheia cache rămâne aceeași;
- cache-ul este gestionat automat de GitHub și poate fi evitat/invalidat din **Actions → Caches**;
- modificarea cheii `v1` din workflow va crea un cache nou și va provoca o singură redescărcare.

Pentru a schimba modelul, setează variabila `NEWS_MODEL` în GitHub Actions și modifică cheia cache.
