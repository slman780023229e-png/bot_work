const { Chess } = require('chess.js');
const { createCanvas, loadImage } = require('canvas');
const fs = require('fs');
const path = require('path');

let chessGames = {};

// تقييم القطع للبوت
const values = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };

function evaluate(chess) {
    let score = 0;
    const board = chess.board();
    for (let row of board) {
        for (let p of row) {
            if (!p) continue;
            let v = values[p.type];
            score += p.color === 'w' ? v : -v;
        }
    }
    return score;
}

function getBestMove(chess) {
    let moves = chess.moves({ verbose: true });
    let best = null;
    let bestScore = -Infinity;
    let isBlack = chess.turn() === 'b';

    for (let m of moves) {
        chess.move(m);
        let s = evaluate(chess);
        // البوت أسود، فنبغى أقل تقييم (سالب)
        if (isBlack) s = -s;
        // عشوائية بسيطة عشان ما يكرر نفس اللعب
        s += Math.random() * 30;
        // يفضل الكش
        if (chess.inCheck()) s += 50;
        chess.undo();
        if (s > bestScore) {
            bestScore = s;
            best = m;
        }
    }
    return best;
}

async function drawBoard(chess) {
    const size = 640;
    const cell = 80;
    const canvas = createCanvas(size, size);
    const ctx = canvas.getContext('2d');

    const light = '#EBECD0';
    const dark = '#779556';
    const board = chess.board(); // من rank 8 لـ 1

    // رسم المربعات + الإحداثيات
    ctx.font = 'bold 20px Arial';
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            ctx.fillStyle = (r + c) % 2 === 0 ? light : dark;
            ctx.fillRect(c * cell, r * cell, cell, cell);

            // رقم الصف
            if (c === 0) {
                ctx.fillStyle = (r + c) % 2 === 0 ? dark : light;
                ctx.fillText(String(8 - r), 4, r * cell + 22);
            }
            // حرف العمود
            if (r === 7) {
                ctx.fillStyle = (r + c) % 2 === 0 ? dark : light;
                ctx.fillText('abcdefgh'[c], c * cell + 62, 636);
            }
        }
    }

    const pieces = {
        wK: '♔', wQ: '♕', wR: '♖', wB: '♗', wN: '♘', wP: '♙',
        bK: '♚', bQ: '♛', bR: '♜', bB: '♝', bN: '♞', bP: '♟'
    };

    ctx.font = '60px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            let p = board[r][c];
            if (!p) continue;
            let char = pieces[p.color + p.type.toUpperCase()];
            // ظل عشان القطعة السوداء تبان
            ctx.fillStyle = 'rgba(0,0,0,0.4)';
            ctx.fillText(char, c * cell + 42, r * cell + 44);
            ctx.fillStyle = p.color === 'w' ? '#FFFFFF' : '#111111';
            ctx.fillText(char, c * cell + 40, r * cell + 40);
        }
    }

    // علامة الكش
    if (chess.inCheck()) {
        let kingSq = board.flat().find(p => p && p.type === 'k' && p.color === chess.turn());
        // ندور مكان الملك
        for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
            let p = board[r][c];
            if (p && p.type === 'k' && p.color === chess.turn()) {
                ctx.fillStyle = 'rgba(255,0,0,0.5)';
                ctx.beginPath();
                ctx.arc(c * cell + 40, r * cell + 40, 38, 0, Math.PI * 2);
                ctx.fill();
            }
        }
    }

    const out = path.join(__dirname, 'chess.png');
    fs.writeFileSync(out, canvas.toBuffer('image/png'));
    return out;
}

async function sendBoard(conn, jid, game, text) {
    const img = await drawBoard(game.chess);
    let turnName = game.turn === 'w' ? game.whiteName : game.blackName;
    let msg = `${text}\n\n*الدور على:* ${turnName}\n*الحركة:* ${game.chess.history().length}\n\nاكتب حركتك مثل: \`e4\` أو \`Nf3\``;
    if (game.chess.inCheck()) msg += `\n\n⚠️ *كش!*`;
    await conn.sendMessage(jid, { image: { url: img }, caption: msg });
}

