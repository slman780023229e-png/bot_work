import { Chess } from 'chess.js'
import sharp from 'sharp'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

// ============================================
// ARTHUR CHESS V5 — SHARP EDITION
// ============================================

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const DB_DIR = path.join(__dirname, '../database')
const DB_FILE = path.join(DB_DIR, 'chess.json')

const games = new Map()
const processed = new Map()

const LEVELS = {
  easy: { name: 'سهل', depth: 1, random: 0.35, nodes: 2500 },
  medium: { name: 'متوسط', depth: 2, random: 0.10, nodes: 6500 },
  hard: { name: 'صعب', depth: 3, random: 0.02, nodes: 12000 }
}

const PIECES = {
  wk: '♔', wq: '♕', wr: '♖', wb: '♗', wn: '♘', wp: '♙',
  bk: '♚', bq: '♛', br: '♜', bb: '♝', bn: '♞', bp: '♟'
}

const VALUE = {
  p: 100, n: 320, b: 335, r: 500, q: 900, k: 20000
}

// ============================================
// DATABASE
// ============================================

function loadDB() {
  try {
    if (!fs.existsSync(DB_DIR)) {
      fs.mkdirSync(DB_DIR, { recursive: true })
    }

    if (!fs.existsSync(DB_FILE)) {
      fs.writeFileSync(DB_FILE, JSON.stringify({ players: {} }, null, 2))
    }

    const db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'))
    if (!db.players) db.players = {}
    return db
  } catch (e) {
    console.error('[CHESS DB]', e)
    return { players: {} }
  }
}

let db = loadDB()

function saveDB() {
  try {
    fs.mkdirSync(DB_DIR, { recursive: true })
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2))
  } catch (e) {
    console.error('[CHESS SAVE]', e)
  }
}

function stats(id) {
  if (!db.players[id]) {
    db.players[id] = {
      played: 0,
      wins: 0,
      losses: 0,
      draws: 0
    }
  }
  return db.players[id]
}

function recordResult(winner, loser, draw = false) {
  if (draw) {
    if (winner) stats(winner).draws++
    if (loser && loser !== winner) stats(loser).draws++
  } else {
    if (winner) {
      stats(winner).played++
      stats(winner).wins++
    }
    if (loser) {
      stats(loser).played++
      stats(loser).losses++
    }
  }
  saveDB()
}

// ============================================
// UTILITIES
// ============================================

const nameOf = m =>
  m.pushName || m.name || m.sender?.split('@')[0] || 'لاعب'

const mentionName = id =>
  '@' + String(id || '').split('@')[0]

function duplicate(m) {
  const id = m.key?.id
  if (!id) return false

  const now = Date.now()

  for (const [key, time] of processed) {
    if (now - time > 30000) processed.delete(key)
  }

  if (processed.has(id)) return true

  processed.set(id, now)

  if (processed.size > 1500) {
    const first = processed.keys().next().value
    processed.delete(first)
  }

  return false
}

function getGame(chat) {
  return games.get(chat)
}

function newGame(m, mode, level = 'medium') {
  return {
    chess: new Chess(),
    mode,
    level,
    white: m.sender,
    black: mode === 'bot' || mode === 'teach' ? 'ARTHUR' : null,
    whiteName: nameOf(m),
    blackName: mode === 'bot' || mode === 'teach'
      ? 'آرثر'
      : 'بانتظار اللاعب',
    players: [m.sender],
    started: Date.now(),
    busy: false,
    moves: []
  }
}

// ============================================
// BOARD SVG
// ============================================

