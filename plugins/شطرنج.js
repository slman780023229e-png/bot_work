// plugins/شطرنج.js
// ✧ ARTHUR CHESS V4.1
// Baileys 7.0.0-rc14
// Chess.js + Sharp + SVG — بدون Canvas

import { Chess } from 'chess.js'
import sharp from 'sharp'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

// ============================================
// الإعدادات
// ============================================

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const DB_DIR = path.join(__dirname, '../database')
const DB_FILE = path.join(DB_DIR, 'chess.json')

const games = new Map()
const challenges = new Map()
const processedMessages = new Map()

const LEVELS = {
  easy: {
    name: 'سهل',
    depth: 1,
    blunder: 0.35,
    maxNodes: 2500
  },
  medium: {
    name: 'متوسط',
    depth: 2,
    blunder: 0.12,
    maxNodes: 6500
  },
  hard: {
    name: 'صعب',
    depth: 3,
    blunder: 0.02,
    maxNodes: 12000
  }
}

const PIECES = {
  wk: '♔', wq: '♕', wr: '♖', wb: '♗', wn: '♘', wp: '♙',
  bk: '♚', bq: '♛', br: '♜', bb: '♝', bn: '♞', bp: '♟'
}

const VALUES = {
  p: 100,
  n: 320,
  b: 335,
  r: 500,
  q: 900,
  k: 20000
}

const COLORS = {
  light: '#F0D9B5',
  dark: '#B58863',
  selected: '#F7EC5A',
  last: '#BACA44'
}

// ============================================
// قاعدة الإحصائيات
// ============================================

function loadDB() {
  try {
    if (!fs.existsSync(DB_DIR)) {
      fs.mkdirSync(DB_DIR, { recursive: true })
    }

    if (!fs.existsSync(DB_FILE)) {
      fs.writeFileSync(
        DB_FILE,
        JSON.stringify({ players: {} }, null, 2)
      )
    }

    const data = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'))

    if (!data.players) data.players = {}

    return data
  } catch (error) {
    console.error('[CHESS DB]', error)
    return { players: {} }
  }
}

let database = loadDB()

function saveDB() {
  try {
    if (!fs.existsSync(DB_DIR)) {
      fs.mkdirSync(DB_DIR, { recursive: true })
    }

    fs.writeFileSync(DB_FILE, JSON.stringify(database, null, 2))
  } catch (error) {
    console.error('[CHESS SAVE]', error)
  }
}

function getStats(id) {
  if (!database.players[id]) {
    database.players[id] = {
      played: 0,
      wins: 0,
      losses: 0,
      draws: 0
    }
  }

  return database.players[id]
}

function updateStats(winner, loser, draw = false) {
  if (draw) {
    if (winner) getStats(winner).draws++
    if (loser && loser !== winner) getStats(loser).draws++
  } else {
    if (winner) {
      getStats(winner).played++
      getStats(winner).wins++
    }

    if (loser) {
      getStats(loser).played++
      getStats(loser).losses++
    }
  }

  saveDB()
}

// ============================================
// أدوات عامة
// ============================================

function getName(m) {
  return (
    m.pushName ||
    m.name ||
    m.sender?.split('@')[0] ||
    'لاعب'
  )
}

function getMention(id) {
  return id ? `@${id.split('@')[0]}` : 'لاعب'
}

function getGame(chat) {
  return games.get(chat)
}

function cleanOldMessages() {
  const now = Date.now()

  for (const [id, time] of processedMessages) {
    if (now - time > 30000) {
      processedMessages.delete(id)
    }
  }

  if (processedMessages.size > 1000) {
    const keys = [...processedMessages.keys()]
    for (const key of keys.slice(0, 300)) {
      processedMessages.delete(key)
    }
  }
}

function isDuplicate(m) {
  const id = m.key?.id

  if (!id) return false

  cleanOldMessages()

  if (processedMessages.has(id)) return true

  processedMessages.set(id, Date.now())
  return false
}

