// plugins/شطرنج.js
// ✧ ARTHUR BOT — Chess v4 | Baileys 7 + chess.js + sharp
// إصلاح قراءة الرسائل، منع تكرار الحركة، حفظ التحديات، وتحسين سلامة المباراة.

import { Chess } from 'chess.js'
import sharp from 'sharp'
import fs from 'node:fs/promises'
import path from 'node:path'

const DB_DIR = path.join(process.cwd(), 'database')
const DB_FILE = path.join(DB_DIR, 'chess.json')
const games = new Map()
const pendingChallenges = new Map()
const seenMessages = new Map()

let store = { games: {}, stats: {}, pendingChallenges: {} }

const PIECES = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' }
const LEVELS = {
  easy: { name: 'سهل', depth: 1, blunder: 0.30, maxNodes: 5000 },
  medium: { name: 'متوسط', depth: 2, blunder: 0.10, maxNodes: 10000 },
  hard: { name: 'صعب', depth: 3, blunder: 0.015, maxNodes: 22000 }
}
const VALUES = { p: 100, n: 320, b: 335, r: 500, q: 900, k: 20000 }
const TOP = '◇❐ ═━╾ ♟️ ╼━═ ❐◇'
const frame = text => `*${TOP}*\n${text}\n*${TOP}*`

function normalizeJid(jid = '') {
  return String(jid).split('@')[0].split(':')[0].replace(/\D/g, '')
}

function same(a, b) {
  return !!a && !!b && (String(a) === String(b) || normalizeJid(a) === normalizeJid(b))
}

function mention(jid) {
  return jid ? `@${normalizeJid(jid)}` : 'لاعب'
}

function xml(value = '') {
  return String(value).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;'
  })[c])
}

function extractText(m) {
  const msg = m?.message || m?.msg || {}
  const context = msg.extendedTextMessage?.contextInfo || {}
  const candidates = [
    m?.text,
    m?.body,
    msg.conversation,
    msg.extendedTextMessage?.text,
    msg.imageMessage?.caption,
    msg.videoMessage?.caption,
    msg.documentMessage?.caption,
    msg.buttonsResponseMessage?.selectedButtonId,
    msg.templateButtonReplyMessage?.selectedId,
    msg.listResponseMessage?.singleSelectReply?.selectedRowId,
    msg.interactiveResponseMessage?.body?.text,
    context.quotedMessage?.conversation
  ]
  return String(candidates.find(v => typeof v === 'string' && v.trim()) || '').trim()
}

function parseMove(chess, input) {
  const text = String(input || '').trim().replace(/[!?]+$/g, '')
  const uci = text.toLowerCase().replace(/[\s-]+/g, '')
  if (/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)) {
    return {
      from: uci.slice(0, 2),
      to: uci.slice(2, 4),
      promotion: uci[4] || 'q'
    }
  }
  const spaced = text.match(/^([a-h][1-8])\s+([a-h][1-8])(?:\s+([qrbn]))?$/i)
  if (spaced) {
    return {
      from: spaced[1].toLowerCase(),
      to: spaced[2].toLowerCase(),
      promotion: (spaced[3] || 'q').toLowerCase()
    }
  }
  return text.replace(/^0-0-0$/i, 'O-O-O').replace(/^0-0$/i, 'O-O')
}

function evaluate(chess) {
  const board = chess.board()
  let score = 0

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c]
      if (!p) continue

      const sign = p.color === 'w' ? 1 : -1
      const center = 3.5 - (Math.abs(3.5 - r) + Math.abs(3.5 - c)) / 2
      let positional = 0

      if (p.type === 'p') positional = (p.color === 'w' ? 6 - r : r - 1) * 7
      if (p.type === 'n' || p.type === 'b') positional = center * (p.type === 'n' ? 9 : 5)
      if (p.type === 'q') positional = center * 2

      score += sign * (VALUES[p.type] + positional)
    }
  }

  if (chess.isCheck()) score += chess.turn() === 'w' ? -25 : 25
  return score
}

