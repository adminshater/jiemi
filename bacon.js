// server.js
const express = require('express');
const fs = require('fs');
const crypto = require('crypto');
const path = require('path');

const app = express();
app.use(express.json({ limit: '50mb' }));

// 允许跨域
app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Content-Type, X-Data-Hash');
    if (req.method === 'OPTIONS') return res.sendStatus(200);
    next();
});

app.post('/api/survey/sync', (req, res) => {
    const { data, device, timestamp, dataHash } = req.body;
    const clientHash = req.headers['x-data-hash'] || dataHash;
    
    // 计算服务器端哈希
    const serverHash = crypto.createHash('sha256').update(JSON.stringify(data)).digest('hex');
    
    // 验证哈希
    if (clientHash && clientHash !== serverHash) {
        return res.status(400).json({
            success: false,
            verified: false,
            error: 'Hash mismatch',
            client_hash: clientHash,
            server_hash: serverHash
        });
    }
    
    // 保存到文件
    const record = {
        receivedAt: new Date().toISOString(),
        device,
        clientTimestamp: timestamp,
        dataCount: data.length,
        hash: serverHash,
        data
    };
    
    const today = new Date().toISOString().slice(0, 10);
    const filename = `sync_records_${today}.json`;
    let all = [];
    if (fs.existsSync(filename)) {
        all = JSON.parse(fs.readFileSync(filename, 'utf8'));
    }
    all.push(record);
    fs.writeFileSync(filename, JSON.stringify(all, null, 2));
    
    // 保存设备数据
    const deviceDir = './devices';
    if (!fs.existsSync(deviceDir)) fs.mkdirSync(deviceDir);
    const deviceFile = path.join(deviceDir, `${device.replace(/[^a-zA-Z0-9_-]/g, '_')}.json`);
    let deviceData = [];
    if (fs.existsSync(deviceFile)) {
        deviceData = JSON.parse(fs.readFileSync(deviceFile, 'utf8'));
    }
    deviceData.push(record);
    fs.writeFileSync(deviceFile, JSON.stringify(deviceData, null, 2));
    
    res.json({
        success: true,
        verified: true,
        message: `已接收 ${data.length} 条数据`,
        hash: serverHash
    });
});

app.listen(3000, () => console.log('服务器运行在 http://localhost:3000'));