function normalizeMove(input) {
  return String(input || '')
    .trim()
    .replace(/[!?+#]/g, '')
    .replace(/0-0-0/g, 'O-O-O')
    .replace(/0-0/g, 'O-O')
}

function parseMove(chess, input) {
  const value = normalizeMove(input)

  if (!value) return null

  // SAN مثل e4 أو Nf3 أو O-O
  try {
    const move = chess.move(value, { strict: false })
    if (move) return move
  } catch {}

  // UCI مثل e2e4 أو e7e8q
  const uci = value.match(/^([a-h][1-8])([a-h][1-8])([qrbn])?$/i)

  if (uci) {
    try {
      return chess.move({
        from: uci[1].toLowerCase(),
        to: uci[2].toLowerCase(),
        promotion: (uci[3] || 'q').toLowerCase()
      })
    } catch {}
  }

  return null
}

function getResultText(chess) {
  if (chess.isCheckmate()) {
    return chess.turn() === 'w'
      ? 'فاز الأسود بالكش مات.'
      : 'فاز الأبيض بالكش مات.'
  }

  if (chess.isStalemate()) return 'تعادل بسبب الخنق.'

  if (chess.isThreefoldRepetition()) return 'تعادل بسبب تكرار الوضعية.'

  if (chess.isInsufficientMaterial()) return 'تعادل بسبب نقص القطع.'

  if (chess.isDraw()) return 'انتهت المباراة بالتعادل.'

  return null
}

// ============================================
// تقييم الرقعة ومحرك آرثر
// ============================================

function evaluateBoard(chess) {
  if (chess.isCheckmate()) {
    return chess.turn() === 'w' ? -100000 : 100000
  }

  if (chess.isDraw()) return 0

  let score = 0
  const board = chess.board()

  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const piece = board[row][col]

      if (!piece) continue

      let value = VALUES[piece.type] || 0

      // تشجيع السيطرة على الوسط
      const center = 3.5 - (
        Math.abs(3.5 - row) +
        Math.abs(3.5 - col)
      ) / 2

      if (piece.type !== 'k') {
        value += center * 7
      }

      // تشجيع تقدم الجنود
      if (piece.type === 'p') {
        value += piece.color === 'w'
          ? (6 - row) * 5
          : (row - 1) * 5
      }

      score += piece.color === 'w' ? value : -value
    }
  }

  if (chess.isCheck()) {
    score += chess.turn() === 'w' ? -25 : 25
  }

  return score
}

function minimax(chess, depth, alpha, beta, maximizing, state) {
  state.nodes++

  if (
    depth <= 0 ||
    chess.isGameOver() ||
    state.nodes >= state.maxNodes
  ) {
    return evaluateBoard(chess)
  }

  const moves = chess.moves({ verbose: true })

  if (maximizing) {
    let best = -Infinity

    for (const move of moves) {
      chess.move(move)

      const score = minimax(
        chess,
        depth - 1,
        alpha,
        beta,
        false,
        state
      )

      chess.undo()

      best = Math.max(best, score)
      alpha = Math.max(alpha, best)

      if (beta <= alpha || state.nodes >= state.maxNodes) break
    }

    return best
  }

  let best = Infinity

  for (const move of moves) {
    chess.move(move)

    const score = minimax(
      chess,
      depth - 1,
      alpha,
      beta,
      true,
      state
    )

    chess.undo()

    best = Math.min(best, score)
    beta = Math.min(beta, best)

    if (beta <= alpha || state.nodes >= state.maxNodes) break
  }

  return best
}