function minimax(chess, depth, alpha, beta, maximizing, budget) {
  budget.nodes++

  if (budget.nodes >= budget.maxNodes || depth === 0 || chess.isGameOver()) {
    if (chess.isCheckmate()) return chess.turn() === 'w' ? -100000 - depth : 100000 + depth
    return evaluate(chess)
  }

  const moves = chess.moves({ verbose: true }).sort((a, b) => {
    const av = a.captured ? VALUES[a.captured] : 0
    const bv = b.captured ? VALUES[b.captured] : 0
    return bv - av
  })

  if (maximizing) {
    let best = -Infinity
    for (const move of moves) {
      chess.move(move)
      const value = minimax(chess, depth - 1, alpha, beta, false, budget)
      chess.undo()
      best = Math.max(best, value)
      alpha = Math.max(alpha, best)
      if (beta <= alpha || budget.nodes >= budget.maxNodes) break
    }
    return best
  }

  let best = Infinity
  for (const move of moves) {
    chess.move(move)
    const value = minimax(chess, depth - 1, alpha, beta, true, budget)
    chess.undo()
    best = Math.min(best, value)
    beta = Math.min(beta, best)
    if (beta <= alpha || budget.nodes >= budget.maxNodes) break
  }
  return best
}

function chooseBotMove(chess, levelName = 'medium') {
  const level = LEVELS[levelName] || LEVELS.medium
  const moves = chess.moves({ verbose: true })
  if (!moves.length) return null

  const maximizing = chess.turn() === 'w'
  const scored = []

  // لا نسمح للبحث بتجاوز ميزانية العقد بصورة كبيرة.
  const budget = { nodes: 0, maxNodes: level.maxNodes }

  for (const move of moves) {
    if (budget.nodes >= budget.maxNodes && scored.length) break

    chess.move(move)
    const score = minimax(chess, level.depth - 1, -Infinity, Infinity, !maximizing, budget)
    chess.undo()

    scored.push({ move, score })
  }

  if (!scored.length) return moves[Math.floor(Math.random() * moves.length)]

  scored.sort((a, b) => maximizing ? b.score - a.score : a.score - b.score)

  const top = scored.slice(0, Math.min(3, scored.length))
  if (Math.random() < level.blunder && scored.length > 3) {
    return scored[Math.floor(Math.random() * Math.min(8, scored.length))].move
  }

  const pick = levelName === 'easy' && top.length > 1
    ? top[Math.floor(Math.random() * top.length)]
    : top[0]

  return pick?.move || moves[0]
}

function explainMove(move, before, after) {
  if (after.isCheckmate()) return 'كش مات! انتهت المباراة بهذه الحركة.'
  if (move.san === 'O-O' || move.san === 'O-O-O') {
    return 'هذه حركة تبييت: نقلت الملك إلى مكان أكثر أماناً وأخرجت القلعة إلى اللعب.'
  }
  if (move.captured) {
    return `أكلت قطعة من الخصم (${pieceName(move.captured)}). حاول التأكد أن قطعتك لن تُؤكل مجاناً بعد ذلك.`
  }
  if (after.isCheck()) return 'كش! ملك الخصم مهدد الآن.'
  if (move.piece === 'p' && ['d4', 'e4', 'd5', 'e5'].includes(move.to)) {
    return 'حركة جيدة للسيطرة على وسط الرقعة وفتح الطريق أمام قطعك.'
  }
  if (move.piece === 'n' || move.piece === 'b') {
    return 'طوّرت قطعة خفيفة وأدخلتها إلى اللعب. حاول إخراج بقية القطع ثم أمّن الملك بالتبييت.'
  }
  if (move.piece === 'q' && before.history().length < 8) {
    return 'تنبيه: إخراج الوزير مبكراً قد يعرّضه للمطاردة. غالباً الأفضل تطوير الأحصنة والفيلة أولاً.'
  }
  if (move.piece === 'k') {
    return 'حرّكت الملك. انتبه إلى المربعات التي يسيطر عليها الخصم قبل تحريكه.'
  }
  return 'حركة قانونية. راقب القطع المهددة، وسيطر على الوسط، وحاول تطوير قطعك وحماية الملك.'
}

