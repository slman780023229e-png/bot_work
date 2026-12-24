// plugins/شطرنج.js - مربوط بنفس ستايل اكس او
import { ButtonV2 } from '../core/NIXCODE.js'
import { Chess } from 'chess.js'
import { createCanvas } from 'canvas'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// ============================================
// ✦ الأسماء الفخمة - نفس اكس او
// ============================================
let FANCY_NAMES = {
  '967780023229': '𝓢𝓪𝓵𝓶𝓪𝓷',
  '967783028397': '𝓢𝓪𝓵𝓶𝓪𝓷',
  '967715795639': '𝓢𝓪𝓵𝓶𝓪𝓷',
  '212779899525': '𝓐𝔂𝓪𝓱',
  '212645520893': '𝓐𝔂𝓪𝓱',
}

let getFancyName = (jid) => {
  if (!jid) return 'Player'
  let num = String(jid).split('@')[0].split(':')[0].replace(/\D/g, '')
  if (FANCY_NAMES[num]) return FANCY_NAMES[num]
  for (let k in FANCY_NAMES) {
    if (num.endsWith(k) || k.endsWith(num)) return FANCY_NAMES[k]
  }
  return `Player ${num.slice(-4)}`
}

let tag = (jid) => {
  if (!jid) return ''
  let num = String(jid).split('@')[0].split(':')[0].replace(/\D/g, '')
  return `@${num} ${getFancyName(jid)}`
}

let same = (a, b) => {
  if (!a || !b) return false
  if (a === b) return true
  let na = String(a).split('@')[0].split(':')[0].replace(/\D/g, '')
  let nb = String(b).split('@')[0].split(':')[0].replace(/\D/g, '')
  if (!na || !nb) return false
  if (na === nb) return true
  if (na.length >= 9 && nb.length >= 9 && na.slice(-9) === nb.slice(-9)) return true
  return false
}

// ============================================
// ✦ الإطار - نفس اكس او
// ============================================
let TOP = `*◇❐ ═━╾ ♟️ ╼━═ ❐◇*`
let BOTTOM = `*◇❐ ═━╾ ♟️ ╼━═ ❐◇*`
let frame = (body) => `${TOP}\n${body}\n${BOTTOM}`

let games = {}
let points = {}

let addPoints = (id, n) => {
  let num = String(id).split('@')[0].split(':')[0].replace(/\D/g, '')
  points[num] = (points[num] || 0) + n
  return points[num]
}

// ============================================
// ✦ محرك الشطرنج
// ============================================
const values = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 }
const pieceNames = { p: 'بيدق', n: 'حصان', b: 'فيل', r: 'قلعة', q: 'وزير', k: 'ملك' }

function evaluate(chess) {
  let s = 0
  for (let row of chess.board()) {
    for (let p of row) {
      if (!p) continue
      s += p.color === 'w' ? (values[p.type] || 0) : -(values[p.type] || 0)
    }
  }
  return s
}

function getBestMove(chess) {
  let moves = chess.moves({ verbose: true })
  if (!moves.length) return null
  let best = moves[0], bestScore = -Infinity
  let isBlack = chess.turn() === 'b'
  for (let m of moves) {
    chess.move(m)
    let s = evaluate(chess)
    if (isBlack) s = -s
    s += Math.random() * 20
    if (chess.inCheck()) s += 60
    chess.undo()
    if (s > bestScore) { bestScore = s; best = m }
  }
  return best
}

function explainMove(chess, move) {
  if (!move) return ''
  if (move.captured) return `تاكل ${pieceNames[move.captured]} حق خصمك`
  if (move.promotion) return 'ترقي البيدق لوزير، أقوى حركة'
  if (move.san.includes('#')) return 'كش مات!'
  if (move.san.includes('+')) return 'تسوي كش على الملك'
  if (move.san.includes('O-O')) return 'تبييت، تحمي ملكك'
  if (move.piece === 'n' || move.piece === 'b') return 'تطلع قطعة قوية للوسط'
  if (move.piece === 'p' && (move.to[1] === '4' || move.to[1] === '5')) return 'تقدم جنديك للوسط وتسيطر'
  if (move.piece === 'k') return 'تحرك الملك عشان تحميه'
  return 'حركة آمنة وتطور لعبك'
}

