# News Reader Server

Express proxy that securely forwards requests to [TheNewsApi](https://www.thenewsapi.com/).

## Setup

1. Copy `.env.example` to `.env`
2. Set `THENEWSAPI_TOKEN` to your API token

```bash
cp .env.example .env
```

## Routes

| Route | Description |
|-------|-------------|
| `GET /api/health` | Health check |
| `GET /api/news/all` | Proxied news feed (language, limit, page, categories or search) |

## Run

```bash
npm run dev
```

Server listens on **port 5177**.

## Security

- The API token is read from `.env` and never sent to the browser.
- Server logs proxied URLs without the token.