function pieceName(type) {
  return ({
    p: 'الجندي', n: 'الحصان', b: 'الفيل',
    r: 'القلعة', q: 'الوزير', k: 'الملك'
  })[type] || 'القطعة'
}

function lessonHint(chess) {
  const n = chess.history().length
  if (n === 0 && chess.turn() === 'w') return 'ابدأ بالسيطرة على الوسط: جرّب e2 e4 أو d2 d4.'
  if (n <= 2) return 'طوّر الحصان أو الفيل نحو الوسط، ولا تخرج الوزير مبكراً.'
  if (n <= 6) return 'أخرج قطعك الخفيفة، ثم فكّر في التبييت لحماية الملك.'
  return 'قبل كل حركة اسأل نفسك: هل قطعتي مهددة؟ وهل أستطيع تهديد قطعة أو صنع كش؟'
}

function getStatus(chess) {
  if (chess.isCheckmate()) return { over: true, text: '🏆 كش مات! انتهت المباراة.' }
  if (chess.isStalemate()) return { over: true, text: '🤝 تعادل بسبب الجمود.' }
  if (chess.isThreefoldRepetition()) return { over: true, text: '🤝 تعادل بسبب تكرار الوضعية.' }
  if (chess.isInsufficientMaterial()) return { over: true, text: '🤝 تعادل: القطع المتبقية لا تكفي للكش مات.' }
  if (chess.isDraw()) return { over: true, text: '🤝 انتهت المباراة بالتعادل.' }
  return {
    over: false,
    text: chess.isCheck() ? '⚠️ كش! الملك مهدد.' : `الدور على ${chess.turn() === 'w' ? 'الأبيض' : 'الأسود'}.`
  }
}

async function loadStore() {
  try {
    await fs.mkdir(DB_DIR, { recursive: true })
    const parsed = JSON.parse(await fs.readFile(DB_FILE, 'utf8'))

    store = {
      games: parsed?.games || {},
      stats: parsed?.stats || {},
      pendingChallenges: parsed?.pendingChallenges || {}
    }

    for (const [chat, saved] of Object.entries(store.games)) {
      try {
        const chess = new Chess()
        for (const san of saved.history || []) chess.move(san)

        if (!chess.isGameOver()) {
          games.set(chat, { ...saved, chess, busy: false })
        } else {
          delete store.games[chat]
        }
      } catch (e) {
        console.error(`[شطرنج] تعذر استعادة مباراة ${chat}:`, e.message)
        delete store.games[chat]
      }
    }

    for (const [chat, challenge] of Object.entries(store.pendingChallenges)) {
      if (challenge?.white && challenge?.black) pendingChallenges.set(chat, challenge)
      else delete store.pendingChallenges[chat]
    }
  } catch (e) {
    if (e.code !== 'ENOENT') console.error('[شطرنج] load:', e.message)
    store = { games: {}, stats: {}, pendingChallenges: {} }
  }
}

async function saveStore() {
  try {
    await fs.mkdir(DB_DIR, { recursive: true })

    store.games = {}
    for (const [chat, game] of games) {
      store.games[chat] = {
        white: game.white,
        black: game.black,
        mode: game.mode,
        teach: game.teach,
        level: game.level,
        history: game.chess.history(),
        lastPlayer: game.lastPlayer
      }
    }

    store.pendingChallenges = Object.fromEntries(pendingChallenges)
    const tempFile = `${DB_FILE}.tmp`
    await fs.writeFile(tempFile, JSON.stringify(store, null, 2))
    await fs.rename(tempFile, DB_FILE)
  } catch (e) {
    console.error('[شطرنج] save:', e.message)
  }
}

await loadStore()

async function getAvatar(conn, jid) {
  try {
    const url = await conn.profilePictureUrl(jid, 'image')
    const res = await fetch(url)
    if (!res.ok) return null
    return Buffer.from(await res.arrayBuffer())
  } catch {
    return null
  }
}