function getBestMove(chess, levelName = 'medium') {
  const level = LEVELS[levelName] || LEVELS.medium
  const moves = chess.moves({ verbose: true })

  if (!moves.length) return null

  // احتمال ارتكاب خطأ في المستوى السهل والمتوسط
  if (Math.random() < level.blunder) {
    return moves[Math.floor(Math.random() * moves.length)]
  }

  const maximizing = chess.turn() === 'w'

  let bestMove = null
  let bestScore = maximizing ? -Infinity : Infinity

  const state = {
    nodes: 0,
    maxNodes: level.maxNodes
  }

  for (const move of moves) {
    if (state.nodes >= state.maxNodes) break

    chess.move(move)

    const score = minimax(
      chess,
      level.depth - 1,
      -Infinity,
      Infinity,
      !maximizing,
      state
    )

    chess.undo()

    if (
      bestMove === null ||
      (maximizing && score > bestScore) ||
      (!maximizing && score < bestScore)
    ) {
      bestScore = score
      bestMove = move
    }
  }

  return bestMove || moves[Math.floor(Math.random() * moves.length)]
}

// ============================================
// رسم لوحة الشطرنج SVG
// ============================================

function escapeXML(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function createBoardSVG(chess, game) {
  const size = 640
  const square = 70
  const startX = 40
  const startY = 40

  let svg = `
  <svg xmlns="http://www.w3.org/2000/svg"
       width="${size}" height="${size}"
       viewBox="0 0 ${size} ${size}">
    <defs>
      <filter id="shadow">
        <feDropShadow dx="0" dy="3" stdDeviation="3"
          flood-opacity=".25"/>
      </filter>
    </defs>

    <rect width="640" height="640" rx="24" fill="#171923"/>
    <text x="320" y="27" text-anchor="middle"
      fill="#E8D8B0" font-size="17"
      font-family="Arial" font-weight="bold">
      ARTHUR CHESS
    </text>
  `

  const board = chess.board()
  const lastMove = chess.history({ verbose: true }).at(-1)

  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const x = startX + col * square
      const y = startY + row * square

      let fill = (row + col) % 2 === 0
        ? COLORS.light
        : COLORS.dark

      const file = 'abcdefgh'[col]
      const rank = String(8 - row)
      const position = file + rank

      if (
        lastMove &&
        (lastMove.from === position || lastMove.to === position)
      ) {
        fill = COLORS.last
      }

      svg += `
        <rect x="${x}" y="${y}"
          width="${square}" height="${square}"
          fill="${fill}"/>
      `

      if (col === 0) {
        svg += `
          <text x="${x + 4}" y="${y + 13}"
            font-size="11" fill="#49372A"
            font-family="Arial">${rank}</text>
        `
      }

      if (row === 7) {
        svg += `
          <text x="${x + square - 8}" y="${y + square - 4}"
            font-size="11" fill="#49372A"
            font-family="Arial">${file}</text>
        `
      }

      const piece = board[row][col]

      if (piece) {
        const symbol = PIECES[piece.color + piece.type]

        const color = piece.color === 'w'
          ? '#FFFFFF'
          : '#171717'

        const stroke = piece.color === 'w'
          ? '#252525'
          : '#FFFFFF'

        svg += `
          <text x="${x + square / 2}"
            y="${y + square / 2 + 17}"
            text-anchor="middle"
            font-size="49"
            fill="${color}"
            stroke="${stroke}"
            stroke-width="0.7"
            paint-order="stroke"
            filter="url(#shadow)"
            font-family="DejaVu Sans, Arial">
            ${symbol}
          </text>
        `
      }
    }
  }

  const whiteName = escapeXML(game.whiteName || 'الأبيض')
  const blackName = escapeXML(game.blackName || 'الأسود')

  svg += `
    <text x="40" y="624"
      font-size="14" fill="#F0D9B5"
      font-family="Arial">${whiteName}</text>

    <text x="600" y="624"
      text-anchor="end"
      font-size="14" fill="#F0D9B5"
      font-family="Arial">${blackName}</text>
  `

  svg += '</svg>'

  return svg
}

async function renderBoard(chess, game) {
  const svg = createBoardSVG(chess, game)

  return await sharp(Buffer.from(svg))
    .png()
    .toBuffer()
}

// ============================================
// إرسال اللوحة
// ============================================

