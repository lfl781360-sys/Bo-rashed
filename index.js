const { 
    default: makeWASocket, 
    useMultiFileAuthState, 
    DisconnectReason, 
    fetchLatestBaileysVersion, 
    jidDecode, 
    delay,
    makeCacheableSignalKeyStore
} = require("@whiskeysockets/baileys");
const pino = require('pino');
const { Boom } = require('@hapi/boom');
const fs = require('fs-extra');
const chalk = require('chalk');
const http = require('http');
const config = require('./config');

// --- خادم ويب مصغر لإبقاء البوت مستيقظاً على Render ---
const port = process.env.PORT || 3000;
http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Negan Bot is Running! 🧟‍♂️\nStatus: Active and Waiting for Connection');
}).listen(port, () => {
    console.log(chalk.cyan(`[+] Web Server is live on port: ${port}`));
});

async function startBot() {
    console.log(chalk.blue("[!] Starting Negan Bot..."));
    
    const sessionPath = './session';
    
    // التأكد من وجود المجلد
    if (!fs.existsSync(sessionPath)) {
        fs.mkdirSync(sessionPath);
    }

    const { state, saveCreds } = await useMultiFileAuthState(sessionPath);
    const { version } = await fetchLatestBaileysVersion();

    const client = makeWASocket({
        version,
        logger: pino({ level: 'silent' }),
        printQRInTerminal: true, // تفعيل QR في حالة عدم وجود Pairing Code
        auth: {
            creds: state.creds,
            keys: makeCacheableSignalKeyStore(state.keys, pino({ level: 'silent' })),
        },
        browser: ["Negan Bot", "Chrome", "1.0.0"],
        syncFullHistory: false,
        markOnlineOnConnect: true,
        connectTimeoutMs: 60000,
        defaultQueryTimeoutMs: 0,
        keepAliveIntervalMs: 10000,
        generateHighQualityLinkPreview: true
    });

    // طلب رمز الاقتران إذا لم تكن هناك جلسة مسجلة
    if (!client.authState.creds.registered) {
        const phoneNumber = config.ownerNumber.replace(/[^0-9]/g, '');
        if (phoneNumber) {
            // تقليل وقت الانتظار من 10 ثوانٍ إلى 3 ثوانٍ لسرعة الربط
            await delay(3000); 
            try {
                const code = await client.requestPairingCode(phoneNumber.trim());
                console.log(chalk.black(chalk.bgCyan(`\n--- كود الربط الخاص بك: ${code} ---`)));
                console.log(chalk.magenta(`قم بإدخال الكود في واتساب (الأجهزة المرتبطة > ربط برقم هاتف)\n`));
            } catch (error) {
                console.log(chalk.red(`[-] فشل طلب الكود، جاري مسح الجلسة القديمة للمحاولة مجدداً...`));
                fs.emptyDirSync(sessionPath); // مسح تلقائي لتجنب التكرار
            }
        }
    }

    client.ev.on('creds.update', saveCreds);

    client.ev.on('connection.update', async (update) => {
        const { connection, lastDisconnect } = update;
        if (connection === 'close') {
            let reason = new Boom(lastDisconnect?.error)?.output.statusCode;
            let errorMsg = lastDisconnect?.error?.message || '';
            
            console.log(chalk.red(`[!] Connection closed. Reason: ${reason} | Error: ${errorMsg}`));
            
            // معالجة متقدمة لخطأ Bad MAC أو الجلسة التالفة
            if (errorMsg.includes('Bad MAC') || errorMsg.includes('Stream Errored') || reason === 411 || reason === DisconnectReason.badSession) {
                console.log(chalk.red("[-] Session Corrupted (Bad MAC/Bad Session). Deleting session and restarting..."));
                try {
                    fs.rmSync(sessionPath, { recursive: true, force: true });
                    fs.mkdirSync(sessionPath);
                } catch (e) {
                    fs.emptyDirSync(sessionPath);
                }
                startBot();
            } else if (reason === DisconnectReason.loggedOut) { 
                console.log(chalk.red("[-] Logged out. Deleting session and restarting..."));
                try {
                    fs.rmSync(sessionPath, { recursive: true, force: true });
                    fs.mkdirSync(sessionPath);
                } catch (e) {
                    fs.emptyDirSync(sessionPath);
                }
                startBot();
            } else if (reason === DisconnectReason.restartRequired) {
                startBot();
            } else { 
                startBot(); 
            }
        } else if (connection === 'open') {
            console.log(chalk.green('\n[+] Negan Bot Connected Successfully! ✅\n'));
        }
    });

    client.ev.on('messages.upsert', async chatUpdate => {
        try {
            const mek = chatUpdate.messages[0];
            if (!mek.message) return;
            const m = serialize(client, mek);
            require('./negan')(client, m, chatUpdate);
        } catch (err) {
            console.log(err);
        }
    });

    return client;
}

function serialize(client, m) {
    if (!m) return m;
    if (m.key) {
        m.id = m.key.id;
        m.chat = m.key.remoteJid;
        m.fromMe = m.key.fromMe;
        m.sender = jidDecode(m.fromMe ? client.user.id : m.participant || m.key.participant || m.chat || '')?.user || '';
        if (m.sender && !m.sender.includes('@')) m.sender += '@s.whatsapp.net';
    }
    if (m.message) {
        m.mtype = Object.keys(m.message)[0];
        m.body = m.message.conversation || m.message[m.mtype]?.caption || m.message[m.mtype]?.text || m.mtype;
    }
    m.reply = (text) => client.sendMessage(m.chat, { text: text }, { quoted: m });
    return m;
}

process.on('uncaughtException', (err) => {
    console.log(chalk.red(`[!] Uncaught Exception: ${err.message}`));
    if (err.message.includes('Bad MAC')) {
        fs.emptyDirSync('./session');
        process.exit(1); // سيقوم Render بإعادة التشغيل تلقائياً
    }
});

process.on('unhandledRejection', (reason, promise) => {
    console.log(chalk.red(`[!] Unhandled Rejection: ${reason}`));
});

startBot();