async function renderBoard(conn, chat, game, caption, quoted = null) {
  const size = 720
  const cell = 90
  const boardTop = 190
  const boardLeft = 90

  let svg = `<svg width="900" height="980" xmlns="http://www.w3.org/2000/svg">
  <defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#101827"/><stop offset="1" stop-color="#26364d"/></linearGradient></defs>
  <rect width="900" height="980" rx="34" fill="url(#bg)"/>
  <text x="450" y="55" text-anchor="middle" font-size="28" font-weight="bold" fill="#f5d99a">ARTHUR CHESS</text>
  <text x="450" y="100" text-anchor="middle" font-size="22" fill="#ffffff">${xml(mention(game.white))} ${game.mode === 'bot' ? '⚔️ 🤖 آرثر' : '⚔️ ' + xml(mention(game.black))}</text>
  <text x="450" y="143" text-anchor="middle" font-size="18" fill="#d7e1ee">${xml(String(caption).replace(/\*/g, '').slice(0, 65))}</text>`

  const board = game.chess.board()
  const last = game.chess.history({ verbose: true }).at(-1)

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const x = boardLeft + c * cell
      const y = boardTop + r * cell
      const square = 'abcdefgh'[c] + (8 - r)
      const isLast = last && (last.from === square || last.to === square)
      const light = (r + c) % 2 === 0

      svg += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" fill="${isLast ? '#d6b94f' : light ? '#f0d9b5' : '#b58863'}"/>`

      const p = board[r][c]
      if (p) {
        svg += `<text x="${x + 45}" y="${y + 65}" text-anchor="middle" font-size="65" font-family="DejaVu Sans, Segoe UI Symbol, serif" fill="${p.color === 'w' ? '#fffdf5' : '#171717'}" stroke="${p.color === 'w' ? '#252525' : '#f7ead7'}" stroke-width="1.5" paint-order="stroke">${PIECES[p.type]}</text>`
      }

      // الإحداثيات خارج الرقعة.
      if (c === 0) {
        svg += `<text x="62" y="${y + 50}" text-anchor="middle" dominant-baseline="middle" font-size="24" font-weight="bold" font-family="DejaVu Sans, Arial, sans-serif" fill="#f5d99a" stroke="#101827" stroke-width="1.5" paint-order="stroke">${8 - r}</text>`
      }
      if (r === 7) {
        svg += `<text x="${x + 45}" y="${boardTop + size + 42}" text-anchor="middle" font-size="24" font-weight="bold" font-family="DejaVu Sans, Arial, sans-serif" fill="#f5d99a" stroke="#101827" stroke-width="1.5" paint-order="stroke">${'abcdefgh'[c]}</text>`
      }
    }
  }

  svg += `<rect x="${boardLeft}" y="${boardTop}" width="${size}" height="${size}" rx="4" fill="none" stroke="#e7c982" stroke-width="5"/>
  <text x="450" y="970" text-anchor="middle" font-size="17" fill="#cbd5e1">المستوى: ${game.mode === 'bot' ? (LEVELS[game.level] || LEVELS.medium).name : 'لاعب ضد لاعب'}</text></svg>`

  try {
    let image = await sharp(Buffer.from(svg)).png().toBuffer()
    const avatar = await getAvatar(conn, game.white)

    if (avatar) {
      const circle = Buffer.from('<svg width="116" height="116"><circle cx="58" cy="58" r="55" fill="white"/></svg>')
      const photo = await sharp(avatar).resize(104, 104, { fit: 'cover' }).png().toBuffer()
      const mask = Buffer.from('<svg width="104" height="104"><circle cx="52" cy="52" r="52" fill="white"/></svg>')
      const round = await sharp(photo).composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer()

      image = await sharp(image).composite([
        { input: circle, left: 25, top: 20 },
        { input: round, left: 31, top: 26 }
      ]).png().toBuffer()
    }

    const mentions = game.mode === 'bot' ? [game.white] : [game.white, game.black].filter(Boolean)
    return await conn.sendMessage(
      chat,
      { image, caption: frame(caption), mentions },
      quoted ? { quoted } : {}
    )
  } catch (e) {
    console.error('[شطرنج] render:', e.message)
    const mentions = [game.white, game.black].filter(Boolean)
    return conn.sendMessage(chat, { text: frame(caption), mentions }, quoted ? { quoted } : {})
  }
}