async function sendBoard(
  conn,
  chat,
  game,
  caption = '',
  quoted = null
) {
  try {
    const image = await renderBoard(game.chess, game)

    const text = `
♟️ *ARTHUR CHESS*

${caption}

⚪ الأبيض: ${game.whiteName}
⚫ الأسود: ${game.blackName}

🎯 الدور الحالي: ${
  game.chess.turn() === 'w'
    ? game.whiteName
    : game.blackName
}

${game.chess.isCheck() ? '⚠️ كش!' : ''}
`.trim()

    await conn.sendMessage(
      chat,
      { image, caption: text },
      quoted ? { quoted } : {}
    )
  } catch (error) {
    console.error('[CHESS BOARD]', error)

    await conn.sendMessage(
      chat,
      { text: 'تعذر رسم لوحة الشطرنج. تحقق من تثبيت sharp.' },
      quoted ? { quoted } : {}
    )
  }
}

// ============================================
// إنشاء مباراة
// ============================================

function createGame(m, mode, level = 'medium') {
  const sender = m.sender

  return {
    chess: new Chess(),
    mode,
    level,
    white: sender,
    black: mode === 'bot' ? 'ARTHUR_BOT' : null,
    whiteName: getName(m),
    blackName: mode === 'bot' ? 'آرثر' : 'بانتظار اللاعب',
    players: [sender],
    startedAt: Date.now(),
    busy: false,
    teaching: mode === 'teach'
  }
}

async function startBot(conn, m, level = 'medium') {
  const chat = m.chat

  if (games.has(chat)) {
    return m.reply('⚠️ توجد مباراة شغالة بالفعل. أنهِها أولاً.')
  }

  const game = createGame(m, 'bot', level)

  games.set(chat, game)

  await sendBoard(
    conn,
    chat,
    game,
    `بدأت مباراة ضد آرثر.\nالصعوبة: *${LEVELS[level].name}*\nابدأ بحركة مثل: *e4*`,
    m
  )
}

async function startTeach(conn, m) {
  const chat = m.chat

  if (games.has(chat)) {
    return m.reply('⚠️ توجد مباراة شغالة بالفعل.')
  }

  const game = createGame(m, 'teach', 'easy')

  games.set(chat, game)

  await sendBoard(
    conn,
    chat,
    game,
    `📘 *وضع التعليم*\n\nسنتعلم الشطرنج خطوة بخطوة.\nابدأ بحركة *e4* أو اختر أي حركة قانونية.\n\nيمكنك كتابة الحركة مباشرة.`,
    m
  )
}

async function startPvP(conn, m, opponent) {
  const chat = m.chat

  if (games.has(chat)) {
    return m.reply('⚠️ توجد مباراة شغالة بالفعل.')
  }

  if (!opponent || opponent === m.sender) {
    return m.reply('اذكر لاعباً آخر لتحديه.')
  }

  const game = createGame(m, 'pvp')

  game.black = opponent
  game.blackName = getMention(opponent)
  game.players = [m.sender, opponent]

  games.set(chat, game)

  await conn.sendMessage(
    chat,
    {
      text:
        `♟️ *تحدي شطرنج جديد!*\n\n` +
        `⚪ الأبيض: ${getMention(m.sender)}\n` +
        `⚫ الأسود: ${getMention(opponent)}\n\n` +
        `بدأت المباراة. الأبيض يبدأ أولاً.\n` +
        `اكتب حركة مثل e4 أو Nf3.`,
      mentions: [m.sender, opponent]
    },
    { quoted: m }
  )

  await sendBoard(conn, chat, game, 'بدأ التحدي!', m)
}

// ============================================
// التعليم
// ============================================

