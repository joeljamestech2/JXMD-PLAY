const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const UPSTREAM_API = 'https://ytv.xspace-tech.eu.cc';

app.use(cors());
app.use(express.json());

// Proxy JSON requests cleanly to the XCASPER SPACE API
async function proxyJson(req, res, targetPath) {
  try {
    const url = new URL(targetPath, UPSTREAM_API);
    for (const [key, value] of Object.entries(req.query)) {
      if (value !== undefined && value !== '') {
        url.searchParams.set(key, value);
      }
    }

    const upstreamRes = await fetch(url.toString(), {
      headers: {
        'User-Agent': 'JXM-PLAY/1.0',
        Accept: 'application/json'
      }
    });

    const contentType = upstreamRes.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      const text = await upstreamRes.text();
      return res.status(upstreamRes.status).send(text);
    }

    const data = await upstreamRes.json();
    return res.status(upstreamRes.status).json(data);
  } catch (err) {
    return res.status(502).json({
      success: false,
      error: 'Upstream API request failed',
      details: err.message
    });
  }
}

// Core API Routes
app.get('/api/health', (req, res) => proxyJson(req, res, '/api/health'));
app.get('/api/search', (req, res) => proxyJson(req, res, '/api/search'));
app.get('/api/suggestions', (req, res) => proxyJson(req, res, '/api/suggestions'));
app.get('/api/home', (req, res) => proxyJson(req, res, '/api/home'));
app.get('/api/player', (req, res) => proxyJson(req, res, '/api/player'));
app.get('/api/next', (req, res) => proxyJson(req, res, '/api/next'));
app.get('/api/captions', (req, res) => proxyJson(req, res, '/api/captions'));
app.get('/api/transcript', (req, res) => proxyJson(req, res, '/api/transcript'));
app.get('/api/download', (req, res) => proxyJson(req, res, '/api/download'));

// Supports bare ID, watch URL, or youtu.be link
app.get('/api/video/*', (req, res) => {
  const rawId = req.originalUrl.replace(/^\/api\/video\//, '').split('?')[0];
  return proxyJson(req, res, `/api/video/${rawId}`);
});

// Supports UC... ID, @handle, or encoded full channel URL
app.get('/api/channel/*', (req, res) => {
  const rawChannel = req.originalUrl.replace(/^\/api\/channel\//, '').split('?')[0];
  return proxyJson(req, res, `/api/channel/${rawChannel}`);
});

// Playlist contents (up to 100 videos)
app.get('/api/playlist/:id', (req, res) =>
  proxyJson(req, res, `/api/playlist/${encodeURIComponent(req.params.id)}`)
);

// Download endpoint: resolves JSON if &info=1, otherwise redirects to stream directly
app.get('/api/download/:id', (req, res) => {
  const url = new URL(`/api/download/${encodeURIComponent(req.params.id)}`, UPSTREAM_API);
  for (const [key, value] of Object.entries(req.query)) {
    if (value !== undefined && value !== '') {
      url.searchParams.set(key, value);
    }
  }

  if (req.query.info === '1') {
    return proxyJson(req, res, url.pathname + url.search);
  }

  return res.redirect(302, url.toString());
});

// Serve Frontend
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`JXM PLAY running at http://localhost:${PORT}`);
  });
}

module.exports = app;
