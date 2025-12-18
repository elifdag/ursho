const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const { open } = require('sqlite');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(express.static('.'));

// Base62 karakter seti
const BASE62 = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';

// ID'yi Base62'ye çevir
function encodeBase62(num) {
    if (num === 0) return '0';
    let result = '';
    while (num > 0) {
        result = BASE62[num % 62] + result;
        num = Math.floor(num / 62);
    }
    return result;
}

// Base62'yi ID'ye çevir
function decodeBase62(str) {
    let num = 0;
    for (let i = 0; i < str.length; i++) {
        num = num * 62 + BASE62.indexOf(str[i]);
    }
    return num;
}

// Veritabanı bağlantısı
let db;

async function initDatabase() {
    db = await open({
        filename: './urls.db',
        driver: sqlite3.Database
    });

    // Tablo oluştur
    await db.exec(`
        CREATE TABLE IF NOT EXISTS urls (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            url TEXT NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);
}

// URL kısaltma endpoint'i
app.post('/api/shorten', async (req, res) => {
    try {
        const { url } = req.body;

        if (!url) {
            return res.status(400).json({ error: 'URL is required' });
        }

        // URL validasyonu
        try {
            new URL(url);
        } catch (e) {
            return res.status(400).json({ error: 'Invalid URL format' });
        }

        // URL'i veritabanına ekle
        const result = await db.run('INSERT INTO urls (url) VALUES (?)', [url]);
        const id = result.lastID;

        // Base62 encoding ile kısa link oluştur
        const shortCode = encodeBase62(id);
        const shortUrl = `${req.protocol}://${req.get('host')}/${shortCode}`;

        res.json({
            id: id,
            originalUrl: url,
            shortUrl: shortUrl,
            shortCode: shortCode
        });
    } catch (error) {
        console.error('Error shortening URL:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Kısa URL'den orijinal URL'e yönlendirme
app.get('/:shortCode', async (req, res) => {
    try {
        const { shortCode } = req.params;

        // Base62 decoding ile ID'yi al
        const id = decodeBase62(shortCode);

        // Veritabanından URL'i bul
        const row = await db.get('SELECT url FROM urls WHERE id = ?', [id]);

        if (!row) {
            return res.status(404).send('URL not found');
        }

        // Orijinal URL'e yönlendir
        res.redirect(row.url);
    } catch (error) {
        console.error('Error redirecting:', error);
        res.status(500).send('Internal server error');
    }
});

// Sunucuyu başlat
async function startServer() {
    await initDatabase();
    app.listen(PORT, () => {
        console.log(`Server is running on http://localhost:${PORT}`);
    });
}

startServer().catch(console.error);

