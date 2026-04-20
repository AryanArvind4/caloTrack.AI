const https = require('https');
https.get('https://world.openfoodfacts.org/cgi/search.pl?search_terms=boiled%20egg&json=1&page_size=1', { headers: { 'User-Agent': 'CaloTrackAI/1.0 (aryan010420@gmail.com)' } }, (res) => {
  let body = '';
  res.on('data', chunk => body += chunk);
  res.on('end', () => {
    const json = JSON.parse(body);
    const prod = json.products[0];
    console.log(JSON.stringify({
      image_small_url: prod.image_small_url,
      nutriments: prod.nutriments
    }, null, 2));
  });
});
