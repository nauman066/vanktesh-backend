const express = require('express');
const cors = require('cors');
const fetch = (...args) => import('node-fetch').then(({default: fetch}) => fetch(...args));

const app = express();
app.use(cors());

// Auto-cache refresh every 5 min
let ratesCache = null;
let lastFetch = 0;

async function getRates() {
  const now = Date.now();
  if (ratesCache && (now - lastFetch) < 300000) return ratesCache;

  try {
    const [goldRes, silverRes] = await Promise.all([
      fetch('https://www.goldapi.io/api/XAU/INR'),
      fetch('https://www.goldapi.io/api/XAG/INR')
    ]);

    let goldPrice = 7245; // fallback ₹/gram (24K)
    let silverPrice = 86.2; // fallback ₹/10g

    if (goldRes.ok) {
      const g = await goldRes.json();
      goldPrice = Math.round(g.price / 31.1035); // per gram
    }
    if (silverRes.ok) {
      const s = await silverRes.json();
      silverPrice = Math.round((s.price * 32.15) / 100); // ₹ per 10g
    }

    ratesCache = {
      gold24: goldPrice * 10,       // ₹ per 10g
      gold22: Math.round(goldPrice * 22 / 24 * 10),
      silver: silverPrice,          // ₹ per 10g
      diamond: 548000               // ₹ per carat
    };
    lastFetch = now;
    return ratesCache;
  } catch (e) {
    return { gold24: 72450, gold22: 66413, silver: 862, diamond: 548000 };
  }
}

app.get('/api/rates', async (req, res) => {
  const r = await getRates();
  res.json({
    '24K GOLD': `₹${r.gold24}/10g`,
    '22K GOLD': `₹${r.gold22}/10g`,
    'SILVER': `₹${r.silver}/10g`,
    'DIAMOND (1ct)': `₹${r.diamond.toLocaleString('en-IN')}`
  });
});

app.get('/api/gold-rate', async (req, res) => {
  const r = await getRates();
  res.json({ rate: r.gold22 }); // 22K rate per 10g
});

app.get('/health', (req, res) => res.json({ ok: true }));

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log('✅ Backend ready'));