function xml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function makeSVG(game) {
  const chess = game.chess
  const board = chess.board()

  const size = 720
  const start = 48
  const cell = 78
  const end = start + cell * 8

  let svg = `
  <svg xmlns="http://www.w3.org/2000/svg"
       width="${size}" height="${size}"
       viewBox="0 0 720 720">

    <defs>
      <filter id="shadow" x="-30%" y="-30%" width="160%" height="160%">
        <feDropShadow dx="0" dy="3" stdDeviation="2"
          flood-color="#000000" flood-opacity=".45"/>
      </filter>
    </defs>

    <rect width="720" height="720" rx="24" fill="#171923"/>

    <text x="360" y="28"
      text-anchor="middle"
      font-family="Arial"
      font-size="20"
      font-weight="bold"
      fill="#F5DFAE">ARTHUR CHESS</text>

    <rect x="${start - 3}" y="${start - 3}"
      width="${cell * 8 + 6}" height="${cell * 8 + 6}"
      rx="5" fill="#D5B77A"/>
  `

  const last = game.moves.at(-1)

  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const x = start + col * cell
      const y = start + row * cell

      const square = 'abcdefgh'[col] + (8 - row)

      let color = (row + col) % 2 === 0
        ? '#F0D9B5'
        : '#B58863'

      if (
        last &&
        (last.from === square || last.to === square)
      ) {
        color = '#BACA44'
      }

      svg += `
        <rect x="${x}" y="${y}"
          width="${cell}" height="${cell}"
          fill="${color}"/>
      `

      const piece = board[row][col]

      if (piece) {
        const symbol = PIECES[piece.color + piece.type]
        const white = piece.color === 'w'

        svg += `
          <text
            x="${x + cell / 2}"
            y="${y + 57}"
            text-anchor="middle"
            font-family="DejaVu Sans, Noto Sans Symbols 2, Segoe UI Symbol, Arial Unicode MS, sans-serif"
            font-size="55"
            fill="${white ? '#FFFFFF' : '#171717'}"
            stroke="${white ? '#292929' : '#FFFFFF'}"
            stroke-width="1"
            paint-order="stroke"
            filter="url(#shadow)">
            ${symbol}
          </text>
        `
      }
    }
  }

  // أرقام الصفوف: خارج الرقعة وعلى خلفية واضحة
  for (let row = 0; row < 8; row++) {
    const y = start + row * cell + 43

    svg += `
      <text x="25" y="${y}"
        text-anchor="middle"
        font-family="Arial"
        font-size="20"
        font-weight="bold"
        fill="#FFFFFF">${8 - row}</text>

      <text x="${end + 23}" y="${y}"
        text-anchor="middle"
        font-family="Arial"
        font-size="20"
        font-weight="bold"
        fill="#FFFFFF">${8 - row}</text>
    `
  }

  // أحرف الأعمدة
  for (let col = 0; col < 8; col++) {
    const x = start + col * cell + 39

    svg += `
      <text x="${x}" y="${end + 27}"
        text-anchor="middle"
        font-family="Arial"
        font-size="19"
        font-weight="bold"
        fill="#FFFFFF">${'abcdefgh'[col]}</text>
    `
  }

  svg += `
    <text x="48" y="710"
      font-family="Arial" font-size="13"
      fill="#E9D9B5">${xml(game.whiteName)}</text>

    <text x="672" y="710"
      text-anchor="end"
      font-family="Arial" font-size="13"
      fill="#E9D9B5">${xml(game.blackName)}</text>
  `

  svg += '</svg>'
  return svg
}

async function boardImage(game) {
  return sharp(Buffer.from(makeSVG(game)))
    .png()
    .toBuffer()
}

async function sendBoard(conn, chat, game, extra = '', quoted = null) {
  try {
    const image = await boardImage(game)

    const turn = game.chess.turn() === 'w'
      ? game.whiteName
      : game.blackName

    const caption = `
♟️ *ARTHUR CHESS*

${extra}

⚪ الأبيض: ${game.whiteName}
⚫ الأسود: ${game.blackName}

🎯 الدور: ${turn}
🧠 الصعوبة: ${LEVELS[game.level]?.name || 'لا يوجد'}

📜 عدد الحركات: ${game.chess.history().length}
${game.chess.isCheck() ? '⚠️ الملك في كش!' : ''}
`.trim()

    await conn.sendMessage(
      chat,
      { image, caption },
      quoted ? { quoted } : {}
    )
  } catch (e) {
    console.error('[CHESS IMAGE]', e)
    await conn.sendMessage(
      chat,
      { text: 'تعذر إنشاء صورة الرقعة. تأكد من تثبيت sharp.' },
      quoted ? { quoted } : {}
    )
  }
}