async function startBot(conn, chat, m, teach = false) {
  if (games.has(chat)) {
    return conn.sendMessage(chat, { text: frame('⚠️ توجد مباراة جارية. اكتب *شطرنج انهاء* أولاً.') }, { quoted: m })
  }

  pendingChallenges.delete(chat)
  games.set(chat, {
    chess: new Chess(),
    mode: 'bot',
    white: m.sender,
    black: null,
    teach,
    level: 'medium',
    busy: false,
    lastPlayer: m.sender
  })

  await saveStore()

  const game = games.get(chat)
  const intro = teach
    ? `📚 *مدرسة الشطرنج بدأت! هذا تعليم تفاعلي.*\nسأشرح لك كل حركة بعد أن تلعبها، وأعطيك نصائح حسب وضع الرقعة.\n\n${lessonHint(game.chess)}\n\nاكتب حركة مثل *e2 e4* أو *e4*.`
    : `♟️ *بدأت مباراة آرثر!*\nأنت الأبيض وأنا الأسود.\nالمستوى الحالي: *متوسط*.\n\nاكتب حركة مثل *e2 e4* أو *e4*.\nلتغيير المستوى: *.شطرنج صعوبة صعب*.`

  await conn.sendMessage(chat, { text: frame(intro) }, { quoted: m })
  await renderBoard(conn, chat, game, 'بدأت المباراة — أنت الأبيض')
}

async function startPvP(conn, chat, m, opponent) {
  if (games.has(chat)) {
    return conn.sendMessage(chat, { text: frame('⚠️ توجد مباراة جارية بالفعل.') }, { quoted: m })
  }
  if (pendingChallenges.has(chat)) {
    return conn.sendMessage(chat, { text: frame('⚠️ يوجد تحدٍ بانتظار الرد بالفعل.') }, { quoted: m })
  }
  if (!opponent || same(opponent, m.sender)) {
    return conn.sendMessage(chat, { text: frame('😂 لا يمكنك تحدي نفسك!') }, { quoted: m })
  }

  pendingChallenges.set(chat, { white: m.sender, black: opponent, createdAt: Date.now() })
  await saveStore()

  return conn.sendMessage(chat, {
    text: frame(`⚔️ *تحدي شطرنج جديد!*\n${mention(m.sender)} يتحدى ${mention(opponent)}.\n\nعلى اللاعب ${mention(opponent)} كتابة *.شطرنج قبول* أو *.شطرنج رفض*.\nالأبيض يبدأ إذا تم قبول التحدي.`),
    mentions: [m.sender, opponent]
  }, { quoted: m })
}

async function finish(conn, chat, game, text, m) {
  await renderBoard(conn, chat, game, text, m)
  games.delete(chat)
  await saveStore()
}

async function recordResult(game, winner) {
  const players = game.mode === 'bot' ? [game.white] : [game.white, game.black]

  for (const jid of players.filter(Boolean)) {
    const id = normalizeJid(jid)
    store.stats[id] ||= { wins: 0, losses: 0, draws: 0, games: 0 }

    const stats = store.stats[id]
    stats.games++

    if (winner === null) stats.draws++
    else if (winner === 'BOT') {
      if (game.mode === 'bot') stats.losses++
      else if (same(jid, game.white)) stats.losses++
      else stats.wins++
    } else if (same(jid, winner)) {
      stats.wins++
    } else {
      stats.losses++
    }
  }
}

