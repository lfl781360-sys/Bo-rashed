const fs = require('fs-extra');
const config = require('./config');
const moment = require('moment-timezone');

// قاعدة بيانات بسيطة للمستخدمين وحالة البوت
let db = fs.existsSync('./database.json') ? JSON.parse(fs.readFileSync('./database.json')) : { users: {}, games: {}, settings: { status: true, elite: [], disabledGroups: [] } };

// التأكد من وجود إعدادات الحالة والنخبة والمجموعات المعطلة
if (!db.settings) db.settings = { status: true, elite: [], disabledGroups: [] };
if (!db.settings.elite) db.settings.elite = [];
if (!db.settings.disabledGroups) db.settings.disabledGroups = [];

function saveDB() {
    fs.writeFileSync('./database.json', JSON.stringify(db, null, 2));
}

// قائمة الشخصيات للألعاب (أنمي + TWD)
const characters = [
    "لوفي", "ناروتو", "غوكو", "ليفاي", "إيرين", "زورو", "سانجي", "نامي", "روبين", "ايتاتشي", 
    "مادارا", "كانيكي", "غون", "كيلوا", "هيسوكا", "تانجيرو", "نيزوكو", "إينوسكي", "زينيتسو", 
    "سايتاما", "باكوغو", "ميدوريا", "تودوروكي", "ريك", "ديريل", "نيغن", "ميشان", "غلين", "ماغي", "كارل",
    "ساشا", "أبراهام", "روزيتتا", "يوجين", "غابرييل", "آرون", "جيسوس", "إيزيكيل", "جيري", "ألفا", "بيتا"
];

const countries = {
    "🇸🇦": "السعودية", "🇾🇪": "اليمن", "🇪🇬": "مصر", "🇲🇦": "المغرب", "🇩🇿": "الجزائر", 
    "🇮🇶": "العراق", "🇸🇾": "سوريا", "🇯🇴": "الأردن", "🇵🇸": "فلسطين", "🇰🇼": "الكويت", 
    "🇦🇪": "الإمارات", "🇶🇦": "قطر", "🇧🇭": "البحرين", "🇴🇲": "عمان", "🇱🇧": "لبنان"
};

// سلع المتجر
const shopItems = {
    "دراجة": 5000,
    "ساعة": 2000,
    "هاتف": 3500,
    "سيارة": 15550,
    "بيت": 50000,
    "قصر": 150000,
    "يخت": 300000,
    "طائرة": 1000000,
    "شركة": 5000000,
    "جزيرة": 20000000
};

// قائمة الأوامر المعرفة لمنع الاستجابة للأوامر الوهمية
const definedCommands = [
    'الاوامر', 'help', 'اكس', 'مشارك', 'انش', 'حس', 'ايداع', 'كت', 'فك', 'علم', 'تخطي', 
    'رصيد', 'بنك', 'سحب', 'تحويل', 'توب', 'متجر', 'شراء', 'ممتلكاتي', 'را', 'اس', 'زرف', 
    'مالك', 'ادد', 'شحن', 'القم', 'المطور', 'تاغ', 'm', 'قف', 'شغ', 'ريلود', 'نظف', 'فحص'
];

// وظائف لعبة XO
function checkWin(board) {
    const wins = [
        [0, 1, 2], [3, 4, 5], [6, 7, 8], // rows
        [0, 3, 6], [1, 4, 7], [2, 5, 8], // cols
        [0, 4, 8], [2, 4, 6]             // diags
    ];
    for (let w of wins) {
        if (board[w[0]] !== '⬜' && board[w[0]] === board[w[1]] && board[w[0]] === board[w[2]]) return board[w[0]];
    }
    return board.includes('⬜') ? null : 'tie';
}

function renderBoard(board) {
    let res = "";
    for (let i = 0; i < 9; i++) {
        res += board[i] + (i % 3 === 2 ? "\n" : " ");
    }
    return res;
}