// ============================================
// ENGINE
// ============================================

function evaluate(chess) {
  if (chess.isCheckmate()) {
    return chess.turn() === 'w' ? -100000 : 100000
  }

  if (chess.isDraw()) return 0

  let score = 0
  const board = chess.board()

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c]
      if (!p) continue

      let value = VALUE[p.type] || 0

      const center = 3.5 - (
        Math.abs(3.5 - r) + Math.abs(3.5 - c)
      ) / 2

      if (p.type !== 'k') value += center * 7

      if (p.type === 'p') {
        value += p.color === 'w'
          ? (6 - r) * 5
          : (r - 1) * 5
      }

      score += p.color === 'w' ? value : -value
    }
  }

  if (chess.isCheck()) {
    score += chess.turn() === 'w' ? -25 : 25
  }

  return score
}

function search(chess, depth, alpha, beta, max, state) {
  state.nodes++

  if (
    depth <= 0 ||
    chess.isGameOver() ||
    state.nodes >= state.limit
  ) {
    return evaluate(chess)
  }

  const moves = chess.moves({ verbose: true })

  if (max) {
    let best = -Infinity

    for (const move of moves) {
      chess.move(move)

      const score = search(
        chess, depth - 1, alpha, beta, false, state
      )

      chess.undo()

      best = Math.max(best, score)
      alpha = Math.max(alpha, best)

      if (beta <= alpha || state.nodes >= state.limit) break
    }

    return best
  }

  let best = Infinity

  for (const move of moves) {
    chess.move(move)

    const score = search(
      chess, depth - 1, alpha, beta, true, state
    )

    chess.undo()

    best = Math.min(best, score)
    beta = Math.min(beta, best)

    if (beta <= alpha || state.nodes >= state.limit) break
  }

  return best
}

function bestMove(chess, levelName) {
  const level = LEVELS[levelName] || LEVELS.medium
  const moves = chess.moves({ verbose: true })

  if (!moves.length) return null

  if (Math.random() < level.random) {
    return moves[Math.floor(Math.random() * moves.length)]
  }

  const maximizing = chess.turn() === 'w'

  let best = null
  let bestScore = maximizing ? -Infinity : Infinity

  const state = {
    nodes: 0,
    limit: level.nodes
  }

  for (const move of moves) {
    if (state.nodes >= state.limit) break

    chess.move(move)

    const score = search(
      chess,
      level.depth - 1,
      -Infinity,
      Infinity,
      !maximizing,
      state
    )

    chess.undo()

    if (
      best === null ||
      (maximizing && score > bestScore) ||
      (!maximizing && score < bestScore)
    ) {
      best = move
      bestScore = score
    }
  }

  return best || moves[Math.floor(Math.random() * moves.length)]
}

// ============================================
// MOVE PARSER
// ============================================

function parseMove(chess, input) {
  const text = String(input || '')
    .trim()
    .replace(/[!?]/g, '')
    .replace(/0-0-0/g, 'O-O-O')
    .replace(/0-0/g, 'O-O')

  if (!text) return null

  // SAN: e4, Nf3, O-O
  try {
    const move = chess.move(text, { strict: false })
    if (move) return move
  } catch {}

  // UCI: e2e4, e7e8q
  const match = text.match(
    /^([a-h][1-8])([a-h][1-8])([qrbn])?$/i
  )

  if (match) {
    try {
      return chess.move({
        from: match[1].toLowerCase(),
        to: match[2].toLowerCase(),
        promotion: (match[3] || 'q').toLowerCase()
      })
    } catch {}
  }

  return null
}

// ============================================
// END GAME
// ============================================