async function drawBoard(chess) {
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
  const out = path.join(__dirname, 'chess.png')
  fs.writeFileSync(out, canvas.toBuffer('image/png'))
  return out
}

async function sendBoard(conn, chat, game, body, mentions = []) {
  const img = await drawBoard(game.chess)
  let turnName = game.chess.turn() === 'w' ? tag(game.white) : tag(game.black)
  let msg = `${body}\n\n*الدور على:* ${turnName}\n*عدد الحركات:* ${game.chess.history().length}`
  if (game.chess.inCheck()) msg += `\n\n⚠️ *كش!* لازم تحمي ملكك`
  if (game.teach && game.chess.turn() === 'w') {
    let hint = getBestMove(game.chess)
    if (hint) msg += `\n\n💡 *نصيحة المعلم:*\nالعب *${hint.san}*\nليش؟ ${explainMove(game.chess, hint)}`
  }
  return await conn.sendMessage(chat, { image: { url: img }, caption: frame(msg), mentions })
}

function getSelectedId(m) {
  try {
    let msg = m?.message
    if (!msg) return ''
    msg = msg.ephemeralMessage?.message || msg.viewOnceMessage?.message || msg.viewOnceMessageV2?.message || msg
    if (msg?.listResponseMessage?.singleSelectReply?.selectedRowId) return String(msg.listResponseMessage.singleSelectReply.selectedRowId).trim()
    if (msg?.buttonsResponseMessage?.selectedButtonId) return String(msg.buttonsResponseMessage.selectedButtonId).trim()
    if (msg?.templateButtonReplyMessage?.selectedId) return String(msg.templateButtonReplyMessage.selectedId).trim()
    let pj = msg?.interactiveResponseMessage?.nativeFlowResponseMessage?.paramsJson
    if (pj) {
      try { let p = typeof pj === 'string' ? JSON.parse(pj) : pj; if (p?.id) return String(p.id).trim() } catch {}
    }
    if (msg?.interactiveResponseMessage?.body?.text) return String(msg.interactiveResponseMessage.body.text).trim()
    return ''
  } catch { return '' }
}

async function startTeach(conn, chat, m) {
  if (games[chat]) {
    await conn.sendMessage(chat, { text: frame('⚠️ في لعبة شغالة، اكتب *انهاء* أول') }, { quoted: m })
    return
  }
  games[chat] = { chess: new Chess(), mode: 'bot', teach: true, white: m.sender, black: 'bot', whiteName: getFancyName(m.sender), blackName: 'البوت المعلم 👨‍🏫' }
  await conn.sendMessage(chat, { text: frame(`👨‍🏫 *أهلاً فيك في مدرسة الشطرنج!*\n\nأنا بعلمك وأنت تلعب.\nكل دور بعطيك نصيحة: وش تلعب وليش.\n\n*هدفك:* تحاصر ملكي وتسوي كش مات.\n\n*تذكير سريع:*\n• d4 = جندي\n• Nf3 = حصان\n• Ke2 = ملك\n\nأفضل بداية: العب *d4*\nليش؟ تسيطر على الوسط.\n\nالحين اكتب بس *d4*`) }, { quoted: m })
  await sendBoard(conn, chat, games[chat], '♟️ *لعبة تعليم بدأت!*')
}

