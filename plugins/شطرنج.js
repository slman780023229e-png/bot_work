const { Chess } = require('chess.js');
const { createCanvas } = require('canvas');
const fs = require('fs');
const path = require('path');

let chessGames = {};

const values = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };
const pieceNames = { p: 'بيدق', n: 'حصان', b: 'فيل', r: 'قلعة', q: 'وزير', k: 'ملك' };

function evaluate(chess) {
    let score = 0;
    for (let row of chess.board()) {
        for (let p of row) {
            if (!p) continue;
            score += p.color === 'w' ? (values[p.type] || 0) : -(values[p.type] || 0);
        }
    }
    return score;
}

function getBestMove(chess) {
    let moves = chess.moves({ verbose: true });
    if (!moves.length) return null;
    let best = moves[0], bestScore = -Infinity;
    let isBlack = chess.turn() === 'b';
    for (let m of moves) {
        chess.move(m);
        let s = evaluate(chess);
        if (isBlack) s = -s;
        s += Math.random() * 20;
        if (chess.inCheck()) s += 60;
        chess.undo();
        if (s > bestScore) { bestScore = s; best = m; }
    }
    return best;
}

// شرح الحركة بالعربي - ليش هذي الحركة حلوة
function explainMove(chess, move) {
    if (!move) return '';
    let reasons = [];
    if (move.captured) reasons.push(`تاكل ${pieceNames[move.captured] || move.captured} حق خصمك`);
    if (move.promotion) reasons.push('ترقي البيدق وتصير وزير، هذي أقوى شي');
    if (move.san.includes('+')) reasons.push('تسوي كش على الملك، تضغط عليه');
    if (move.san.includes('O-O')) reasons.push('تبييت، تحمي ملكك وتطلع القلعة');
    if (['n','b'].includes(move.piece)) reasons.push('تطلع قطعة قوية للوسط وتسيطر على الرقعة');
    if (move.piece === 'p' && (move.to[1] === '4' || move.to[1] === '5')) reasons.push('تقدم بيدقك للوسط، تسيطر على نص الرقعة');
    if (reasons.length === 0) reasons.push('حركة آمنة وتطور لعبك');
    return reasons[0];
}

async function drawBoard(chess) {
    const size = 640, cell = 80;
    const canvas = createCanvas(size, size);
    const ctx = canvas.getContext('2d');
    const light = '#EBECD0', dark = '#779556';
    const board = chess.board();
    ctx.font = 'bold 18px Arial';
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? light : dark;
        ctx.fillRect(c * cell, r * cell, cell, cell);
        if (c === 0) { ctx.fillStyle = (r + c) % 2 === 0 ? dark : light; ctx.fillText(String(8 - r), 5, r * cell + 20); }
        if (r === 7) { ctx.fillStyle = (r + c) % 2 === 0 ? dark : light; ctx.fillText('abcdefgh'[c], c * cell + 62, 635); }
    }
    if (chess.inCheck()) {
        for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
            let p = board[r][c];
            if (p && p.type === 'k' && p.color === chess.turn()) {
                ctx.fillStyle = 'rgba(255,0,0,0.55)';
                ctx.beginPath(); ctx.arc(c * cell + 40, r * cell + 40, 38, 0, Math.PI * 2); ctx.fill();
            }
        }
    }
    const pieces = { wK: '♔', wQ: '♕', wR: '♖', wB: '♗', wN: '♘', wP: '♙', bK: '♚', bQ: '♛', bR: '♜', bB: '♝', bN: '♞', bP: '♟' };
    ctx.font = '58px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
        let p = board[r][c]; if (!p) continue;
        let char = pieces[p.color + p.type.toUpperCase()];
        ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillText(char, c * cell + 42, r * cell + 43);
        ctx.fillStyle = p.color === 'w' ? '#FFFFFF' : '#111111'; ctx.fillText(char, c * cell + 40, r * cell + 40);
    }
    const out = path.join(__dirname, 'chess.png');
    fs.writeFileSync(out, canvas.toBuffer('image/png'));
    return out;
}

