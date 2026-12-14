import json
import re
from datetime import datetime, timedelta, timezone

import requests
from bs4 import BeautifulSoup
from transformers import AutoModelForSeq2SeqLM, AutoTokenizer

CHANNELS = ["kpszsu", "AMK_Mapping", "southfronteng", "kiber_boroshno"]
MAX_MESSAGES = 20      # cele mai noi postări citite din fiecare canal
MAX_PER_CHANNEL = 3
MAX_NEWS_ITEMS = 10
MAX_AGE = timedelta(hours=24)

# Totul trece prin engleză: (uk/ru -> en) -> rezumat -> ro
TO_EN = {"uk": "Helsinki-NLP/opus-mt-uk-en", "ru": "Helsinki-NLP/opus-mt-ru-en"}
SUMMARIZER = "sshleifer/distilbart-cnn-12-6"
EN_RO = "Helsinki-NLP/opus-mt-en-ro"

_models = {}


def run_model(name, text, **options):
    if name not in _models:
        _models[name] = (AutoTokenizer.from_pretrained(name),
                         AutoModelForSeq2SeqLM.from_pretrained(name))
    tokenizer, model = _models[name]
    inputs = tokenizer(text, return_tensors="pt", truncation=True, max_length=512)
    output = model.generate(**inputs, **options)
    return tokenizer.decode(output[0], skip_special_tokens=True).strip()


def detect_language(text):
    letters = re.findall(r"[^\W\d_]", text.lower())
    cyrillic = [c for c in letters if "\u0400" <= c <= "\u04ff"]
    if len(cyrillic) <= len(letters) / 2:
        return "en"
    ukr = sum(c in "іїєґ" for c in cyrillic)
    rus = sum(c in "ыэъё" for c in cyrillic)
    return "uk" if ukr > rus else "ru"


def summarize_in_romanian(text):
    lang = detect_language(text)
    if lang in TO_EN:
        # pe linii, ca textele lungi să nu fie tăiate
        text = " ".join(run_model(TO_EN[lang], line, max_length=512)
                        for line in text.splitlines() if line.strip())
    if len(text.split()) >= 60:
        text = run_model(SUMMARIZER, text, min_length=30, max_length=100)
    # propoziție cu propoziție: modelele Marian pot omite text lung
    sentences = re.split(r"(?<=[.!?])\s+", text)
    return " ".join(run_model(EN_RO, s, max_length=512) for s in sentences if s.strip())


def parse_messages(html, channel):
    soup = BeautifulSoup(html, "html.parser")
    messages = []
    for message in soup.select("div.tgme_widget_message"):
        body = message.select_one("div.tgme_widget_message_text:not(.js-message_reply_text)")
        link = message.select_one("a.tgme_widget_message_date")
        time = link.select_one("time[datetime]") if link else None
        if not (body and time):
            continue
        for br in body.find_all("br"):
            br.replace_with("\n")
        messages.append({
            "original": body.get_text().strip(),
            "link": link.get("href"),
            "date": datetime.fromisoformat(time["datetime"]),
            "source": channel,
        })
    return messages


def scrape_messages(channel):
    url = f"https://t.me/s/{channel}"
    try:
        response = requests.get(url, headers={"User-Agent": "Mozilla/5.0"}, timeout=10)
        response.raise_for_status()
        return parse_messages(response.text, channel)
    except Exception as e:
        print(f"Eroare la {url}: {e}")
        return []


def select_recent(messages, now):
    recent = [m for m in messages[-MAX_MESSAGES:] if now - m["date"] <= MAX_AGE]
    unique = list({m["original"].lower(): m for m in recent}.values())
    return sorted(unique, key=lambda m: m["date"], reverse=True)[:MAX_PER_CHANNEL]


def main():
    now = datetime.now(timezone.utc)
    scraped = {c: scrape_messages(c) for c in CHANNELS}
    if not any(scraped.values()):
        raise SystemExit("Nu am putut citi niciun canal; data.json rămâne neschimbat.")

    selected = [m for msgs in scraped.values() for m in select_recent(msgs, now)]
    selected.sort(key=lambda m: m["date"], reverse=True)

    news = []
    for msg in selected:
        if len(news) == MAX_NEWS_ITEMS:
            break
        try:
            summary = summarize_in_romanian(msg["original"])
        except Exception as e:
            print(f"Eroare la procesarea {msg['link']}: {e}")
            continue
        if summary:
            news.append({"summary": summary, "link": msg["link"],
                         "source": msg["source"], "date": msg["date"].isoformat()})

    if selected and not news:
        raise SystemExit("Toate procesările au eșuat; data.json rămâne neschimbat.")

    with open("data.json", "w", encoding="utf-8") as f:
        json.dump({"news": news, "script_run_time": now.isoformat()},
                  f, ensure_ascii=False, indent=2)
    print(f"Salvate {len(news)} știri.")


if __name__ == "__main__":
    main()
