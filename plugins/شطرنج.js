const { Chess } = require('chess.js');
const { createCanvas } = require('canvas');
const fs = require('fs');
const path = require('path');

let chessGames = {};

const values = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };

function evaluate(chess) {
    let score = 0;
    for (let row of chess.board()) {
        for (let p of row) {
            if (!p) continue;
            let v = values[p.type] || 0;
            score += p.color === 'w' ? v : -v;
        }
    }
    return score;
}

function getBestMove(chess) {
    let moves = chess.moves({ verbose: true });
    if (moves.length === 0) return null;
    let best = moves[0];
    let bestScore = -Infinity;
    let isBlack = chess.turn() === 'b';

    for (let m of moves) {
        chess.move(m);
        let s = evaluate(chess);
        if (isBlack) s = -s;
        s += Math.random() * 25;
        if (chess.inCheck()) s += 60;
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
    const board = chess.board();

    ctx.font = 'bold 18px Arial';
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            ctx.fillStyle = (r + c) % 2 === 0 ? light : dark;
            ctx.fillRect(c * cell, r * cell, cell, cell);
            if (c === 0) {
                ctx.fillStyle = (r + c) % 2 === 0 ? dark : light;
                ctx.fillText(String(8 - r), 5, r * cell + 20);
            }
            if (r === 7) {
                ctx.fillStyle = (r + c) % 2 === 0 ? dark : light;
                ctx.fillText('abcdefgh'[c], c * cell + 62, 635);
            }
        }
    }

    // تظليل الملك إذا عليه كش
    if (chess.inCheck()) {
        for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
            let p = board[r][c];
            if (p && p.type === 'k' && p.color === chess.turn()) {
                ctx.fillStyle = 'rgba(255,0,0,0.55)';
                ctx.beginPath();
                ctx.arc(c * cell + 40, r * cell + 40, 38, 0, Math.PI * 2);
                ctx.fill();
            }
        }
    }

    const pieces = {
        wK: '♔', wQ: '♕', wR: '♖', wB: '♗', wN: '♘', wP: '♙',
        bK: '♚', bQ: '♛', bR: '♜', bB: '♝', bN: '♞', bP: '♟'
    };

    ctx.font = '58px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            let p = board[r][c];
            if (!p) continue;
            let char = pieces[p.color + p.type.toUpperCase()];
            ctx.fillStyle = 'rgba(0,0,0,0.35)';
            ctx.fillText(char, c * cell + 42, r * cell + 43);
            ctx.fillStyle = p.color === 'w' ? '#FFFFFF' : '#111111';
            ctx.fillText(char, c * cell + 40, r * cell + 40);
        }
    }

    const out = path.join(__dirname, 'chess.png');
    fs.writeFileSync(out, canvas.toBuffer('image/png'));
    return out;
}

async function sendBoard(conn, jid, game, text, mentions = []) {
    const img = await drawBoard(game.chess);
    let turnName = game.chess.turn() === 'w' ? game.whiteName : game.blackName;
    let msg = `${text}\n\n*الدور على:* ${turnName}\n*عدد الحركات:* ${game.chess.history().length}\n\nاكتب حركتك مثل: \`e4\` أو \`Nf3\``;
    if (game.chess.inCheck()) msg += `\n\n⚠️ *كش!*`;
    await conn.sendMessage(jid, { image: { url: img }, caption: msg, mentions });
}