module.exports = {
    name: 'شطرنج',
    aliases: ['chess'],
    desc: 'لعبة شطرنج ضد البوت أو ضد صديق',
    async run(conn, m, args) {
        const jid = m.key.remoteJid;
        const sender = m.key.participant || m.key.remoteJid;
        const senderName = m.pushName || 'اللاعب';
        const text = args.join(' ').trim().toLowerCase();

        // بدء لعبة ضد البوت
        if (text === '' || text === 'بوت' || text === 'bot') {
            if (chessGames[jid]) return m.reply('فيه لعبة شغالة هنا، اكتب *انهاء* عشان تلغيها');
            let chess = new Chess();
            chessGames[jid] = { chess, mode: 'bot', white: sender, black: 'bot', whiteName: senderName, blackName: 'البوت 🤖', turn: 'w' };
            await sendBoard(conn, jid, chessGames[jid], '♟️ *لعبة شطرنج بدأت!*\nانت الأبيض ضد البوت');
            return;
        }

        // بدء لعبة ضد شخص
        if (m.mentionedJid && m.mentionedJid.length > 0) {
            if (chessGames[jid]) return m.reply('فيه لعبة شغالة هنا');
            let opp = m.mentionedJid[0];
            chessGames[jid] = { chess: new Chess(), mode: 'pvp', white: sender, black: opp, whiteName: senderName, blackName: '@' + opp.split('@')[0], turn: 'w' };
            await sendBoard(conn, jid, chessGames[jid], '♟️ *لعبة شطرنج 1 ضد 1 بدأت!*');
            return;
        }

        if (text === 'انهاء' || text === 'الغاء' || text === 'استسلام') {
            if (!chessGames[jid]) return m.reply('ما فيه لعبة شغالة');
            delete chessGames[jid];
            return m.reply('تم إنهاء اللعبة ✅');
        }

        if (!chessGames[jid]) {
            return m.reply('اكتب *شطرنج* للعب ضد البوت\nأو *شطرنج @شخص* للعب ضد صديقك');
        }

        let game = chessGames[jid];
        let chess = game.chess;

        // التأكد من الدور في pvp
        if (game.mode === 'pvp') {
            let expected = game.turn === 'w' ? game.white : game.black;
            if (sender !== expected) return m.reply('مو دورك الحين!');
        }

        // تحويل صيغة uci مثل e2e4 إلى san
        let moveText = text;
        if (/^[a-h][1-8][a-h][1-8][qrnb]?$/.test(text)) {
            moveText = { from: text.slice(0,2), to: text.slice(2,4), promotion: text[4] || 'q' };
        }

        let move;
        try {
            move = chess.move(moveText);
            // إذا ما حط ترقية، chess.js يرقي تلقائي لوزير في الحالة هذي
            if (!move) return m.reply('حركة غلط! جرب مرة ثانية');
        } catch {
            return m.reply('حركة غلط! مثال: `e4` أو `Nf3` أو `e2e4`');
        }

        // فحص نهاية اللعبة
        if (chess.isCheckmate()) {
            let winner = game.mode === 'bot' ? senderName : (game.turn === 'w' ? game.whiteName : game.blackName);
            await sendBoard(conn, jid, game, `🏆 *كش مات!* فاز ${winner}`);
            delete chessGames[jid];
            return;
        }
        if (chess.isDraw() || chess.isStalemate() || chess.isThreefoldRepetition()) {
            await sendBoard(conn, jid, game, '🤝 *تعادل!*');
            delete chessGames[jid];
            return;
        }

        // تحديث الدور
        game.turn = chess.turn();

        // دور البوت
        if (game.mode === 'bot') {
            let botMove = getBestMove(chess);
            if (botMove) chess.move(botMove);

            if (chess.isCheckmate()) {
                await sendBoard(conn, jid, game, '🏆 *البوت فاز عليك!* كش مات');
                delete chessGames[jid];
                return;
            }
            if (chess.isDraw() || chess.isStalemate()) {
                await sendBoard(conn, jid, game, '🤝 *تعادل!*');
                delete chessGames[jid];
                return;
            }
            game.turn = chess.turn();
            await sendBoard(conn, jid, game, `✅ لعبت: *${move.san}*\n🤖 البوت لعب: *${botMove.san}*`);
            return;
        }

        // دور اللاعب الثاني
        await sendBoard(conn, jid, game, `✅ لعبت: *${move.san}*`);
    }
};