function resultText(chess) {
  if (chess.isCheckmate()) {
    return chess.turn() === 'w'
      ? '🏆 فاز الأسود بالكش مات!'
      : '🏆 فاز الأبيض بالكش مات!'
  }

  if (chess.isStalemate()) return '🤝 تعادل بسبب الخنق.'
  if (chess.isThreefoldRepetition()) return '🤝 تعادل بسبب تكرار الوضعية.'
  if (chess.isInsufficientMaterial()) return '🤝 تعادل بسبب نقص القطع.'
  if (chess.isDraw()) return '🤝 انتهت المباراة بالتعادل.'

  return null
}

async function checkEnd(conn, chat, game, m) {
  const result = resultText(game.chess)
  if (!result) return false

  if (game.mode === 'pvp') {
    if (game.chess.isCheckmate()) {
      const winner = game.chess.turn() === 'w'
        ? game.black
        : game.white

      const loser = winner === game.white
        ? game.black
        : game.white

      recordResult(winner, loser)
    } else {
      recordResult(game.white, game.black, true)
    }
  }

  await sendBoard(conn, chat, game, result, m)
  games.delete(chat)

  return true
}

// ============================================
// START GAMES
// ============================================

async function startBot(conn, m, level = 'medium') {
  if (getGame(m.chat)) {
    return m.reply('⚠️ توجد مباراة بالفعل. أنهِها أولاً.')
  }

  const game = newGame(m, 'bot', level)
  games.set(m.chat, game)

  return sendBoard(
    conn,
    m.chat,
    game,
    `🤖 بدأت مباراتك ضد آرثر!\nالصعوبة: *${LEVELS[level].name}*\nابدأ بحركة مثل: *e4*`,
    m
  )
}

async function startTeach(conn, m) {
  if (getGame(m.chat)) {
    return m.reply('⚠️ توجد مباراة بالفعل.')
  }

  const game = newGame(m, 'teach', 'easy')
  games.set(m.chat, game)

  return sendBoard(
    conn,
    m.chat,
    game,
    `📘 *وضع التعليم*\n\nابدأ بحركة e4.\nسأشرح لك الحركات والأخذ والتبييت والكش أثناء اللعب.`,
    m
  )
}

async function startPvP(conn, m, opponent) {
  if (getGame(m.chat)) {
    return m.reply('⚠️ توجد مباراة بالفعل.')
  }

  if (!opponent) {
    return m.reply('اذكر اللاعب الذي تريد تحديه.\nمثال: .شطرنج تحدي @شخص')
  }

  if (opponent === m.sender) {
    return m.reply('لا يمكنك تحدي نفسك.')
  }

  const game = newGame(m, 'pvp')

  game.black = opponent
  game.blackName = mentionName(opponent)
  game.players = [m.sender, opponent]

  games.set(m.chat, game)

  await conn.sendMessage(m.chat, {
    text:
      `♟️ *تحدي شطرنج!*\n\n` +
      `⚪ الأبيض: ${mentionName(m.sender)}\n` +
      `⚫ الأسود: ${mentionName(opponent)}\n\n` +
      `بدأت المباراة. الأبيض يبدأ أولاً.`,
    mentions: [m.sender, opponent]
  }, { quoted: m })

  return sendBoard(conn, m.chat, game, 'بدأت المباراة!', m)
}

// ============================================
// PLAY MOVE
// ============================================

