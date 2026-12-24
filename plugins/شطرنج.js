// plugins/شطرنج.js - نسخة sharp اللي تشتغل عندك
import { Chess } from 'chess.js'
import sharp from 'sharp'

let games = {}

let TOP = `*◇❐ ═━╾ ♟️ ╼━═ ❐◇*`
let BOTTOM = `*◇❐ ═━╾ ♟️ ╼━═ ❐◇*`
let frame = (body) => `${TOP}\n${body}\n${BOTTOM}`

function tag(jid) {
  if (!jid) return ''
  let num = String(jid).split('@')[0].split(':')[0].replace(/\D/g, '')
  return `@${num}`
}
function same(a, b) {
  if (!a || !b) return false
  if (a === b) return true
  let na = String(a).split('@')[0].split(':')[0].replace(/\D/g, '')
  let nb = String(b).split('@')[0].split(':')[0].replace(/\D/g, '')
  return na === nb
}

// ===== رسم الصورة بنفس طريقة كودك القديم - sharp + SVG =====
const P = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' }

async function sendBoard(conn, chat, game, cap, mentions = [], quoted = null) {
  try {
    let s = 640, q = 80
    let svg = `<svg width="${s}" height="${s}" xmlns="http://www.w3.org/2000/svg">`
    // الرقعة
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
      svg += `<rect x="${c * q}" y="${r * q}" width="${q}" height="${q}" fill="${(r + c) % 2 ? '#b58863' : '#f0d9b5'}"/>`
    }
    // الإحداثيات
    for (let c = 0; c < 8; c++) {
      svg += `<text x="${c * q + 8}" y="${7 * q + 18}" font-size="16" fill="${(7 + c) % 2 ? '#f0d9b5' : '#b58863'}" font-weight="bold">${'abcdefgh'[c]}</text>`
    }
    for (let r = 0; r < 8; r++) {
      svg += `<text x="6" y="${r * q + 20}" font-size="16" fill="${(r + 0) % 2 ? '#b58863' : '#f0d9b5'}" font-weight="bold">${8 - r}</text>`
    }
    // القطع
    game.chess.board().forEach((row, r) => row.forEach((p, c) => {
      if (p) svg += `<text x="${c * q + 40}" y="${r * q + 58}" font-size="58" text-anchor="middle" fill="${p.color == 'w' ? '#fff' : '#000'}" stroke="${p.color == 'w' ? '#000' : '#fff'}" stroke-width="1">${P[p.type]}</text>`
    }))
    svg += `</svg>`
    let img = await sharp(Buffer.from(svg)).png().toBuffer()
    return await conn.sendMessage(chat, { image: img, caption: frame(cap), mentions }, { quoted })
  } catch (e) {
    console.log('[شطرنج] فشل sharp:', e.message)
    // بديل نصي إذا فشل
    await conn.sendMessage(chat, { text: frame(cap) }, { quoted })
  }
}

function getTeachStep(game) {
  let n = game.chess.history().length
  if (n === 0) return `*الخطوة 1:* العب *d4*\nليش؟ تسيطر على الوسط وتفتح المجال للفيل والوزير.`
  if (n === 2) return `*الخطوة 2:* العب *Nf3*\nليش؟ تطلع الحصان للوسط، الحصان في الوسط يتحكم بـ 8 مربعات، وفي الطرف بس مربعين.`
  if (n === 4) return `*الخطوة 3:* العب *e3* أو *Bc4*\nليش؟ تطلع الفيل وتجهز للتبييت.`
  if (n === 6) return `*الخطوة 4:* العب *O-O* (تبييت)\nليش؟ تحمي ملكك في الزاوية وتطلع القلعة.`
  if (n >= 8) return `*الخطوة 5:* صرت تعرف الأساس.\nالقاعدة: لا تطلع الوزير بدري، ولا تحرك نفس القطعة مرتين.`
  return ''
}

function getBestMove(chess) {
  let moves = chess.moves({ verbose: true })
  if (!moves.length) return null
  let caps = moves.filter(x => x.captured)
  let pool = caps.length && Math.random() < 0.8 ? caps : moves
  return pool[Math.floor(Math.random() * pool.length)]
}

async function startTeach(conn, chat, m) {
  if (games[chat]) {
    await conn.sendMessage(chat, { text: frame('⚠️ في لعبة شغالة، اكتب *انهاء* أول') }, { quoted: m })
    return
  }
  games[chat] = { chess: new Chess(), mode: 'bot', teach: true, white: m.sender }
  await conn.sendMessage(chat, { text: frame(`👨‍🏫 *أهلاً فيك في مدرسة الشطرنج!*\n\n*هدفك:* تحاصر ملك خصمك وتسوي *كش مات*.\n\n*القطع:*\n• الجندي ♙: قدام خطوة، ياكل مايل\n• الحصان ♘: حرف L وينط\n• الفيل ♗: مايل\n• القلعة ♖: طول وعرض\n• الوزير ♕: كل الاتجاهات\n• الملك ♔: خطوة واحدة\n\n${getTeachStep(games[chat])}\n\nالحين اكتب بس *d4*`) }, { quoted: m })
  await sendBoard(conn, chat, games[chat], '♟️ *لعبة تعليم بدأت!*')
}