let handler = async (m, { conn, args, usedPrefix }) => {
    const jid = m.chat;
    const sender = m.sender;
    const senderName = m.pushName || 'اللاعب';
    const text = (args.join(' ') || '').trim().toLowerCase();

    // جلب المنشن بالطريقة الصحيحة لواتساب
    const ctxInfo = m.message?.extendedTextMessage?.contextInfo || m.message?.imageMessage?.contextInfo || {};
    const mentioned = ctxInfo.mentionedJid || [];

    if (text === '' || text === 'بوت' || text === 'bot' || text === 'start') {
        if (chessGames[jid]) return m.reply('فيه لعبة شغالة هنا، اكتب *شطرنج انهاء* عشان تلغيها');
        chessGames[jid] = {
            chess: new Chess(),
            mode: 'bot',
            white: sender,
            black: 'bot',
            whiteName: senderName,
            blackName: 'البوت 🤖'
        };
        await sendBoard(conn, jid, chessGames[jid], '♟️ *لعبة شطرنج بدأت!*\nانت الأبيض ضد البوت');
        return;
    }

    if (mentioned.length > 0) {
        if (chessGames[jid]) return m.reply('فيه لعبة شغالة هنا');
        let opp = mentioned[0];
        if (opp === sender) return m.reply('ما تقدر تلعب ضد نفسك!');
        chessGames[jid] = {
            chess: new Chess(),
            mode: 'pvp',
            white: sender,
            black: opp,
            whiteName: senderName,
            blackName: '@' + opp.split('@')[0]
        };
        await sendBoard(conn, jid, chessGames[jid], '♟️ *لعبة 1 ضد 1 بدأت!*', [sender, opp]);
        return;
    }

    if (['انهاء', 'الغاء', 'استسلام', 'end'].includes(text)) {
        if (!chessGames[jid]) return m.reply('ما فيه لعبة شغالة');
        delete chessGames[jid];
        return m.reply('تم إنهاء اللعبة ✅');
    }

    if (!chessGames[jid]) {
        return m.reply(`♟️ *شطرنج*\n\nاكتب *${usedPrefix}شطرنج* للعب ضد البوت\nأو *${usedPrefix}شطرنج @شخص* للعب ضد صديقك\n\nأمثلة للحركة:\n• e4\n• Nf3\n• e2e4`);
    }

    let game = chessGames[jid];
    let chess = game.chess;

    if (game.mode === 'pvp') {
        let expected = chess.turn() === 'w' ? game.white : game.black;
        if (sender !== expected) return m.reply('مو دورك الحين!');
    }

    // تجهيز الحركة - يقبل e2e4 و e4 و Nf3 و e8=q
    let moveInput = text;
    let moveObj = null;

    if (/^[a-h][1-8][a-h][1-8][qrnb]?$/.test(text)) {
        moveObj = { from: text.slice(0, 2), to: text.slice(2, 4), promotion: text[4] || 'q' };
    } else if (/^[a-h][1-8][qrnb]$/.test(text) || /^[a-h]x?[1-8][qrnb]$/.test(text)) {
        // ترقية مثل e8q
        moveObj = text;
    } else {
        moveObj = text;
    }

    let move;
    try {
        move = chess.move(moveObj);
    } catch {
        return m.reply('حركة غلط! جرب: `e4` أو `Nf3` أو `e2e4`');
    }

    // بعد حركة اللاعب - فحص الفوز
    if (chess.isCheckmate()) {
        let winnerName = game.mode === 'bot' ? senderName : (chess.turn() === 'b' ? game.whiteName : game.blackName);
        await sendBoard(conn, jid, game, `🏆 *كش مات!* فاز ${winnerName}`, [game.white, game.black].filter(x => x && x.includes('@')));
        delete chessGames[jid];
        return;
    }
    if (chess.isDraw() || chess.isStalemate() || chess.isThreefoldRepetition() || chess.isInsufficientMaterial()) {
        await sendBoard(conn, jid, game, '🤝 *تعادل!*');
        delete chessGames[jid];
        return;
    }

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
        await sendBoard(conn, jid, game, `✅ لعبت: *${move.san}*\n🤖 البوت لعب: *${botMove.san}*`);
        return;
    }

    // لعب شخص ضد شخص
    let mentions = [game.white, game.black].filter(x => x && x.includes('@'));
    await sendBoard(conn, jid, game, `✅ لعبت: *${move.san}*`, mentions);
};

handler.help = ['شطرنج'];
handler.tags = ['game'];
handler.command = /^(شطرنج|chess)$/i;
module.exports = handler;