async function sendBoard(conn, jid, game, text, mentions = []) {
    const img = await drawBoard(game.chess);
    let turnName = game.chess.turn() === 'w' ? game.whiteName : game.blackName;
    let msg = `${text}\n\n*الدور على:* ${turnName}\n*عدد الحركات:* ${game.chess.history().length}`;
    if (game.chess.inCheck()) msg += `\n\n⚠️ *كش!* لازم تحمي ملكك`;
    // في وضع التعليم نعطي نصيحة قبل ما يلعب
    if (game.teach && game.chess.turn() === 'w') {
        let hint = getBestMove(game.chess);
        if (hint) {
            msg += `\n\n💡 *نصيحة من المعلم:*\nالعب *${hint.san}* \nليش؟ ${explainMove(game.chess, hint)}`;
        }
    }
    await conn.sendMessage(jid, { image: { url: img }, caption: msg, mentions });
}

// دالة تشغيل الحركة - يستخدمها الأمر والمستمع
async function playMove(conn, m, game, jid, text) {
    let chess = game.chess;
    let sender = m.sender;
    let senderName = m.pushName || 'اللاعب';

    if (game.mode === 'pvp') {
        let expected = chess.turn() === 'w' ? game.white : game.black;
        if (sender !== expected) return;
    }

    let moveObj = text;
    if (/^[a-h][1-8][a-h][1-8][qrnb]?$/.test(text)) {
        moveObj = { from: text.slice(0, 2), to: text.slice(2, 4), promotion: text[4] || 'q' };
    }

    let move;
    try { move = chess.move(moveObj); } catch { 
        await conn.sendMessage(jid, { text: 'حركة غلط! جرب: `e4` أو `Nf3`' }, { quoted: m });
        return;
    }

    if (chess.isCheckmate()) {
        let winner = game.mode === 'bot' ? senderName : (chess.turn() === 'b' ? game.whiteName : game.blackName);
        await sendBoard(conn, jid, game, `🏆 *كش مات!* فاز ${winner} 🎉\n\n${game.teach ? 'عرفت الحين؟ الملك انحاصر وما له أي مكان يروح له، هذا هو الكش مات.' : ''}`);
        delete chessGames[jid];
        return;
    }
    if (chess.isDraw() || chess.isStalemate() || chess.isThreefoldRepetition()) {
        await sendBoard(conn, jid, game, '🤝 *تعادل!*');
        delete chessGames[jid];
        return;
    }

    if (game.mode === 'bot') {
        let botMove = getBestMove(chess);
        if (botMove) chess.move(botMove);
        if (chess.isCheckmate()) {
            await sendBoard(conn, jid, game, '🏆 *البوت فاز عليك!* كش مات\nلا تزعل، جرب مرة ثانية وبتتعلم أكثر');
            delete chessGames[jid];
            return;
        }
        if (chess.isDraw() || chess.isStalemate()) {
            await sendBoard(conn, jid, game, '🤝 *تعادل!*');
            delete chessGames[jid];
            return;
        }
        let extra = game.teach ? `\n\n📚 *شرح حركة البوت:*\nالبوت لعب *${botMove.san}*، ${explainMove(chess, botMove)}` : '';
        await sendBoard(conn, jid, game, `✅ لعبت: *${move.san}* - ${game.teach ? explainMove(chess, move) : ''}\n🤖 البوت لعب: *${botMove.san}*${extra}\n\nاكتب حركتك الجاية بس، بدون أمر`);
        return;
    }

    await sendBoard(conn, jid, game, `✅ لعبت: *${move.san}*`, [game.white, game.black]);
}

