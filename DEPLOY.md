# 🚀 Деплой «Частота 441» на VPS — полная инструкция

Руководство разворачивает **продакшен-стек**: сайт (Fastify), радио (Icecast + Liquidsoap),
Telegram-бот (grammY) — в Docker на VPS, с доменом, HTTPS и обратным прокси.

Время: ~30–40 минут. Уровень: базовое знание терминала Linux.

---

## 1. Что внутри проекта

```
├── docker-compose.yml      # три сервиса: site, radio, bot (профиль bot)
├── docker/                 # Dockerfile сайта и бота
├── radio/                  # конфиги Icecast и Liquidsoap
├── src/                    # весь код: сайт, бот, ИИ, БД, i18n
├── scripts/                # генератор аудио, симулятор бота
├── tests/                  # тесты (node --test)
├── .env.example            # шаблон настроек → копируем в .env
└── DEPLOY.md               # эта инструкция
```

Роли сервисов:

| Сервис | Порт | Что делает |
|---|---|---|
| `site` | 3000 | Fastify-сайт + API, пишет в SQLite |
| `radio` | 8000 | Icecast (вещание) + Liquidsoap (плейлисты) |
| `bot` | — | Telegram-бот, long polling, пишет в ту же SQLite |

База SQLite лежит в общем Docker-томе `data` и используется сайтом и ботом одновременно (WAL).

---

## 2. Требования к VPS

- Ubuntu 22.04 / 24.04 (Debian 12 тоже подходит)
- **1 vCPU, 1 ГБ RAM, 10 ГБ диска** — минимум; 2 ГБ комфортно
- Открытые порты: **22** (SSH), **80, 443** (HTTP/HTTPS для домена)
- Домен (например `freq441.example.com`), A-запись которого указывает на IP сервера.
  Для потока удобно поддомен `stream.example.com` → тот же IP.

---

## 3. Шаг 1 — подготовка сервера

```bash
# обновления и базовые утилиты
apt update && apt upgrade -y
apt install -y curl git unzip ufw

# firewall: наружу только SSH, HTTP, HTTPS
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw enable
```

> Порты 3000 (сайт) и 8000 (Icecast) наружу открывать **не нужно** — на них будет
> смотреть Nginx внутри сервера. Если ты не планируешь Nginx, а хочешь «как есть»,
> открой и их: `ufw allow 3000/tcp` и `ufw allow 8000/tcp` (тогда сайт будет по
> `http://IP:3000`, поток по `http://IP:8000/stream.mp3`).

### Установка Docker

```bash
curl -fsSL https://get.docker.com | sh
docker --version          # должно показать 27.x или новее
docker compose version    # плагин compose v2
```

---

## 4. Шаг 2 — загрузка проекта

**Вариант А — через Git (рекомендую):**

```bash
git clone https://github.com/DippyDingo/fictional-system.git /opt/freq441
cd /opt/freq441
```

**Вариант Б — из архива** (файл `freq441-v1.0.0.zip`):

```bash
mkdir -p /opt/freq441 && cd /opt/freq441
unzip ~/freq441-v1.0.0.zip
```

Дальше все команды выполняются из `/opt/freq441`.

---

## 5. Шаг 3 — настройки (.env)

```bash
cp .env.example .env
nano .env
```

Заполни как минимум эти строки:

```ini
SITE_URL=https://freq441.example.com
# длинная случайная строка: openssl rand -hex 24
API_TOKEN=<сгенерированный-токен>

BOT_TOKEN=<токен от @BotFather — см. шаг 4>
TELEGRAM_ADMIN_IDS=<твой Telegram id через запятую>

# радио
ICECAST_URL=http://radio:8000
PUBLIC_STREAM_URL=https://stream.example.com/stream.mp3

# пароли Icecast (сгенерируй свои: openssl rand -hex 16)
ICECAST_SOURCE_PASSWORD=<НОВЫЙ_ПАРОЛЬ_1>
ICECAST_RELAY_PASSWORD=<НОВЫЙ_ПАРОЛЬ_2>
ICECAST_ADMIN_USER=admin
ICECAST_ADMIN_PASSWORD=<НОВЫЙ_ПАРОЛЬ_2>

# опционально: ИИ-гороскоп настоящим gpt-4o-mini (без ключа — мок-генератор)
OPENAI_API_KEY=
OPENAI_MODEL=gpt-4o-mini

# опционально: S3-хранилище Beget Cloud для фото/аудио
S3_ENDPOINT=
S3_BUCKET=
S3_ACCESS_KEY_ID=
S3_SECRET_ACCESS_KEY=
S3_CDN_BASE_URL=

# демо-контент: 1 — засеять передачи/галерею на пустой БД (для витрины),
# 0 — чистый продакшен без демо-данных
SEED_DEMO=0
```