async function play(conn, m, game, input) {
  if (!game || game.busy || !input) return

  if (game.mode === 'pvp') {
    const expected = game.chess.turn() === 'w' ? game.white : game.black
    if (!same(m.sender, expected)) return
  } else if (!same(m.sender, game.white)) {
    return
  }

  game.busy = true

  try {
    const before = new Chess(game.chess.fen())
    let move

    try {
      move = game.chess.move(parseMove(game.chess, input))
    } catch {
      move = null
    }

    if (!move) {
      await conn.sendMessage(m.chat, {
        text: frame('❌ هذه الحركة غير قانونية.\nمثال: *e2 e4* أو *Nf3*. اختر حركة مسموحة.')
      }, { quoted: m })
      return
    }

    game.lastPlayer = m.sender
    const explanation = explainMove(move, before, game.chess)
    let status = getStatus(game.chess)

    if (status.over) {
      const winner = game.chess.isCheckmate()
        ? (game.chess.turn() === 'w' ? game.black : game.white)
        : null

      await recordResult(game, winner)
      await finish(conn, m.chat, game, `${status.text}\n${explanation}`, m)
      return
    }

    if (game.mode === 'bot') {
      const botMove = chooseBotMove(game.chess, game.level)
      if (botMove) game.chess.move(botMove)

      status = getStatus(game.chess)
      const botLine = botMove ? `🤖 آرثر لعب: *${botMove.san}*` : ''

      if (status.over) {
        const winner = game.chess.isCheckmate() ? 'BOT' : null
        await recordResult(game, winner)
        await finish(conn, m.chat, game, `${botLine}\n${status.text}\n📚 ${explanation}`, m)
        return
      }

      const teaching = game.teach
        ? `\n\n📚 *شرح حركتك:* ${explanation}\n💡 *نصيحة:* ${lessonHint(game.chess)}`
        : ''

      await renderBoard(
        conn,
        m.chat,
        game,
        `أنت لعبت: *${move.san}*\n${botLine}${game.chess.isCheck() ? '\n⚠️ كش!' : ''}${teaching}\n\nدورك الآن.`,
        m
      )
    } else {
      await renderBoard(
        conn,
        m.chat,
        game,
        `✅ ${mention(m.sender)} لعب: *${move.san}*\n${explanation}\n${status.text}`,
        m
      )
    }

    await saveStore()
  } finally {
    game.busy = false
  }
}

