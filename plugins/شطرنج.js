// plugins/شطرنج.js - النسخة النهائية مع الصور
import { Chess } from 'chess.js'
import { createCanvas } from 'canvas'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

let games = {}

let TOP = `*◇❐ ═━╾ ♟️ ╼━═ ❐◇*`
let BOTTOM = `*◇❐ ═━╾ ♟️ ╼━═ ❐◇*`
let frame = (body) => `${TOP}\n${body}\n${BOTTOM}`

function getName(m) { return m.pushName || 'اللاعب' }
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

function renderBoardText(chess) {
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

// ===== رسم الصورة - مع حماية =====
async function drawBoard(chess) {
  try {
    const size = 640, cell = 80
    const canvas = createCanvas(size, size)
    const ctx = canvas.getContext('2d')
    const light = '#EBECD0', dark = '#779556'
    const board = chess.board()
    ctx.font = 'bold 18px Arial'
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? light : dark
      ctx.fillRect(c * cell, r * cell, cell, cell)
      if (c === 0) { ctx.fillStyle = (r + c) % 2 === 0 ? dark : light; ctx.fillText(String(8 - r), 5, r * cell + 20) }
      if (r === 7) { ctx.fillStyle = (r + c) % 2 === 0 ? dark : light; ctx.fillText('abcdefgh'[c], c * cell + 62, 635) }
    }
    if (chess.inCheck()) {
      for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
        let p = board[r][c]
        if (p && p.type === 'k' && p.color === chess.turn()) {
          ctx.fillStyle = 'rgba(255,0,0,0.55)'
          ctx.beginPath(); ctx.arc(c * cell + 40, r * cell + 40, 38, 0, Math.PI * 2); ctx.fill()
        }
      }
    }
    const pieces = { wK: '♔', wQ: '♕', wR: '♖', wB: '♗', wN: '♘', wP: '♙', bK: '♚', bQ: '♛', bR: '♜', bB: '♝', bN: '♞', bP: '♟' }
    ctx.font = '58px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
      let p = board[r][c]; if (!p) continue
      let char = pieces[p.color + p.type.toUpperCase()]
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillText(char, c * cell + 42, r * cell + 43)
      ctx.fillStyle = p.color === 'w' ? '#FFFFFF' : '#111111'; ctx.fillText(char, c * cell + 40, r * cell + 40)
    }
    const out = path.join(__dirname, `chess_${Date.now()}.png`)
    fs.writeFileSync(out, canvas.toBuffer('image/png'))
    return out
  } catch (e) {
    console.log('[شطرنج] فشل رسم الصورة، برجع للنص:', e.message)
    return null
  }
}

function getTeachStep(game) {
  let n = game.chess.history().length
  if (n === 0) return `*الخطوة 1:* العب *d4*\nليش؟ تسيطر على الوسط وتفتح المجال للفيل والوزير.`
  if (n === 2) return `*الخطوة 2:* العب *Nf3*\nليش؟ تطلع الحصان للوسط، الحصان في الوسط يتحكم بـ 8 مربعات.`
  if (n === 4) return `*الخطوة 3:* العب *e3* أو *Bc4*\nليش؟ تطلع الفيل وتجهز للتبييت.`
  if (n === 6) return `*الخطوة 4:* العب *O-O* (تبييت)\nليش؟ تحمي ملكك في الزاوية وتطلع القلعة.`
  if (n >= 8) return `*الخطوة 5:* صرت تعرف الأساس.\nالقاعدة: لا تطلع الوزير بدري، ولا تحرك نفس القطعة مرتين.`
  return ''
}

function getBestMove(chess) {
  let moves = chess.moves({ verbose: true })
  if (!moves.length) return null
  let cap = moves.find(m => m.captured)
  if (cap && Math.random() > 0.3) return cap
  return moves[Math.floor(Math.random() * moves.length)]
}

// ===== إرسال الصورة مع بديل نصي إذا فشلت =====
async function sendBoard(conn, chat, game, text, mentions = []) {
  let turn = game.chess.turn() === 'w' ? 'الأبيض ⚪' : 'الأسود ⚫'
  let full = frame(`${text}\n\n*الدور على:* ${turn}\n*عدد الحركات:* ${game.chess.history().length}`)
  let imgPath = await drawBoard(game.chess)
  if (imgPath) {
    try {
      await conn.sendMessage(chat, { image: { url: imgPath }, caption: full, mentions })
      try { fs.unlinkSync(imgPath) } catch {}
      return
    } catch (e) {
      console.log('[شطرنج] فشل إرسال الصورة:', e.message)
    }
  }
  // إذا الصورة فشلت، نرسل نص
  let fallback = frame(`${text}\n\n\`\`\`\n${renderBoardText(game.chess)}\n\`\`\`\n\n*الدور على:* ${turn}`)
  await conn.sendMessage(chat, { text: fallback, mentions })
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
  await sendBoard(conn, chat, games[chat], `♟️ *تحدي شطرنج 1 ضد 1!*\n${tag(m.sender)} ⚪ 🆚 ⚫ ${tag(opp)}\n\nالأبيض يبدأ أول`, [m.sender, opp])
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
    await sendBoard(conn, chat, game, `🏆 *كش مات!* فاز ${tag(winner)} 🎉`, [game.white, game.black].filter(Boolean))
    delete games[chat]
    return
  }
  if (chess.isDraw() || chess.isStalemate()) {
    await sendBoard(conn, chat, game, '🤝 *تعادل!*')
    delete games[chat]
    return
  }
  if (game.mode === 'bot') {
    let botMove = getBestMove(chess)
    if (botMove) chess.move(botMove)
    if (chess.isCheckmate()) {
      await sendBoard(conn, chat, game, '🏆 *البوت فاز عليك!* كش مات')
      delete games[chat]
      return
    }
    if (chess.isDraw() || chess.isStalemate()) {
      await sendBoard(conn, chat, game, '🤝 *تعادل!*')
      delete games[chat]
      return
    }
    let teachText = game.teach ? `\n\n📚 *الدرس الجاي:*\n${getTeachStep(game)}` : ''
    await sendBoard(conn, chat, game, `✅ لعبت: *${move.san}*\n🤖 البوت لعب: *${botMove ? botMove.san : ''}*${teachText}\n\nاكتب حركتك الجاية بس`)
    return
  }
  await sendBoard(conn, chat, game, `✅ لعبت: *${move.san}*`, [game.white, game.black])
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