function getTeachingText(game, move) {
  const count = game.chess.history().length

  if (count === 1) {
    return `📘 *الدرس الأول*\n\nأحسنت! هذه حركة افتتاحية.\nالهدف من الافتتاح هو السيطرة على الوسط وتطوير القطع.`
  }

  if (count === 2) {
    return `📘 *الدرس الثاني*\n\nلاحظ كيف يحاول اللاعبان السيطرة على المربعات الوسطى.`
  }

  if (move?.san?.includes('O-O')) {
    return `📘 *درس التبييت*\n\nالتبييت يحمي الملك ويُخرج الرخ إلى اللعب.`
  }

  if (move?.captured) {
    return `📘 *درس الأخذ*\n\nلقد أخذت قطعة من الخصم. انتبه دائماً إلى القطع التي يحميها الخصم.`
  }

  if (game.chess.isCheck()) {
    return `📘 *درس الكش*\n\nملك الخصم في خطر. يجب على اللاعب التالي معالجة الكش.`
  }

  return `📘 استمر! راقب القطع وحاول حماية الملك والسيطرة على الوسط.`
}

// ============================================
// تنفيذ حركة
// ============================================

async function finishGame(conn, chat, game, m) {
  const result = getResultText(game.chess)

  if (!result) return false

  let winner = null
  let loser = null

  if (game.chess.isCheckmate()) {
    winner = game.chess.turn() === 'w'
      ? game.black
      : game.white

    loser = winner === game.white
      ? game.black
      : game.white

    if (game.mode === 'pvp') {
      updateStats(winner, loser)
    }
  } else if (game.mode === 'pvp') {
    updateStats(game.white, game.black, true)
  }

  games.delete(chat)

  await sendBoard(
    conn,
    chat,
    game,
    `🏁 *انتهت المباراة!*\n\n${result}`,
    m
  )

  return true
}

async function playMove(conn, m, input) {
  const chat = m.chat
  const game = getGame(chat)

  if (!game) return false

  if (game.busy) {
    return true
  }

  const sender = m.sender

  if (game.mode === 'pvp' && !game.players.includes(sender)) {
    return true
  }

  if (game.mode !== 'pvp' && sender !== game.white) {
    return true
  }

  const expectedPlayer = game.chess.turn() === 'w'
    ? game.white
    : game.black

  if (game.mode === 'pvp' && sender !== expectedPlayer) {
    await m.reply('⏳ ليس دورك الآن.')
    return true
  }

  if (game.mode === 'bot' && game.chess.turn() !== 'w') {
    return true
  }

  game.busy = true

  try {
    const move = parseMove(game.chess, input)

    if (!move) {
      await m.reply(
        '❌ حركة غير صحيحة أو غير قانونية.\n' +
        'مثال: e4 أو Nf3 أو e2e4'
      )
      return true
    }

    const lesson = game.teaching
      ? getTeachingText(game, move)
      : ''

    const lastMoveText = `♟️ الحركة: *${move.san}*`

    if (await finishGame(conn, chat, game, m)) {
      return true
    }

    if (game.mode === 'bot') {
      const botMove = getBestMove(
        game.chess,
        game.level
      )

      if (botMove) {
        game.chess.move(botMove)
      }

      if (await finishGame(conn, chat, game, m)) {
        return true
      }

      await sendBoard(
        conn,
        chat,
        game,
        `${lastMoveText}\n🤖 آرثر لعب: *${botMove?.san || '—'}*\n${lesson}`,
        m
      )

      return true
    }

    if (game.mode === 'teach') {
      const botMove = getBestMove(game.chess, 'easy')

      if (botMove) {
        game.chess.move(botMove)
      }

      if (await finishGame(conn, chat, game, m)) {
        return true
      }

      await sendBoard(
        conn,
        chat,
        game,
        `${lastMoveText}\n${lesson}\n🤖 حركة آرثر: *${botMove?.san || '—'}*`,
        m
      )

      return true
    }

    await sendBoard(
      conn,
      chat,
      game,
      lastMoveText,
      m
    )

    return true
  } catch (error) {
    console.error('[CHESS MOVE]', error)
    await m.reply('حدث خطأ أثناء تنفيذ الحركة.')
    return true
  } finally {
    game.busy = false
  }
}

// ============================================
// التراجع
// ============================================