let handler = async (m, { conn, args, usedPrefix }) => {
    const jid = m.chat;
    const sender = m.sender;
    const senderName = m.pushName || 'اللاعب';
    const text = (args.join(' ') || '').trim().toLowerCase();
    const ctxInfo = m.message?.extendedTextMessage?.contextInfo || {};
    const mentioned = ctxInfo.mentionedJid || [];

    // ===== شطرنج تعليم =====
    if (text === 'تعليم' || text === 'تعلم') {
        if (chessGames[jid]) return m.reply('فيه لعبة شغالة، اكتب *شطرنج انهاء* أول');
        chessGames[jid] = {
            chess: new Chess(), mode: 'bot', teach: true,
            white: sender, black: 'bot',
            whiteName: senderName, blackName: 'البوت المعلم 👨‍🏫'
        };
        await conn.sendMessage(jid, { text: `👨‍🏫 *أهلاً فيك في مدرسة الشطرنج!*\n\nأنا بعلمك وأنت تلعب.\nكل دور بعطيك نصيحة: وش تلعب وليش.\n\n*هدفك:* تحاصر ملكي وتسوي كش مات.\n*انت:* الأبيض، تلعب أول.\n\nأفضل بداية: العب *e4*\nليش؟ عشان تفتح المجال للوزير والفيل وتسيطر على الوسط.\n\nالحين اكتب بس *e4* بدون أي أمر` });
        await sendBoard(conn, jid, chessGames[jid], '♟️ *لعبة تعليم بدأت!*');
        return;
    }

    if (text === '' || text === 'بوت' || text === 'bot') {
        if (chessGames[jid]) return m.reply('فيه لعبة شغالة، اكتب بس حركتك مثل `e4`');
        chessGames[jid] = { chess: new Chess(), mode: 'bot', teach: false, white: sender, black: 'bot', whiteName: senderName, blackName: 'البوت 🤖' };
        await sendBoard(conn, jid, chessGames[jid], '♟️ *لعبة بدأت!* انت الأبيض\nاكتب حركتك بس مثل `e4`');
        return;
    }

    if (mentioned.length > 0) {
        if (chessGames[jid]) return m.reply('فيه لعبة شغالة');
        let opp = mentioned[0];
        chessGames[jid] = { chess: new Chess(), mode: 'pvp', teach: false, white: sender, black: opp, whiteName: senderName, blackName: '@' + opp.split('@')[0] };
        await sendBoard(conn, jid, chessGames[jid], '♟️ *لعبة 1 ضد 1 بدأت!*', [sender, opp]);
        return;
    }

    if (['انهاء', 'الغاء', 'استسلام', 'end'].includes(text)) {
        if (!chessGames[jid]) return m.reply('ما فيه لعبة');
        delete chessGames[jid];
        return m.reply('تم إنهاء اللعبة ✅');
    }

    if (!chessGames[jid]) {
        return m.reply(`♟️ *شطرنج*\n\n• *${usedPrefix}شطرنج* = لعب ضد البوت\n• *${usedPrefix}شطرنج تعليم* = البوت يعلمك ويشرح لك\n• *${usedPrefix}شطرنج @شخص* = ضد صديقك\n\nبعد ما تبدأ، لا تكتب شطرنج مرة ثانية، اكتب حركتك بس مثل: \`e4\``);
    }

    // إذا كان في لعبة وكتب حركة مباشرة بعد الأمر
    await playMove(conn, m, chessGames[jid], jid, text);
};

// ===== المستمع - هذا هو اللي يخليك تكتب e4 بس بدون أمر =====
handler.before = async (m, { conn }) => {
    if (!m.message) return;
    if (m.isBaileys) return;
    const jid = m.chat;
    if (!chessGames[jid]) return;

    let text = '';
    if (m.message.conversation) text = m.message.conversation;
    else if (m.message.extendedTextMessage?.text) text = m.message.extendedTextMessage.text;
    else return;

    text = text.trim().toLowerCase();

    // إذا كتب أمر ثاني لا تتدخل
    if (text.startsWith('.') || text.startsWith('!') || text.startsWith('/')) return;
    if (text.startsWith('شطرنج')) return;

    // هل النص يشبه حركة شطرنج؟ e4, Nf3, e2e4, O-O
    const isMove = /^([a-h][1-8][a-h][1-8][qrnb]?|o-o|o-o-o|[nbrqk]?[a-h]?[1-8]?x?[a-h][1-8][+#]?|[a-h][1-8][+#]?)$/.test(text);
    if (!isMove) return;

    // عشان ما يتكرر مع الهاندلر
    if (m.fromMe) return;

    await playMove(conn, m, chessGames[jid], jid, text);
    return true; // يمنع باقي الهاندلرات تشتغل
};

handler.help = ['شطرنج'];
handler.tags = ['game'];
handler.command = /^(شطرنج|chess)$/i;
module.exports = handler;