> `SEED_DEMO=1` удобно, если показываешь проект работодателю: на пустой БД сразу
> появятся 5 передач, выпуски, галерея и заказы. Для «настоящей» станции ставь `0`
> и наполняй контент через админку бота (см. раздел 8).

---

## 6. Шаг 4 — Telegram-бот: получение токена

1. В Telegram открой **@BotFather** → команда `/newbot`
2. Придумай имя (например `Частота 441`) и username (обязательно на `bot`, например `frequency441_bot`)
3. BotFather пришлёт токен вида `1234567890:AAEhBOweik6ad9r_QXMENQjcrGbqCr4K-4s` — вставь его в `.env` как `BOT_TOKEN`
4. Узнай свой числовой id: напиши боту **@userinfobot** — он ответит `Id: 123456789`. Впиши в `TELEGRAM_ADMIN_IDS`
5. (Опционально) Добавь несколько админов через запятую: `TELEGRAM_ADMIN_IDS=111111,222222`

Права админов: модерация заявок, загрузка аудио (→ выпуски) и фото (→ галерея),
рассылка всем подписчикам, статистика (`/admin`).

---

## 7. Шаг 5 — запуск стека

```bash
# сайт + радио
docker compose up -d --build

# добавить бота (отдельный профиль)
docker compose --profile bot up -d --build
```

Проверка:

```bash
docker compose ps                 # все контейнеры Up
curl http://127.0.0.1:3000/api/health   # {"ok":true,...}
curl -I http://127.0.0.1:8000/stream.mp3 # радиопоток (mp3)
docker compose logs -f bot        # "bot polling started" — бот жив
```

Открой `http://IP_СЕРВЕРА:3000` (если открывал порт) — сайт должен работать,
кнопка Play — играть демо-эфир, пока ты не загрузишь музыку (шаг 8).

### Пароли радио

В репозитории паролей нет: конфиги Icecast и Liquidsoap — шаблоны
(`radio/*.template`), которые при старте контейнера заполняются из `.env`.
Перед запуском сгенерируй и впиши в `.env`:

```bash
openssl rand -hex 16   # → ICECAST_SOURCE_PASSWORD
openssl rand -hex 16   # → ICECAST_ADMIN_PASSWORD
```

- `ICECAST_SOURCE_PASSWORD` — с ним Liquidsoap заливает эфир в Icecast (главный пароль)
- `ICECAST_ADMIN_PASSWORD` — вход в админку Icecast (`http://127.0.0.1:8000/admin/`)
- Если пароли не заданы, контейнер radio не стартует и подскажет, что добавить

После смены паролей: `docker compose up -d --build radio`.

---

## 8. Шаг 6 — музыка в эфир

Liquidsoap крутит три плейлиста по времени суток:

| Каталог (в контейнере radio) | Когда играет |
|---|---|
| `/radio/music/day` | 09:00–18:00 UTC |
| `/radio/music/evening` | 18:00–02:00 UTC |
| `/radio/music/jingles` | джинглы/перебивки (02:00–09:00 + вставки) |

Загрузить треки (mp3 44.1 kHz):

```bash
# с локального компьютера:
scp ./музыка/*.mp3 root@IP_СЕРВЕРА:/opt/freq441/music/day/
# на сервере — скопировать в том контейнера:
docker compose cp ./music/. radio:/radio/music/
# Liquidsoap подхватит файлы сам (reload=3600), перезапуск не нужен
```

Либо прямо в контейнер:

```bash
docker compose cp ./track.mp3 radio:/radio/music/evening/track.mp3
```

Проверить, что в эфире: `curl http://127.0.0.1:8000/status-json.xsl` —
там будет `title` текущего трека и число слушателей. Сайт читает тот же
эндпоинт и показывает «Сейчас в эфире» по реальным данным.

> Лицензии: для публичной станции используй треки с разрешением на вещание
> (Creative Commons, Free Music Archive) или своё авторство.

---

## 9. Шаг 7 — домен, HTTPS, красивый адрес

Ставим Nginx + сертификаты:

```bash
apt install -y nginx certbot python3-certbot-nginx
nano /etc/nginx/sites-available/freq441.conf
```

Конфиг:

```nginx
# Сайт
server {
    listen 80;
    server_name freq441.example.com;
    client_max_body_size 100m;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}

# Стрим (отдельный поддомен)
server {
    listen 80;
    server_name stream.example.com;

    location / {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        tcp_nodelay on;
    }
}
```

Включаем и получаем HTTPS:

```bash
ln -s /etc/nginx/sites-available/freq441.conf /etc/nginx/sites-enabled/
nginx -t && systemctl reload nginx
certbot --nginx -d freq441.example.com -d stream.example.com
```

Проверь: `https://freq441.example.com` — сайт, `https://stream.example.com/stream.mp3` — поток.
В `.env` строки `SITE_URL` и `PUBLIC_STREAM_URL` уже должны указывать на эти адреса —
после изменения сделай `docker compose up -d site`.

---

## 10. Шаг 8 — жизнь станции через бота

Команды бота в Telegram:

| Команда/кнопка | Действие |
|---|---|
| `/start` | меню: гороскоп, заказ песни, расписание, отзыв |
| `/subscribe` | утренний гороскоп в 07:00 UTC |
| `/lang` | RU/EN |
| `/admin` | админка (только для `TELEGRAM_ADMIN_IDS`) |

Админка:

- **🎧 Заявки** — одобрить/отклонить заказы песен
- **🎧 аудио от админа** → шаги «название RU → EN → передача» → файл уходит в S3
  (или локальный том), выпуск появляется в архиве на сайте
- **🖼 фото от админа** → подписи RU/EN → публикация в галерею
- **📣 Рассылка** — любое сообщение всем активным подписчикам
- **📊 Статистика** — подписчики, заявки, отзывы, прогнозы

Слушатели: заказ песни попадает в таблицу `song_requests`, одобренные показываются
бегущей строкой на главной; голосовые сообщения летят в хранилище и уведомляют админов.

---

## 11. Обновления и бэкапы

**Обновить проект:**

```bash
cd /opt/freq441
git pull
docker compose up -d --build
docker compose --profile bot up -d --build
```

**Бэкап базы** (SQLite, один файл на томе `data`):

```bash
mkdir -p /opt/freq441/backups
docker run --rm \
  -v freq441_data:/data:ro \
  -v /opt/freq441/backups:/backups \
  alpine sh -c 'cp /data/app.db /backups/app-$(date +%F).db'
```

Крон, например каждый день в 04:00: `crontab -e` →

```cron
0 4 * * * docker run --rm -v freq441_data:/data:ro -v /opt/freq441/backups:/backups alpine sh -c 'cp /data/app.db /backups/app-$(date +\%F).db'
```

**Логи:** `docker compose logs -f site | bot | radio` (структурированные, pino).

---

## 12. Траблшутинг

| Симптом | Причина / решение |
|---|---|
| Бот молчит, лог: `401 Unauthorized` | неверный `BOT_TOKEN` — перепроверь у BotFather |
| Бот: `BOT_TOKEN is not set` | `.env` не заполнен или контейнер не пересоздан: `docker compose --profile bot up -d --build` |
| Кнопка Play тишина, `/stream` 503 | нет музыки и не сгенерировано демо: `docker compose exec site npm run gen:audio` (или залей музыку) |
| «Сейчас в эфире» показывает демо | Icecast недоступен: `curl http://127.0.0.1:8000/status-json.xsl`, смотри `docker compose logs radio` |
| В эфире тишина при живом Icecast | плейлисты пустые — см. шаг 6 (музыка в `/radio/music/...`) |
| Сайт 502 через Nginx | контейнер site не запущен: `docker compose ps`, `docker compose logs site` |
| Radio не стартует, «ICECAST_SOURCE_PASSWORD is not set» | пароли не заданы в `.env` — см. раздел «Пароли радио» |
| Liquidsoap не подключается к Icecast | разные `ICECAST_SOURCE_PASSWORD` — они рендерятся из одного `.env`, пересоздай контейнер: `docker compose up -d --build radio` |
| Гороскоп «mock» при заданном ключе | проверь `OPENAI_API_KEY`/`OPENAI_MODEL`; ключ с OpenRouter — задай и `OPENAI_BASE_URL` |
| Ошибка записи БД | том `data` переполнен или права: `docker volume inspect freq441_data`, место: `df -h` |

---

## 13. Чек-лист продакшена перед «в эфир»

- [ ] `.env`: уникальный `API_TOKEN`, `SEED_DEMO=0`, корректные `SITE_URL`/`PUBLIC_STREAM_URL`
- [ ] Сгенерированы пароли Icecast (`ICECAST_*` в `.env`, `openssl rand -hex 16`)
- [ ] HTTPS получен (certbot), 3000/8000 закрыты файрволом снаружи
- [ ] Бот отвечает, админы прописаны
- [ ] Музыка загружена, `status-json.xsl` показывает трек
- [ ] Настроен крон-бэкап `app.db`

Готово — станция в эфире. 📻