async function undoMove(conn, m) {
  const game = getGame(m.chat)

  if (!game) return m.reply('لا توجد مباراة حالياً.')

  if (game.busy) return m.reply('انتظر انتهاء الحركة الحالية.')

  if (game.mode === 'pvp' && !game.players.includes(m.sender)) {
    return
  }

  if (game.mode !== 'pvp' && game.white !== m.sender) {
    return
  }

  const count = game.mode === 'bot' || game.mode === 'teach' ? 2 : 1

  let undone = 0

  for (let i = 0; i < count; i++) {
    if (!game.chess.history().length) break
    game.chess.undo()
    undone++
  }

  if (!undone) return m.reply('لا توجد حركة للتراجع عنها.')

  await sendBoard(
    conn,
    m.chat,
    game,
    '↩️ تم التراجع عن الحركة.',
    m
  )
}

// ============================================
// الحالة والإحصائيات
// ============================================

async function showStatus(m) {
  const game = getGame(m.chat)

  if (!game) return m.reply('لا توجد مباراة شغالة حالياً.')

  const turn = game.chess.turn() === 'w'
    ? game.whiteName
    : game.blackName

  const history = game.chess.history()

  return m.reply(
    `♟️ *حالة المباراة*\n\n` +
    `⚪ الأبيض: ${game.whiteName}\n` +
    `⚫ الأسود: ${game.blackName}\n` +
    `🎯 الدور: ${turn}\n` +
    `🎮 الوضع: ${game.mode === 'bot' ? 'ضد آرثر' : game.mode === 'teach' ? 'تعليم' : 'لاعب ضد لاعب'}\n` +
    `🧠 الصعوبة: ${LEVELS[game.level]?.name || '—'}\n` +
    `📜 عدد الحركات: ${history.length}\n` +
    `⏱️ مدة المباراة: ${Math.floor((Date.now() - game.startedAt) / 60000)} دقيقة`
  )
}

async function showStats(m) {
  const stats = getStats(m.sender)

  return m.reply(
    `🏆 *إحصائيات الشطرنج*\n\n` +
    `🎮 المباريات: ${stats.played}\n` +
    `🥇 الانتصارات: ${stats.wins}\n` +
    `🥈 الخسائر: ${stats.losses}\n` +
    `🤝 التعادلات: ${stats.draws}`
  )
}

// ============================================
// قائمة المساعدة
// ============================================

function getHelp() {
  return `
♟️ *ARTHUR CHESS*

مرحباً بك في لعبة الشطرنج!

╭━━━〔 🎮 اللعب 〕━━━╮
│ .شطرنج لعب
│ .شطرنج صعوبة سهل
│ .شطرنج صعوبة متوسط
│ .شطرنج صعوبة صعب
╰━━━━━━━━━━━━━━╯

╭━━━〔 📘 التعليم 〕━━━╮
│ .شطرنج تعليم
│ تعلم الحركات أثناء اللعب
╰━━━━━━━━━━━━━━╯

╭━━━〔 👥 التحديات 〕━━━╮
│ .شطرنج تحدي @شخص
│ تحدي لاعب في المجموعة
╰━━━━━━━━━━━━━━╯

╭━━━〔 ♟️ الحركات 〕━━━╮
│ e4
│ Nf3
│ e2e4
│ .شطرنج e4
│ .شطرنج e2 e4
╰━━━━━━━━━━━━━━╯

╭━━━〔 ⚙️ التحكم 〕━━━╮
│ .شطرنج حالة
│ .شطرنج تراجع
│ .شطرنج استسلام
│ .شطرنج انهاء
│ .شطرنج احصائياتي
╰━━━━━━━━━━━━━━╯

*ملاحظة:* اكتب الحركة مباشرة أثناء المباراة.
`.trim()
}

// ============================================
// أوامر الإضافة
// ============================================