async function handleCommand(m, { conn }) {
  const chat = m.chat
  const body = extractText(m)
  const args = body.replace(/^[.!/#]*/, '').trim().split(/\s+/)
  const command = (args.shift() || '').toLowerCase()

  if (!['شطرنج', 'chess'].includes(command)) return

  let sub = (args[0] || '').toLowerCase()
  if (sub === 'صعوبة' || sub === 'مستوى') sub = (args[1] || '').toLowerCase()

  const opponent = m.mentionedJid?.[0]
    || m.quoted?.sender
    || m.message?.extendedTextMessage?.contextInfo?.participant

  if (sub === 'قبول' || sub === 'ارفض' || sub === 'رفض') {
    const pending = pendingChallenges.get(chat)

    if (!pending) {
      return conn.sendMessage(chat, { text: frame('لا يوجد تحدٍ معلّق حالياً.') }, { quoted: m })
    }
    if (!same(m.sender, pending.black)) {
      return conn.sendMessage(chat, { text: frame('هذا التحدي موجّه للاعب المذكور فقط.') }, { quoted: m })
    }

    pendingChallenges.delete(chat)

    if (sub !== 'قبول') {
      await saveStore()
      return conn.sendMessage(chat, { text: frame('تم رفض التحدي.') }, { quoted: m })
    }

    if (games.has(chat)) {
      await saveStore()
      return conn.sendMessage(chat, { text: frame('توجد مباراة جارية بالفعل في هذه المجموعة.') }, { quoted: m })
    }

    games.set(chat, {
      chess: new Chess(),
      mode: 'pvp',
      white: pending.white,
      black: pending.black,
      teach: false,
      level: 'medium',
      busy: false,
      lastPlayer: null
    })

    await saveStore()
    return renderBoard(
      conn,
      chat,
      games.get(chat),
      `⚔️ بدأت المباراة! الأبيض ${mention(pending.white)} والأسود ${mention(pending.black)}. الأبيض يبدأ.`,
      m
    )
  }

  if (opponent) return startPvP(conn, chat, m, opponent)

  if (['تعليم', 'تعلم'].includes(sub)) return startBot(conn, chat, m, true)
  if (['لعب', 'ابدأ', 'ضد آرثر', 'ضد ارثر'].includes(sub)) return startBot(conn, chat, m, false)

  if (['سهل', 'متوسط', 'صعب', 'easy', 'medium', 'hard'].includes(sub)) {
    const game = games.get(chat)

    if (!game || game.mode !== 'bot') {
      return conn.sendMessage(chat, { text: frame('ابدأ مباراة ضد آرثر أولاً، ثم اختر الصعوبة.') }, { quoted: m })
    }
    if (!same(m.sender, game.white)) return

    game.level = ({
      سهل: 'easy', متوسط: 'medium', صعب: 'hard',
      easy: 'easy', medium: 'medium', hard: 'hard'
    })[sub]

    await saveStore()
    return conn.sendMessage(chat, {
      text: frame(`تم تغيير مستوى آرثر إلى *${LEVELS[game.level].name}* ✅`)
    }, { quoted: m })
  }

  if (sub === 'احصائياتي' || sub === 'احصائيات') {
    const s = store.stats[normalizeJid(m.sender)] || { wins: 0, losses: 0, draws: 0, games: 0 }
    return conn.sendMessage(chat, {
      text: frame(`📊 *إحصائياتك*\nالمباريات: ${s.games}\nالفوز: ${s.wins}\nالخسارة: ${s.losses}\nالتعادل: ${s.draws}`)
    }, { quoted: m })
  }

  if (sub === 'حالة') {
    const game = games.get(chat)
    if (!game) return conn.sendMessage(chat, { text: frame('لا توجد مباراة جارية.') }, { quoted: m })
    return renderBoard(conn, chat, game, `حالة المباراة — ${getStatus(game.chess).text}`, m)
  }

  if (sub === 'تراجع') {
    const game = games.get(chat)
    if (!game || game.busy) return

    if (game.mode === 'bot') {
      if (!same(m.sender, game.white)) return
      const count = Math.min(2, game.chess.history().length)
      if (!count) {
        return conn.sendMessage(chat, { text: frame('لا توجد حركة للتراجع عنها.') }, { quoted: m })
      }
      for (let i = 0; i < count; i++) game.chess.undo()
    } else {
      const expectedLast = game.lastPlayer
      if (!same(m.sender, expectedLast)) return
      if (!game.chess.history().length) {
        return conn.sendMessage(chat, { text: frame('لا توجد حركة للتراجع عنها.') }, { quoted: m })
      }
      game.chess.undo()
      game.lastPlayer = game.chess.turn() === 'w' ? game.white : game.black
    }

    await saveStore()
    return renderBoard(conn, chat, game, '↩️ تم التراجع عن آخر حركة.', m)
  }

  if (sub === 'انهاء' || sub === 'الغاء' || sub === 'استسلام') {
    const game = games.get(chat)
    if (!game) {
      pendingChallenges.delete(chat)
      await saveStore()
      return conn.sendMessage(chat, { text: frame('لا توجد مباراة جارية أو تحديات معلّقة.') }, { quoted: m })
    }

    if (!same(m.sender, game.white) && !same(m.sender, game.black)) return

    const winner = sub === 'استسلام'
      ? (game.mode === 'bot' ? 'BOT' : (same(m.sender, game.white) ? game.black : game.white))
      : null

    if (sub === 'استسلام') await recordResult(game, winner)

    return finish(
      conn,
      chat,
      game,
      sub === 'استسلام'
        ? `🏳️ ${mention(m.sender)} استسلم! فاز ${winner === 'BOT' ? 'آرثر 🤖' : mention(winner)}.`
        : 'تم إنهاء المباراة. ✅',
      m
    )
  }

  // دعم أسلوب النسخة التجريبية: .شطرنج e4 أو .شطرنج e2 e4
  // كما يدعم استقبال الحركة بدون أمر عبر handler.all.
  const activeGame = games.get(chat)
  const moveInput = args.join(' ').trim()
  if (activeGame && moveInput) {
    const normalizedMove = moveInput
      .replace(/^0-0-0$/i, 'O-O-O')
      .replace(/^0-0$/i, 'O-O')
    const looksLikeMove =
      /^[a-h][1-8]\s*[a-h][1-8](?:\s*[qrbn])?$/i.test(normalizedMove) ||
      /^[a-h][1-8][a-h][1-8][qrbn]?$/i.test(normalizedMove) ||
      /^O-O(?:-O)?$/i.test(normalizedMove) ||
      /^[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8][+#]?[!?]*$/i.test(normalizedMove)

    if (looksLikeMove) return play(conn, m, activeGame, normalizedMove)
  }

  if (!games.has(chat)) {
    const menu = `♟️ *أهلاً بك في شطرنج آرثر!*

اختر طريقة اللعب:

1️⃣ *ضد آرثر*
اكتب: *.شطرنج لعب*

2️⃣ *تعلم الشطرنج*
اكتب: *.شطرنج تعليم*
سأشرح لك الحركات وأعطيك نصائح أثناء اللعب.

3️⃣ *تحدي صديق*
اكتب: *.شطرنج @منشن*
ثم ينتظر صديقك ويكتب: *.شطرنج قبول* أو *.شطرنج رفض*.

🎚️ *مستويات آرثر*
بعد بدء اللعب اكتب:
• *.شطرنج صعوبة سهل*
• *.شطرنج صعوبة متوسط*
• *.شطرنج صعوبة صعب*

🎮 *طريقة تحريك القطع*
اكتب المربع الحالي ثم المربع الجديد:
مثال: *e2 e4*
أو اكتب الحركة المختصرة: *e4*

📌 *أوامر أثناء المباراة*
• *.شطرنج تراجع* — التراجع عن آخر حركة
• *.شطرنج حالة* — عرض الرقعة والحالة
• *.شطرنج استسلام* — الاستسلام
• *.شطرنج انهاء* — إنهاء المباراة
• *.شطرنج احصائياتي* — إحصائياتك

ابدأ باختيار أحد الخيارات أعلاه ❤️`

    return conn.sendMessage(chat, { text: frame(menu) }, { quoted: m })
  }
}

const handler = async (m, ctx) => handleCommand(m, ctx)

handler.help = [
  'شطرنج',
  'شطرنج لعب',
  'شطرنج تعليم',
  'شطرنج صعوبة سهل|متوسط|صعب',
  'شطرنج @شخص'
]
handler.tags = ['game']
handler.command = /^(شطرنج|chess)$/i

handler.all = async (m, ctx) => {
  try {
    if (!m?.chat) return

    const raw = extractText(m)
    if (!raw) return

    const clean = raw.replace(/^[.!/#]\s*/, '').trim()
    if (!clean) return

    // أوامر الشطرنج الأساسية يتولاها handler.command.
    if (/^(شطرنج|chess)(\s|$)/i.test(clean)) return

    // أوامر مختصرة أثناء المباراة.
    if (/^(انهاء|الغاء|استسلام|تراجع|حالة|احصائياتي|احصائيات|قبول|رفض|ارفض)$/i.test(clean)) {
      return handleCommand({ ...m, text: `.شطرنج ${clean}` }, ctx)
    }

    const game = games.get(m.chat)
    if (!game || game.busy) return
    if (/^(تعليم|تعلم)$/i.test(clean)) return

    // تجاهل الرسائل المكررة إذا توفر معرّف الرسالة.
    const messageId = m.key?.id || m.id || m.key?.participant
    if (messageId) {
      const dedupeKey = `${m.chat}:${messageId}`
      if (seenMessages.has(dedupeKey)) return
      seenMessages.set(dedupeKey, Date.now())

      if (seenMessages.size > 500) {
        const oldest = [...seenMessages.entries()]
          .sort((a, b) => a[1] - b[1])
          .slice(0, 150)
        for (const [key] of oldest) seenMessages.delete(key)
      }
    }

    const normalized = clean
      .replace(/^0-0-0$/i, 'O-O-O')
      .replace(/^0-0$/i, 'O-O')

    const isMove =
      /^[a-h][1-8]\s*[a-h][1-8](?:\s*[qrbn])?$/i.test(normalized) ||
      /^[a-h][1-8][a-h][1-8][qrbn]?$/i.test(normalized) ||
      /^O-O(?:-O)?$/i.test(normalized) ||
      /^[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8][+#]?[!?]*$/i.test(normalized)

    if (isMove) return await play(ctx.conn, m, game, normalized)
  } catch (e) {
    console.error('[شطرنج] handler.all:', e)
  }
}

export default handler