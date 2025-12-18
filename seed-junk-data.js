const sqlite3 = require('sqlite3').verbose();
const { open } = require('sqlite');

// Rastgele URL oluştur
function generateRandomUrl() {
    const domains = ['example.com', 'test.com', 'demo.org', 'sample.net', 'junk.io', 'fake.co', 'dummy.dev', 'mock.site'];
    const paths = ['page', 'article', 'post', 'item', 'product', 'category', 'search', 'about', 'contact', 'blog'];
    const params = ['id', 'ref', 'source', 'utm', 'campaign', 'tag', 'filter'];
    
    const domain = domains[Math.floor(Math.random() * domains.length)];
    const path = paths[Math.floor(Math.random() * paths.length)];
    const hasParams = Math.random() > 0.5;
    
    let url = `https://${domain}/${path}`;
    
    if (hasParams) {
        const paramCount = Math.floor(Math.random() * 3) + 1;
        const urlParams = [];
        for (let i = 0; i < paramCount; i++) {
            const param = params[Math.floor(Math.random() * params.length)];
            const value = Math.random().toString(36).substring(7);
            urlParams.push(`${param}=${value}`);
        }
        url += '?' + urlParams.join('&');
    }
    
    return url;
}

async function addJunkData() {
    const db = await open({
        filename: './urls.db',
        driver: sqlite3.Database
    });

    // Tablo yoksa oluştur
    await db.exec(`
        CREATE TABLE IF NOT EXISTS urls (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            url TEXT NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    `);

    const totalRecords = 1000000;
    const batchSize = 100; // Her seferde 100 kayıt ekle (daha hızlı)

    console.log(`${totalRecords} adet junk veri ekleniyor...`);

    const startTime = Date.now();

    // Batch insert için prepared statement
    const stmt = await db.prepare('INSERT INTO urls (url) VALUES (?)');

    for (let i = 0; i < totalRecords; i += batchSize) {
        const batch = [];
        const currentBatchSize = Math.min(batchSize, totalRecords - i);

        for (let j = 0; j < currentBatchSize; j++) {
            batch.push(generateRandomUrl());
        }

        // Batch insert
        await db.exec('BEGIN TRANSACTION');
        for (const url of batch) {
            await stmt.run(url);
        }
        await db.exec('COMMIT');

        const progress = ((i + currentBatchSize) / totalRecords * 100).toFixed(1);
        console.log(`İlerleme: ${i + currentBatchSize}/${totalRecords} (${progress}%)`);
    }

    await stmt.finalize();

    const endTime = Date.now();
    const duration = ((endTime - startTime) / 1000).toFixed(2);

    // Toplam kayıt sayısını kontrol et
    const count = await db.get('SELECT COUNT(*) as count FROM urls');
    console.log(`\n✅ Tamamlandı!`);
    console.log(`Toplam kayıt sayısı: ${count.count}`);
    console.log(`Süre: ${duration} saniye`);

    await db.close();
}

addJunkData().catch(console.error);