async function playMove(conn, m, input) {
  const game = getGame(m.chat)
  if (!game) return false

  if (game.busy) return true

  const sender = m.sender

  if (game.mode === 'pvp') {
    if (!game.players.includes(sender)) return true

    const expected = game.chess.turn() === 'w'
      ? game.white
      : game.black

    if (sender !== expected) {
      await m.reply('⏳ ليس دورك الآن.')
      return true
    }
  } else {
    if (sender !== game.white) return true
    if (game.chess.turn() !== 'w') return true
  }

  game.busy = true

  try {
    const move = parseMove(game.chess, input)

    if (!move) {
      await m.reply(
        '❌ الحركة غير صحيحة أو غير قانونية.\n\n' +
        'أمثلة:\n' +
        'e4\nNf3\ne2e4\nO-O'
      )
      return true
    }

    game.moves.push(move)

    if (await checkEnd(conn, m.chat, game, m)) {
      return true
    }

    if (game.mode === 'bot' || game.mode === 'teach') {
      const bot = bestMove(game.chess, game.level)

      if (bot) {
        const played = game.chess.move(bot)
        game.moves.push(played)
      }

      if (await checkEnd(conn, m.chat, game, m)) {
        return true
      }

      const explanation = game.mode === 'teach'
        ? '\n📘 تذكّر: السيطرة على الوسط وتطوير القطع مهمان في الافتتاح.'
        : ''

      await sendBoard(
        conn,
        m.chat,
        game,
        `♟️ حركتك: *${move.san}*\n🤖 آرثر: *${bot?.san || '—'}*${explanation}`,
        m
      )

      return true
    }

    await sendBoard(
      conn,
      m.chat,
      game,
      `♟️ الحركة: *${move.san}*`,
      m
    )

    return true
  } catch (e) {
    console.error('[CHESS MOVE]', e)
    await m.reply('حدث خطأ أثناء تنفيذ الحركة.')
    return true
  } finally {
    game.busy = false
  }
}

// ============================================
// UNDO / STATUS / STATS
// ============================================

async function undo(conn, m) {
  const game = getGame(m.chat)

  if (!game) return m.reply('لا توجد مباراة حالياً.')
  if (game.busy) return m.reply('انتظر انتهاء الحركة.')

  if (game.mode === 'pvp' && !game.players.includes(m.sender)) return
  if (game.mode !== 'pvp' && game.white !== m.sender) return

  const count = game.mode === 'pvp' ? 1 : 2
  let done = 0

  while (done < count && game.chess.history().length) {
    const move = game.chess.undo()
    if (!move) break
    game.moves.pop()
    done++
  }

  if (!done) return m.reply('لا توجد حركات للتراجع عنها.')

  return sendBoard(conn, m.chat, game, '↩️ تم التراجع.', m)
}

async function status(m) {
  const game = getGame(m.chat)

  if (!game) return m.reply('لا توجد مباراة حالياً.')

  const history = game.chess.history()
  const turn = game.chess.turn() === 'w'
    ? game.whiteName
    : game.blackName

  return m.reply(
    `♟️ *حالة المباراة*\n\n` +
    `⚪ الأبيض: ${game.whiteName}\n` +
    `⚫ الأسود: ${game.blackName}\n` +
    `🎯 الدور: ${turn}\n` +
    `🎮 الوضع: ${game.mode === 'pvp' ? 'ضد لاعب' : game.mode === 'teach' ? 'تعليم' : 'ضد آرثر'}\n` +
    `🧠 المستوى: ${LEVELS[game.level]?.name || '—'}\n` +
    `📜 الحركات: ${history.length}\n` +
    `⏱️ المدة: ${Math.floor((Date.now() - game.started) / 60000)} دقيقة`
  )
}

async function showStats(m) {
  const s = stats(m.sender)

  return m.reply(
    `🏆 *إحصائيات الشطرنج*\n\n` +
    `🎮 المباريات: ${s.played}\n` +
    `🥇 الانتصارات: ${s.wins}\n` +
    `🥈 الخسائر: ${s.losses}\n` +
    `🤝 التعادلات: ${s.draws}`
  )
}

// ============================================
// MAIN MENU
// ============================================

function menu() {
  return `
╭━━━〔 ♟️ آرثر شطرنج 〕━━━╮

مرحباً بك في لعبة الشطرنج!

اختر طريقة اللعب بكتابة الأمر:

╭━━━〔 🎮 اللعب ضد آرثر 〕━━━╮
│ 1 - .شطرنج سهل
│ 2 - .شطرنج متوسط
│ 3 - .شطرنج صعب
╰━━━━━━━━━━━━━━━━╯

╭━━━〔 📘 التعليم 〕━━━╮
│ 4 - .شطرنج تعليم
│ تعلم الحركات أثناء اللعب
╰━━━━━━━━━━━━━━━━╯

╭━━━〔 👥 لاعب ضد لاعب 〕━━━╮
│ 5 - .شطرنج تحدي @شخص
│ تحدَّ صديقك في المجموعة
╰━━━━━━━━━━━━━━━━╯

╭━━━〔 ⚙️ التحكم 〕━━━╮
│ 6 - .شطرنج حالة
│ 7 - .شطرنج تراجع
│ 8 - .شطرنج استسلام
│ 9 - .شطرنج انهاء
│ 10 - .شطرنج احصائياتي
╰━━━━━━━━━━━━━━━━╯

╭━━━〔 ♟️ الحركات 〕━━━╮
│ e4
│ Nf3
│ e2e4
│ O-O
╰━━━━━━━━━━━━━━━━╯

*اكتب الحركة مباشرة أثناء المباراة.*

╰━━━━━━━━━━━━━━━━━━━━╯
`.trim()
}

