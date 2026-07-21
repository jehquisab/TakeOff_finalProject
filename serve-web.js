const express = require('express');
const path = require('path');
const app = express();

app.use((req, res, next) => {
  if (req.url.endsWith('.js')) {
    res.type('application/javascript');
  }
  next();
});

app.use(express.static(path.join(__dirname, 'web-assets')));

// Default route → serve globe.html
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'web-assets', 'globe.html'));
});

app.listen(8080, () => {
  console.log('Globe server running at http://localhost:8080');
});