async function startNormal(conn, chat, m) {
  if (games[chat]) return
  games[chat] = { chess: new Chess(), mode: 'bot', teach: false, white: m.sender, black: 'bot', whiteName: getFancyName(m.sender), blackName: 'البوت 🤖' }
  await sendBoard(conn, chat, games[chat], '♟️ *لعبة بدأت!* انت الأبيض\nاكتب حركتك بس مثل `e4`')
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
    await conn.sendMessage(chat, { text: frame(`❌ حركة غلط!\n\n*تذكير:*\n• الجندي: \`d4\`\n• الملك: \`Ke2\`\n• الحصان: \`Nf3\``) }, { quoted: m })
    return
  }
  if (chess.isCheckmate()) {
    let winner = game.mode === 'bot' ? sender : (chess.turn() === 'b' ? game.white : game.black)
    let wPoints = addPoints(winner, 50)
    await sendBoard(conn, chat, game, `🏆 *كش مات!* فاز ${tag(winner)}\n💎 +50 | رصيدك ${wPoints}`)
    delete games[chat]
    return
  }
  if (chess.isDraw() || chess.isStalemate() || chess.isThreefoldRepetition() || chess.isInsufficientMaterial()) {
    await sendBoard(conn, chat, game, '🤝 *تعادل!*')
    delete games[chat]
    return
  }
  if (game.mode === 'bot') {
    let botMove = getBestMove(chess)
    if (botMove) chess.move(botMove)
    if (chess.isCheckmate()) {
      await sendBoard(conn, chat, game, '🏆 *البوت فاز عليك!* كش مات\nلا تزعل، جرب مرة ثانية')
      delete games[chat]
      return
    }
    if (chess.isDraw() || chess.isStalemate()) {
      await sendBoard(conn, chat, game, '🤝 *تعادل!*')
      delete games[chat]
      return
    }
    let extra = game.teach ? `\n\n📚 *شرح حركة البوت:*\nالبوت لعب *${botMove.san}*، ${explainMove(chess, botMove)}` : ''
    await sendBoard(conn, chat, game, `✅ لعبت: *${move.san}*${game.teach ? ` - ${explainMove(chess, move)}` : ''}\n🤖 البوت لعب: *${botMove.san}*${extra}\n\nاكتب حركتك الجاية بس`)
    return
  }
  await sendBoard(conn, chat, game, `✅ لعبت: *${move.san}*`, [game.white, game.black])
}

// ============================================
// ✦ بداية اللعبة - مثل اكس او
// ============================================
let handler = async (m, { conn, usedPrefix }) => {
  try {
    let chat = m.chat
    let sender = m.sender
    let args = (m.text || '').replace(/^[.!/#]\s*(شطرنج|chess)\s*/i, '').trim().toLowerCase()

    // شطرنج تعليم
    if (args === 'تعليم' || args === 'تعلم') {
      await startTeach(conn, chat, m)
      return
    }
    // شطرنج ضد شخص
    let mentioned = m.mentionedJid?.[0]
    if (mentioned) {
      if (games[chat]) return m.reply(frame('⚠️ في لعبة شغالة حالياً'))
      if (same(mentioned, sender)) return m.reply(frame('❌ ما تقدر تلعب مع نفسك 😂'))
      games[chat] = { chess: new Chess(), mode: 'pvp', teach: false, white: sender, black: mentioned, whiteName: getFancyName(sender), blackName: getFancyName(mentioned) }
      await sendBoard(conn, chat, games[chat], `♟️ *تحدي شطرنج 1 ضد 1!*\n${tag(sender)} ⚪ 🆚 ⚫ ${tag(mentioned)}`)
      return
    }
    // شطرنج عادي ضد البوت
    await startNormal(conn, chat, m)
  } catch (e) {
    console.log('Chess handler error:', e)
  }
}
handler.help = ['شطرنج']
handler.tags = ['game']
handler.command = /^(شطرنج|chess)$/i

// ============================================
// ✦ المستمع - handler.all مثل اكس او بالضبط
// ============================================
handler.all = async (m, { conn }) => {
  try {
    if (m.isBaileys && !m.fromMe) return
    if (!m.message) return

    let chat = m.chat
    let sender = m.sender || (m.fromMe ? (conn.user?.jid || conn.user?.id) : '')
    if (!sender) return

    let rawText = getSelectedId(m) || m.text || m.body || ''
    let text = String(rawText).trim().toLowerCase().replace(/^[.!/#]/, '')

    // تعليم لحالها - هذا اللي كان ناقص
    if (text === 'تعليم' || text === 'تعلم' || text === 'شطرنج تعليم' || text === 'شطرنج تعلم') {
      await startTeach(conn, chat, m)
      return
    }
    if (text === 'شطرنج') {
      await startNormal(conn, chat, m)
      return
    }
    if (text === 'انهاء' || text === 'استسلام' || text === 'الغاء' || text === 'شطرنج انهاء') {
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