// ============================================
// COMMAND HANDLER
// ============================================

const handler = async (m, { conn, args = [] }) => {
  const action = String(args[0] || '').toLowerCase()

  if (!action) return m.reply(menu())

  const levels = {
    'سهل': 'easy',
    'easy': 'easy',
    'متوسط': 'medium',
    'medium': 'medium',
    'صعب': 'hard',
    'hard': 'hard'
  }

  if (levels[action]) {
    return startBot(conn, m, levels[action])
  }

  if (action === 'تعليم' || action === 'teach') {
    return startTeach(conn, m)
  }

  if (action === 'تحدي' || action === 'challenge') {
    return startPvP(conn, m, m.mentionedJid?.[0])
  }

  if (action === 'حالة' || action === 'status') {
    return status(m)
  }

  if (action === 'تراجع' || action === 'undo') {
    return undo(conn, m)
  }

  if (action === 'احصائياتي' || action === 'احصائيات' || action === 'stats') {
    return showStats(m)
  }

  if (action === 'استسلام' || action === 'resign') {
    const game = getGame(m.chat)

    if (!game) return m.reply('لا توجد مباراة حالياً.')

    if (game.mode === 'pvp' && !game.players.includes(m.sender)) return
    if (game.mode !== 'pvp' && game.white !== m.sender) return

    if (game.mode === 'pvp') {
      const winner = game.players.find(id => id !== m.sender)
      recordResult(winner, m.sender)
    }

    games.delete(m.chat)

    return m.reply('🏳️ تم الاستسلام وإنهاء المباراة.')
  }

  if (
    action === 'انهاء' ||
    action === 'إلغاء' ||
    action === 'الغاء' ||
    action === 'end'
  ) {
    const game = getGame(m.chat)

    if (!game) return m.reply('لا توجد مباراة حالياً.')

    if (game.mode === 'pvp' && !game.players.includes(m.sender)) return
    if (game.mode !== 'pvp' && game.white !== m.sender) return

    games.delete(m.chat)
    return m.reply('🛑 تم إنهاء المباراة.')
  }

  // دعم كتابة الحركة بعد الأمر:
  // .شطرنج e4
  // .شطرنج e2e4
  // .شطرنج e2 e4

  if (getGame(m.chat)) {
    return playMove(conn, m, args.join(' '))
  }

  return m.reply(menu())
}

handler.command = /^(شطرنج|chess)$/i

// ============================================
// DIRECT MOVES
// ============================================

handler.all = async function (m) {
  if (!m?.message || !m.chat || !m.sender) return

  const game = getGame(m.chat)
  if (!game) return

  if (duplicate(m)) return

  const raw = m.text || m.body || ''
  if (!raw) return

  const text = String(raw).trim()

  // تجاهل الأوامر
  if (/^[.!/#]/.test(text)) return

  if (
    /^(شطرنج|chess|استسلام|انهاء|إلغاء|الغاء|تراجع)$/i.test(text)
  ) return

  // SAN و UCI
  const cleaned = text.replace(/[!?]/g, '')

  const isMove =
    /^(?:[KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?|O-O(?:-O)?|0-0(?:-0)?|[a-h][1-8][a-h][1-8][qrbn]?)\+?#?$/i.test(cleaned)

  if (!isMove) return

  return playMove(this, m, text)
}

export default handler