async function startNormal(conn, chat, m) {
  if (games[chat]) return
  games[chat] = { chess: new Chess(), mode: 'bot', teach: false, white: m.sender }
  await sendBoard(conn, chat, games[chat], '♟️ *لعبة بدأت!* انت الأبيض\nاكتب حركتك بس مثل `e4`')
}

async function startPvP(conn, chat, m, opp) {
  if (games[chat]) {
    await conn.sendMessage(chat, { text: frame('⚠️ في لعبة شغالة حالياً') }, { quoted: m })
    return
  }
  if (same(opp, m.sender)) {
    await conn.sendMessage(chat, { text: frame('❌ ما تقدر تلعب مع نفسك 😂') }, { quoted: m })
    return
  }
  games[chat] = { chess: new Chess(), mode: 'pvp', teach: false, white: m.sender, black: opp }
  await sendBoard(conn, chat, games[chat], `♟️ *تحدي شطرنج 1 ضد 1!*\n${tag(m.sender)} ⚪ 🆚 ⚫ ${tag(opp)}\n\nالأبيض يبدأ أول\nاكتب حركتك مثل \`e4\``, [m.sender, opp], m)
}

async function playMove(conn, m, game, chat, text) {
  let chess = game.chess
  let sender = m.sender
  if (game.mode === 'pvp') {
    let expected = chess.turn() === 'w' ? game.white : game.black
    if (!same(sender, expected)) return
  }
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
    let winner = game.mode === 'bot' ? sender : (chess.turn() === 'b' ? game.white : game.black)
    await sendBoard(conn, chat, game, `🏆 *كش مات!* فاز ${tag(winner)} 🎉`, [game.white, game.black].filter(Boolean), m)
    delete games[chat]
    return
  }
  if (chess.isDraw() || chess.isStalemate()) {
    await sendBoard(conn, chat, game, '🤝 *تعادل!*', [], m)
    delete games[chat]
    return
  }
  if (game.mode === 'bot') {
    let botMoveObj = getBestMove(chess)
    let botMove = null
    if (botMoveObj) botMove = chess.move(botMoveObj.san)
    if (chess.isCheckmate()) {
      await sendBoard(conn, chat, game, `لعبت ${move.san} وانا ${botMove.san}\n🏆 كش مات، فزت عليك`, [], m)
      delete games[chat]
      return
    }
    let teachText = game.teach ? `\n\n📚 *الدرس الجاي:*\n${getTeachStep(game)}` : ''
    await sendBoard(conn, chat, game, `✅ لعبت *${move.san}*\n🤖 انا لعبت *${botMove ? botMove.san : ''}*${chess.isCheck() ? ' ⚠️ كش' : ''}${teachText}\n\nدورك`, [], m)
    return
  }
  await sendBoard(conn, chat, game, `✅ لعبت: *${move.san}*`, [game.white, game.black], m)
}

let handler = async (m, { conn }) => {
  let chat = m.chat
  let raw = (m.text || '').replace(/^[.!/#]\s*(شطرنج|chess)\s*/i, '').trim().toLowerCase()
  let opp = m.mentionedJid?.[0]
  let quoted = null
  try {
    let ctx = m.message?.extendedTextMessage?.contextInfo || {}
    if (ctx.participant) quoted = ctx.participant
    if (m.quoted?.sender) quoted = m.quoted.sender
  } catch {}
  if (opp || quoted) {
    await startPvP(conn, chat, m, opp || quoted)
    return
  }
  if (raw === 'تعليم' || raw === 'تعلم') {
    await startTeach(conn, chat, m)
    return
  }
  await startNormal(conn, chat, m)
}
handler.help = ['شطرنج']
handler.tags = ['game']
handler.command = /^(شطرنج|chess)$/i

handler.all = async (m, { conn }) => {
  try {
    if (!m.message) return
    let chat = m.chat
    let rawText = m.text || m.body || ''
    let text = String(rawText).trim().toLowerCase().replace(/^[.!/#]/, '')
    if (!text) return
    if (text === 'تعليم' || text === 'تعلم' || text === 'شطرنج تعليم' || text === 'شطرنج تعلم') {
      await startTeach(conn, chat, m)
      return
    }
    if (text === 'شطرنج') {
      await startNormal(conn, chat, m)
      return
    }
    if (text.startsWith('شطرنج @') || text.startsWith('شطرنج رد')) {
      let opp = m.mentionedJid?.[0]
      let quoted = null
      try {
        let ctx = m.message?.extendedTextMessage?.contextInfo || {}
        if (ctx.participant) quoted = ctx.participant
        if (m.quoted?.sender) quoted = m.quoted.sender
      } catch {}
      let target = opp || quoted
      if (target) { await startPvP(conn, chat, m, target); return }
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