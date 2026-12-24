// plugins/شطرنج.js
import { Chess } from 'chess.js'

let games = {}

let TOP = `*◇❐ ═━╾ ♟️ ╼━═ ❐◇*`
let BOTTOM = `*◇❐ ═━╾ ♟️ ╼━═ ❐◇*`
let frame = (body) => `${TOP}\n${body}\n${BOTTOM}`

function getName(m) {
  return m.pushName || 'اللاعب'
}

// رسم الرقعة بالايموجي بدون canvas
function renderBoard(chess) {
  let b = chess.board()
  let pieces = { wK: '♔', wQ: '♕', wR: '♖', wB: '♗', wN: '♘', wP: '♙', bK: '♚', bQ: '♛', bR: '♜', bB: '♝', bN: '♞', bP: '♟' }
  let out = '    a  b  c  d  e  f  g  h\n'
  for (let r = 0; r < 8; r++) {
    out += `${8 - r}  `
    for (let c = 0; c < 8; c++) {
      let p = b[r][c]
      if (!p) out += '·  '
      else out += pieces[p.color + p.type.toUpperCase()] + ' '
    }
    out += ` ${8 - r}\n`
  }
  out += '    a  b  c  d  e  f  g  h'
  return out
}

function getBestMove(chess) {
  let moves = chess.moves({ verbose: true })
  if (!moves.length) return null
  let best = moves[0]
  // بسيط: يفضل الأكل
  let cap = moves.find(m => m.captured)
  if (cap && Math.random() > 0.3) return cap
  return moves[Math.floor(Math.random() * moves.length)]
}

async function sendBoard(conn, chat, game, text) {
  let msg = frame(`${text}\n\n\`\`\`\n${renderBoard(game.chess)}\n\`\`\`\n\n*الدور على:* ${game.chess.turn() === 'w' ? 'الأبيض ⚪' : 'الأسود ⚫'}`)
  await conn.sendMessage(chat, { text: msg })
}

async function startTeach(conn, chat, m) {
  if (games[chat]) {
    await conn.sendMessage(chat, { text: frame('⚠️ في لعبة شغالة، اكتب *انهاء* أول') }, { quoted: m })
    return
  }
  games[chat] = { chess: new Chess(), mode: 'bot', teach: true, white: m.sender }
  await conn.sendMessage(chat, { text: frame(`👨‍🏫 *أهلاً فيك في مدرسة الشطرنج!*\n\nأنا بعلمك وأنت تلعب.\n\n*هدفك:* تحاصر ملكي.\n\n*تذكير:*\n• d4 = جندي\n• Nf3 = حصان\n• Ke2 = ملك\n\nأفضل بداية: العب *d4*\nليش؟ تسيطر على الوسط.\n\nالحين اكتب بس *d4*`) }, { quoted: m })
  await sendBoard(conn, chat, games[chat], '♟️ *لعبة تعليم بدأت!*')
}

async function startNormal(conn, chat, m) {
  if (games[chat]) return
  games[chat] = { chess: new Chess(), mode: 'bot', teach: false, white: m.sender }
  await sendBoard(conn, chat, games[chat], '♟️ *لعبة بدأت!* انت الأبيض\nاكتب حركتك بس مثل `e4`')
}

async function playMove(conn, m, game, chat, text) {
  let chess = game.chess
  let moveObj = text
  if (/^[a-h][1-8][a-h][1-8][qrnb]?$/.test(text)) {
    moveObj = { from: text.slice(0, 2), to: text.slice(2, 4), promotion: text[4] || 'q' }
  }
  let move
  try { move = chess.move(moveObj) }
  catch {
    await conn.sendMessage(chat, { text: frame('❌ حركة غلط!\nجرب: `d4` أو `e4` أو `Nf3`') }, { quoted: m })
    return
  }
  if (chess.isCheckmate()) {
    await sendBoard(conn, chat, game, `🏆 *كش مات!* فزت يا ${getName(m)} 🎉`)
    delete games[chat]
    return
  }
  if (chess.isDraw() || chess.isStalemate()) {
    await sendBoard(conn, chat, game, '🤝 *تعادل!*')
    delete games[chat]
    return
  }
  let botMove = getBestMove(chess)
  if (botMove) chess.move(botMove)
  if (chess.isCheckmate()) {
    await sendBoard(conn, chat, game, '🏆 *البوت فاز عليك!*')
    delete games[chat]
    return
  }
  let extra = ''
  if (game.teach) {
    let hint = getBestMove(chess)
    if (hint) extra = `\n\n💡 *نصيحة:* العب *${hint.san}*`
  }
  await sendBoard(conn, chat, game, `✅ لعبت: *${move.san}*\n🤖 البوت لعب: *${botMove ? botMove.san : ''}*${extra}\n\nاكتب حركتك الجاية بس`)
}

// الأمر الأساسي
let handler = async (m, { conn }) => {
  let chat = m.chat
  let text = (m.text || '').replace(/^[.!/#]\s*(شطرنج|chess)\s*/i, '').trim().toLowerCase()
  if (text === 'تعليم' || text === 'تعلم') {
    await startTeach(conn, chat, m)
    return
  }
  await startNormal(conn, chat, m)
}
handler.help = ['شطرنج']
handler.tags = ['game']
handler.command = /^(شطرنج|chess)$/i

// المستمع - نفس اكس او
handler.all = async (m, { conn }) => {
  try {
    if (!m.message) return
    // لا تطلع من هنا لو رسالة البوت نفسه
    let chat = m.chat
    let rawText = m.text || m.body || ''
    let text = String(rawText).trim().toLowerCase().replace(/^[.!/#]/, '')
    if (!text) return

    console.log('[شطرنج] وصلت رسالة:', text, 'في', chat)

    if (text === 'تعليم' || text === 'تعلم' || text === 'شطرنج تعليم' || text === 'شطرنج تعلم') {
      await startTeach(conn, chat, m)
      return
    }
    if (text === 'شطرنج') {
      await startNormal(conn, chat, m)
      return
    }
    if (text === 'انهاء' || text === 'استسلام' || text === 'الغاء') {
      if (!games[chat]) return
      delete games[chat]
      await conn.sendMessage(chat, { text: frame('تم إنهاء اللعبة ✅') })
      return
    }

    let game = games[chat]
    if (!game) return
    if (text.startsWith('شطرنج')) return

    const isMove = /^([a-h][1-8][a-h][1-8][qrnb]?|o-o|o-o-o|[nbrqk]?[a-h]?[1-8]?x?[a-h][1-8][+#]?|[a-h][1-8][+#]?)$/.test(text)
    if (!isMove) return

    await playMove(conn, m, game, chat, text)
  } catch (e) {
    console.log('Chess all error:', e)
  }
}

export default handler