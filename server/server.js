import 'dotenv/config';
import cors from 'cors';
import express from 'express';

const app = express();
const PORT = process.env.PORT || 5177;
const TOKEN = process.env.THENEWSAPI_TOKEN;
const API_BASE = 'https://api.thenewsapi.com/v1/news/all';

app.use(cors());
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'news-reader-proxy' });
});

app.get('/api/news/all', async (req, res) => {
  if (!TOKEN) {
    console.error('[proxy] THENEWSAPI_TOKEN is not configured');
    return res.status(500).json({ error: 'Server misconfiguration: missing API token' });
  }

  const { language = 'en', limit = '3', page = '1', categories, search } = req.query;

  const params = new URLSearchParams({
    api_token: TOKEN,
    language: String(language),
    limit: String(limit),
    page: String(page),
  });

  if (search) {
    params.set('search', String(search));
  } else if (categories) {
    params.set('categories', String(categories));
  }

  const safeUrl = `${API_BASE}?${new URLSearchParams({
    language: String(language),
    limit: String(limit),
    page: String(page),
    ...(search ? { search: String(search) } : {}),
    ...(categories && !search ? { categories: String(categories) } : {}),
  }).toString()}`;

  console.log(`[proxy] GET ${safeUrl}`);

  try {
    const response = await fetch(`${API_BASE}?${params.toString()}`);

    if (response.status === 429) {
      return res.status(429).json({
        error: 'Daily request limit reached. Please try again tomorrow.',
      });
    }

    if (response.status === 401 || response.status === 403) {
      return res.status(response.status).json({
        error: 'TheNewsApi authentication failed. Check your API token.',
      });
    }

    if (!response.ok) {
      const body = await response.text();
      console.error(`[proxy] upstream error ${response.status}: ${body.slice(0, 200)}`);
      return res.status(response.status).json({ error: 'Failed to fetch news from upstream API' });
    }

    const data = await response.json();
    res.json(data);
  } catch (err) {
    console.error('[proxy] fetch error:', err.message);
    res.status(502).json({ error: 'Unable to reach TheNewsApi' });
  }
});

app.listen(PORT, () => {
  console.log(`[server] News proxy listening on http://localhost:${PORT}`);
});