let handler = async (m, { conn, args = [] }) => {
  const chat = m.chat
  const commandArgs = args.map(x => String(x))
  const action = (commandArgs[0] || '').toLowerCase()

  if (!action) {
    return m.reply(getHelp())
  }

  if (action === 'لعب' || action === 'play') {
    return startBot(conn, m, 'medium')
  }

  if (action === 'تعليم' || action === 'teach') {
    return startTeach(conn, m)
  }

  if (action === 'صعوبة' || action === 'مستوى') {
    const levelInput = (commandArgs[1] || '').toLowerCase()

    const aliases = {
      'سهل': 'easy',
      'easy': 'easy',
      'متوسط': 'medium',
      'medium': 'medium',
      'صعب': 'hard',
      'hard': 'hard'
    }

    const level = aliases[levelInput]

    if (!level) {
      return m.reply(
        'اختر الصعوبة:\n' +
        '.شطرنج صعوبة سهل\n' +
        '.شطرنج صعوبة متوسط\n' +
        '.شطرنج صعوبة صعب'
      )
    }

    return startBot(conn, m, level)
  }

  if (action === 'تحدي' || action === 'challenge') {
    const opponent = m.mentionedJid?.[0]

    return startPvP(conn, m, opponent)
  }

  if (action === 'حالة' || action === 'status') {
    return showStatus(m)
  }

  if (
    action === 'احصائياتي' ||
    action === 'احصائيات' ||
    action === 'stats'
  ) {
    return showStats(m)
  }

  if (action === 'تراجع' || action === 'undo') {
    return undoMove(conn, m)
  }

  if (
    action === 'استسلام' ||
    action === 'resign'
  ) {
    const game = getGame(chat)

    if (!game) return m.reply('لا توجد مباراة حالياً.')

    if (
      game.mode === 'pvp' &&
      !game.players.includes(m.sender)
    ) return

    if (
      game.mode !== 'pvp' &&
      game.white !== m.sender
    ) return

    const winner = game.mode === 'bot'
      ? 'آرثر'
      : game.white === m.sender
        ? game.blackName
        : game.whiteName

    if (game.mode === 'pvp') {
      const loser = m.sender
      const winnerId = game.players.find(id => id !== loser)
      updateStats(winnerId, loser)
    }

    games.delete(chat)

    return m.reply(
      `🏳️ تم الاستسلام!\n🏆 الفائز: ${winner}`
    )
  }

  if (
    action === 'انهاء' ||
    action === 'إلغاء' ||
    action === 'الغاء' ||
    action === 'end'
  ) {
    const game = getGame(chat)

    if (!game) return m.reply('لا توجد مباراة حالياً.')

    if (
      game.mode === 'pvp' &&
      !game.players.includes(m.sender)
    ) return

    if (
      game.mode !== 'pvp' &&
      game.white !== m.sender
    ) return

    games.delete(chat)

    return m.reply('🛑 تم إنهاء مباراة الشطرنج.')
  }

  // دعم: .شطرنج e4
  // دعم: .شطرنج e2e4
  // دعم: .شطرنج e2 e4

  const input = commandArgs.join(' ')

  if (getGame(chat) && input) {
    return playMove(conn, m, input)
  }

  return m.reply(getHelp())
}

handler.command = /^(شطرنج|chess)$/i

// ============================================
// استقبال الحركات المباشرة
// ============================================

handler.all = async function (m) {
  if (!m?.message || !m.chat || !m.sender) return

  const game = getGame(m.chat)

  if (!game) return

  if (isDuplicate(m)) return

  let rawText = m.text || m.body || ''

  if (!rawText) return

  let text = String(rawText)
    .trim()
    .replace(/^[.!/#]\s*/, '')

  // لا نعالج أوامر البوت الأخرى
  if (/^(شطرنج|chess)\b/i.test(text)) return

  const lower = text.toLowerCase()

  if (
    ['استسلام', 'انهاء', 'الغاء', 'إلغاء', 'تراجع'].includes(lower)
  ) {
    return
  }

  // استقبال SAN و UCI فقط
  const isMove =
    /^(?:[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?|O-O(?:-O)?|0-0(?:-0)?|[a-h][1-8][a-h][1-8][qrbn]?)\+?#?$/i.test(
      text.replace(/[!?]/g, '')
    )

  if (!isMove) return

  return playMove(this, m, text)
}

export default handler