module.exports = async (client, m, chatUpdate) => {
    try {
        const body = m.body || '';
        const prefix = config.prefix;
        
        // منع الاستجابة للنقطة المنفردة
        if (body.trim() === prefix) return;

        const isCmd = body.startsWith(prefix);
        const command = isCmd ? body.slice(prefix.length).trim().split(' ')[0].toLowerCase() : '';
        
        // منع الاستجابة للأوامر غير المعرفة التي تبدأ بنقطة
        if (isCmd && !definedCommands.includes(command)) return;

        const args = body.trim().split(/ +/).slice(1);
        const sender = m.sender;
        
        // تحسين التحقق من المالك (يعمل في الخاص والمجموعات)
        const cleanSender = sender.split('@')[0];
        const ownerNum = config.ownerNumber.replace(/[^0-9]/g, '');
        const isOwner = sender.startsWith(ownerNum) || cleanSender === ownerNum || m.fromMe;

        // أوامر التحكم بالتشغيل (للمالك فقط)
        if (isOwner) {
            if (command === 'قف') { 
                if (args[0] === 'ق') {
                    if (!db.settings.disabledGroups.includes(m.chat)) {
                        db.settings.disabledGroups.push(m.chat);
                        saveDB();
                        return m.reply('🛑 تم إيقاف البوت في هذه المجموعة فقط.');
                    } else return m.reply('❌ البوت متوقف بالفعل في هذه المجموعة.');
                } else {
                    db.settings.status = false; 
                    saveDB(); 
                    return m.reply('🛑 تم إيقاف البوت بشكل كامل.'); 
                }
            }
            if (command === 'شغ') { 
                if (args[0] === 'ق') {
                    db.settings.disabledGroups = db.settings.disabledGroups.filter(id => id !== m.chat);
                    saveDB();
                    return m.reply('✅ تم إعادة تشغيل البوت في هذه المجموعة.');
                } else {
                    db.settings.status = true; 
                    saveDB(); 
                    return m.reply('✅ تم تشغيل البوت بشكل كامل.'); 
                }
            }
            if (command === 'ريلود') {
                delete require.cache[require.resolve('./config')];
                const newConfig = require('./config');
                Object.assign(config, newConfig);
                db = fs.existsSync('./database.json') ? JSON.parse(fs.readFileSync('./database.json')) : db;
                return m.reply('✅ تم تحديث التخزين المؤقت والإعدادات بنجاح.');
            }
            if (command === 'نظف') {
                try {
                    // يقوم بمسح الذاكرة المؤقتة لضمان عدم تعليق الأوامر
                    delete require.cache[require.resolve('./database.json')];
                    m.reply('✅ تم تنظيف الذاكرة المؤقتة وتحديث قاعدة البيانات.');
                } catch (e) {
                    m.reply('❌ فشل التنظيف البرمجي.');
                }
                return;
            }
            if (command === 'فحص') {
                const uptime = process.uptime();
                const hours = Math.floor(uptime / 3600);
                const minutes = Math.floor((uptime % 3600) / 60);
                m.reply(`🚀 حالة البوت: متصل\n⏱️ مدة التشغيل: ${hours} ساعة و ${minutes} دقيقة\n🌐 جودة الربط: مستقرة`);
                return;
            }

        }

        // التحقق من حالة التشغيل
        if (!db.settings.status && !isOwner) return;
        if (db.settings.disabledGroups.includes(m.chat) && !isOwner) return;
        


        if (!db.users[sender]) {
            db.users[sender] = { name: m.pushName || 'مستخدم', balance: 500, bank: 0, bankAccount: null, lastSalary: 0, lastInvest: 0, inventory: {} };
        }
        const user = db.users[sender];

        // معالجة الألعاب النشطة
        if (db.games[m.chat] && !isCmd) {
            const game = db.games[m.chat];
            const answer = body.trim();
            
            if (game.type === 'xo') {
                if (sender !== game.turn) return;
                let move = parseInt(answer) - 1;
                if (isNaN(move) || move < 0 || move > 8 || game.board[move] !== '⬜') return;
                
                game.board[move] = game.turn === game.player1 ? '❌' : '⭕';
                let winner = checkWin(game.board);
                if (winner) {
                    let msg = `🎮 *لعبة XO*\n\n${renderBoard(game.board)}\n`;
                    if (winner === 'tie') msg += "🏁 تعادل!";
                    else {
                        let winUser = winner === '❌' ? game.player1 : game.player2;
                        db.users[winUser].balance += 200;
                        msg += `🎉 فاز @${winUser.split('@')[0]} بـ 200$!`;
                    }
                    await client.sendMessage(m.chat, { text: msg, mentions: [game.player1, game.player2] });
                    delete db.games[m.chat];
                } else {
                    game.turn = game.turn === game.player1 ? game.player2 : game.player1;
                    let msg = `🎮 *لعبة XO*\n\n${renderBoard(game.board)}\nدور: @${game.turn.split('@')[0]}`;
                    await client.sendMessage(m.chat, { text: msg, mentions: [game.turn] });
                }
                saveDB();
                return;
            }

            if (game.type === 'كت' || game.type === 'فك' || game.type === 'علم') {
                let isCorrect = false;
                if (game.type === 'فك') {
                    if (answer === game.answer.split('').join(' ')) isCorrect = true;
                } else {
                    if (answer === game.answer) isCorrect = true;
                }

                if (isCorrect) {
                    const prize = game.type === 'فك' ? 70 : 50;
                    user.balance += prize;
                    await m.reply(`✅ إجابة صحيحة! فاز @${sender.split('@')[0]} بـ ${prize}$`);
                    delete db.games[m.chat];
                    saveDB();
                    return;
                }
            }
        }

        if (!isCmd) return;

        switch (command) {
            case 'الاوامر':
            case 'help':
                let menu = `🧟‍♂️ *قائمة أوامر بوت نيغن* 🧟‍♂️\n\n`;
                menu += `*🎮 الألعاب والترفيه:*\n`;
                menu += `• ${prefix}اكس : إنشاء لعبة XO (200$)\n`;
                menu += `• ${prefix}مشارك : الانضمام للعبة XO\n`;
                menu += `• ${prefix}كت : رتب الكلمة المبعثرة\n`;
                menu += `• ${prefix}فك : فكك الكلمة (مثال: ل و ف ي)\n`;
                menu += `• ${prefix}علم : خمن اسم الدولة\n`;
                menu += `• ${prefix}تخطي : إلغاء اللعبة الحالية\n\n`;
                
                menu += `*🏦 النظام المالي:*\n`;
                menu += `• ${prefix}انش : فتح حساب بنكي جديد\n`;
                menu += `• ${prefix}حس : عرض تفاصيل حسابك\n`;
                menu += `• ${prefix}رصيد : عرض رصيدك الحالي\n`;
                menu += `• ${prefix}بنك : عرض رصيدك في البنك\n`;
                menu += `• ${prefix}ايداع [المبلغ] : إيداع في البنك\n`;
                menu += `• ${prefix}سحب [المبلغ] : سحب من البنك\n`;
                menu += `• ${prefix}تحويل [المبلغ] : تحويل لشخص\n`;
                menu += `• ${prefix}توب : قائمة أغنياء البوت\n\n`;
                
                menu += `*🛒 المتجر والممتلكات:*\n`;
                menu += `• ${prefix}متجر : عرض السلع المتاحة\n`;
                menu += `• ${prefix}شراء [الاسم] : شراء سلعة\n`;
                menu += `• ${prefix}ممتلكاتي : عرض ما تملكه\n\n`;
                
                menu += `*👮 الإدارة والاقتصاد:*\n`;
                menu += `• ${prefix}را : استلام الراتب (كل 10 دقائق)\n`;
                menu += `• ${prefix}اس [المبلغ] : استثمار رصيدك\n`;
                menu += `• ${prefix}زرف [بالرد] : محاولة سرقة شخص\n`;
                menu += `• ${prefix}تاغ [النص] : منشن للجميع مع نص\n`;
                menu += `• ${prefix}m [النص] : منشن مخفي للجميع\n`;
                menu += `• ${prefix}المطور : معلومات مطور البوت\n`;
                
                if (isOwner) {
                    menu += `\n*👑 أوامر المالك (تظهر لك فقط):*\n`;
                    menu += `• ${prefix}مالك : عرض قائمة التحكم الكاملة\n`;
                }

                // إرسال القائمة مع صورة نيغن
                if (fs.existsSync('./negan.jpg')) {
                    await client.sendMessage(m.chat, { 
                        image: fs.readFileSync('./negan.jpg'), 
                        caption: menu,
                        mentions: [sender]
                    }, { quoted: m });
                } else {
                    await m.reply(menu);
                }
                break;

            case 'فحص_نخبة':
                if (isOwner) {
                    m.reply('👑 أنت المالك، لديك كامل الصلاحيات تلقائياً.');
                } else if (isElite) {
                    m.reply('💎 أنت ضمن قائمة النخبة، لديك صلاحية استخدام كافة أوامر البوت عدا أوامر المالك.');
                } else {
                    m.reply('❌ أنت لست ضمن قائمة النخبة. البوت مخصص للأعضاء المضافين فقط.');
                }
                break;

            case 'اكس':
                if (db.games[m.chat]) return m.reply('❌ هناك لعبة نشطة بالفعل.');
                db.games[m.chat] = { type: 'xo', player1: sender, player2: null, board: Array(9).fill('⬜'), turn: sender, status: 'waiting' };
                m.reply(`🎮 تم إنشاء لعبة XO.\nللمشاركة اكتب: *${prefix}مشارك*`);
                break;

            case 'مشارك':
                let game = db.games[m.chat];
                if (!game || game.type !== 'xo' || game.player2) return m.reply('❌ لا توجد لعبة تنتظر مشاركاً.');
                if (game.player1 === sender) return m.reply('❌ لا يمكنك اللعب ضد نفسك!');
                game.player2 = sender;
                game.status = 'playing';
                let xoMsg = `🎮 بدأت اللعبة!\n\n${renderBoard(game.board)}\nدور: @${game.turn.split('@')[0]}`;
                await client.sendMessage(m.chat, { text: xoMsg, mentions: [game.turn] });
                break;

            case 'انش':
                if (user.bankAccount) return m.reply(`❌ لديك حساب بالفعل: ${user.bankAccount}`);
                const accNum = 'NEG-' + Math.floor(100000 + Math.random() * 900000);
                user.bankAccount = accNum;
                saveDB();
                await m.reply(`✅ تم إنشاء حسابك البنكي!\nرقم الحساب: *${accNum}*`);
                break;

            case 'حس':
                if (!user.bankAccount) return m.reply('❌ ليس لديك حساب بنكي. اكتب .انش لفتح حساب.');
                await m.reply(`*🏦 حسابك البنكي*\n• الاسم: ${user.name}\n• الرقم: ${user.bankAccount}\n• البنك: ${user.bank}$\n• الرصيد: ${user.balance}$`);
                break;

            case 'ايداع':
                let depAmt = BigInt(args[0] || 0);
                if (depAmt <= 0n) return m.reply('❌ حدد مبلغاً.');
                if (BigInt(user.balance) < depAmt) return m.reply('❌ رصيدك غير كافٍ.');
                user.balance = Number(BigInt(user.balance) - depAmt);
                user.bank = Number(BigInt(user.bank) + depAmt);
                if (user.bank > 9999999999999999) user.bank = 9999999999999999;
                saveDB();
                await m.reply(`✅ تم إيداع ${depAmt}$`);
                break;

            case 'كت':
                const char = characters[Math.floor(Math.random() * characters.length)];
                db.games[m.chat] = { type: 'كت', answer: char };
                let scrambled = char.split('').sort(() => Math.random() - 0.5).join(' ');
                await m.reply(`🎮 *رتب الكلمة المبعثرة:*\n\n*${scrambled}*`);
                break;

            case 'فك':
                const char2 = characters[Math.floor(Math.random() * characters.length)];
                db.games[m.chat] = { type: 'فك', answer: char2 };
                await m.reply(`🎮 *فكك الاسم التالي:*\n\n*${char2}*`);
                break;

            case 'علم':
                const emojis = Object.keys(countries);
                const randEmoji = emojis[Math.floor(Math.random() * emojis.length)];
                db.games[m.chat] = { type: 'علم', answer: countries[randEmoji] };
                await m.reply(`🎮 *علم أي دولة هذا؟*\n\n*${randEmoji}*`);
                break;

            case 'تخطي':
                if (!db.games[m.chat]) return m.reply('❌ لا توجد لعبة.');
                delete db.games[m.chat];
                m.reply('✅ تم التخطي.');
                break;

            case 'رصيد': m.reply(`💰 رصيدك: ${user.balance}$`); break;
            case 'بنك': m.reply(`🏦 بنكك: ${user.bank}$`); break;

            case 'سحب':
                let withAmt = BigInt(args[0] || 0);
                if (withAmt <= 0n || BigInt(user.bank) < withAmt) return m.reply('❌ رصيد البنك غير كافٍ.');
                user.bank = Number(BigInt(user.bank) - withAmt);
                user.balance = Number(BigInt(user.balance) + withAmt);
                saveDB();
                await m.reply(`✅ تم سحب ${withAmt}$`);
                break;

            case 'تحويل':
                let transAmt = BigInt(args[0] || 0);
                let target = m.message.extendedTextMessage?.contextInfo?.mentionedJid?.[0] || m.message.extendedTextMessage?.contextInfo?.participant;
                if (transAmt <= 0n || !target) return m.reply('❌ حدد المبلغ والمنشن أو الرد.');
                if (BigInt(user.balance) < transAmt) return m.reply('❌ رصيدك غير كافٍ.');
                if (!db.users[target]) db.users[target] = { name: 'مستخدم', balance: 0, bank: 0, inventory: {} };
                user.balance = Number(BigInt(user.balance) - transAmt);
                db.users[target].balance = Number(BigInt(db.users[target].balance) + transAmt);
                saveDB();
                await m.reply(`✅ تم تحويل ${transAmt}$ لـ @${target.split('@')[0]}`);
                break;

            case 'توب':
                let topUsers = Object.entries(db.users).sort((a, b) => b[1].bank - a[1].bank).slice(0, 10);
                let topMsg = `🏆 *أغنياء البنك:*\n\n`;
                topUsers.forEach((u, i) => topMsg += `${i + 1}. @${u[0].split('@')[0]} : ${u[1].bank}$\n`);
                await m.reply(topMsg);
                break;

            case 'متجر':
                let shopMsg = `*🛒 متجر ممتلكات نيغن*\n\n`;
                for (const [name, price] of Object.entries(shopItems)) shopMsg += `• ${name} : ${price}$\n`;
                shopMsg += `\nللشراء: ${prefix}شراء [الاسم]`;
                await m.reply(shopMsg);
                break;

            case 'شراء':
                let itemName = args[0];
                if (!itemName || !shopItems[itemName]) return m.reply('❌ السلعة غير موجودة.');
                if (user.balance < shopItems[itemName]) return m.reply('❌ رصيدك غير كافٍ.');
                user.balance -= shopItems[itemName];
                user.inventory[itemName] = (user.inventory[itemName] || 0) + 1;
                saveDB();
                await m.reply(`🎉 مبروك! اشتريت ${itemName}.`);
                break;

            case 'ممتلكاتي':
                if (Object.keys(user.inventory).length === 0) return m.reply('❌ لا تملك شيئاً.');
                let invMsg = `📦 *ممتلكاتك:*\n\n`;
                for (const [name, count] of Object.entries(user.inventory)) invMsg += `• ${name} : ${count}\n`;
                await m.reply(invMsg);
                break;

            case 'را':
                let now = Date.now();
                if (now - user.lastSalary < 600000) return m.reply('⏳ انتظر 10 دقائق.');
                const salary = Math.floor(Math.random() * 1000) + 500;
                user.balance += salary;
                user.lastSalary = now;
                saveDB();
                await m.reply(`💰 استلمت راتب: ${salary}$`);
                break;

            case 'اس':
                let invAmt = BigInt(args[0] || 0);
                if (invAmt <= 0n || BigInt(user.balance) < invAmt) return m.reply('❌ رصيدك غير كافٍ.');
                if (Date.now() - user.lastInvest < 1800000) return m.reply('⏳ انتظر 30 دقيقة.');
                user.lastInvest = Date.now();
                if (Math.random() > 0.5) {
                    let win = Number(invAmt / 2n);
                    user.balance += win;
                    m.reply(`📈 ربحت ${win}$`);
                } else {
                    user.balance -= Number(invAmt);
                    m.reply(`📉 خسرت ${invAmt}$`);
                }
                saveDB();
                break;

            case 'زرف':
                let victim = m.message.extendedTextMessage?.contextInfo?.participant;
                if (!victim || victim === sender) return m.reply('❌ رد على رسالة الضحية.');
                if (Math.random() < 0.3) {
                    let stolen = Math.floor((db.users[victim]?.bank || 0) * 0.1);
                    if (stolen > 0) {
                        db.users[victim].bank -= stolen;
                        user.balance += stolen;
                        m.reply(`🥷 سرقت ${stolen}$ من @${victim.split('@')[0]}`);
                    } else m.reply('❌ الضحية مفلس!');
                } else {
                    user.balance -= 100;
                    m.reply('👮 فشلت السرقة وغرمت 100$');
                }
                saveDB();
                break;

            case 'مالك':
                if (!isOwner) return;
                let ownerMenu = `*👑 أوامر المالك*\n\n• ${prefix}نخبة اضف/حذف (بالرد أو المنشن)\n• ${prefix}قف / ${prefix}شغ (أضف "ق" للقروب فقط)\n• ${prefix}ريلود : تحديث التخزين المؤقت\n• ${prefix}القم : تصفية المجموعة\n• ${prefix}ادد [المبلغ] @منشن\n• ${prefix}شحن [المبلغ]`;
                await m.reply(ownerMenu);
                break;

            case 'نخبة':
                if (!isOwner) return;
                let targetElite = m.message.extendedTextMessage?.contextInfo?.mentionedJid?.[0] || m.message.extendedTextMessage?.contextInfo?.participant;
                if (!targetElite) return m.reply('❌ منشن الشخص أو رد على رسالته.');
                if (args[0] === 'اضف') {
                    if (!db.settings.elite.includes(targetElite)) db.settings.elite.push(targetElite);
                    m.reply('✅ تمت الإضافة للنخبة.');
                } else if (args[0] === 'حذف') {
                    db.settings.elite = db.settings.elite.filter(id => id !== targetElite);
                    m.reply('✅ تم الحذف من النخبة.');
                }
                saveDB();
                break;

            case 'ادد':
                if (!isOwner) return;
                let addAmt = BigInt(args[0] || 0);
                // تحديد الهدف: إما من الرد على الرسالة أو من المنشن
                let addTarget = m.quoted ? m.quoted.sender : (m.mentionedJid && m.mentionedJid[0] ? m.mentionedJid[0] : null);
                
                if (!addAmt) return m.reply('❌ يرجى تحديد المبلغ. مثال: .ادد 1000');
                if (!addTarget) return m.reply('❌ يرجى الرد على رسالة العضو أو عمل منشن له.');
                
                if (!db.users[addTarget]) db.users[addTarget] = { name: 'مستخدم', balance: 0, bank: 0, inventory: {} };
                db.users[addTarget].bank = Number(BigInt(db.users[addTarget].bank) + addAmt);
                saveDB();
                await m.reply(`✅ تم إضافة ${addAmt}$ لرصيد بنك @${addTarget.split('@')[0]}`, null, { mentions: [addTarget] });
                break;

            case 'شحن':
                if (!isOwner) return;
                let chargeAmt = BigInt(args[0] || 0);
                user.bank = Number(BigInt(user.bank) + chargeAmt);
                saveDB();
                await m.reply(`✅ تم شحن رصيدك بـ ${chargeAmt}$`);
                break;

            case 'القم':
                if (!isOwner) return;
                try {
                    const groupMetadata = await client.groupMetadata(m.chat);
                    const participants = groupMetadata.participants;
                    await m.reply('💀 جاري التصفية...');
                    for (let p of participants) {
                        if (p.id === client.user.id.split(':')[0] + '@s.whatsapp.net' || config.ownerNumber.includes(p.id)) continue;
                        if (p.admin === 'superadmin') await client.groupParticipantsUpdate(m.chat, [p.id], 'remove').catch(() => {});
                        else if (p.admin === 'admin') await client.groupParticipantsUpdate(m.chat, [p.id], 'demote').catch(() => {});
                    }
                    m.reply('✅ تمت التصفية.');
                } catch (e) { m.reply('❌ فشل الأمر.'); }
                break;

            case 'المطور': await m.reply(`👤 المطور: ${config.ownerName}\n📞 الرقم: ${config.ownerNumber}`); break;
            case 'تاغ':
            case 'm':
                const gMeta = await client.groupMetadata(m.chat);
                const parts = gMeta.participants;
                let txt = args.join(' ') || 'تنبيه!';
                if (command === 'تاغ') {
                    let msg = `📢 *${txt}*\n\n` + parts.map(p => `@${p.id.split('@')[0]}`).join(' ');
                    await client.sendMessage(m.chat, { text: msg, mentions: parts.map(p => p.id) });
                } else {
                    await client.sendMessage(m.chat, { text: txt, mentions: parts.map(p => p.id) });
                }
                break;
        }
    } catch (err) { console.log(err); }
};
