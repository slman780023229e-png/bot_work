import { Chess } from 'chess.js'
import sharp from 'sharp'

global.chessGames = global.chessGames || {}

async function sendBoard(conn, m, game, caption) {
  const size = 640
  const sq = size / 8
  const pieces = {
    k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟'
  }

  let svg = `<svg width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg">`

  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      let light = (row + col) % 2 === 0
      svg += `<rect x="${col * sq}" y="${row * sq}" width="${sq}" height="${sq}" fill="${light ? '#f0d9b5' : '#b58863'}"/>`
    }
  }

  let board = game.board()
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      let piece = board[row][col]
      if (!piece) continue
      let isWhite = piece.color === 'w'
      svg += `<text x="${col * sq + sq / 2}" y="${row * sq + sq / 2 + 28}" font-size="58" text-anchor="middle" fill="${isWhite ? '#ffffff' : '#000000'}" stroke="${isWhite ? '#000000' : '#ffffff'}" stroke-width="1.2">${pieces[piece.type]}</text>`
    }
  }

  const files = 'abcdefgh'
  for (let i = 0; i < 8; i++) {
    svg += `<text x="${i * sq + 6}" y="${size - 6}" font-size="18" fill="#333">${files[i]}</text>`
    svg += `<text x="6" y="${i * sq + 22}" font-size="18" fill="#333">${8 - i}</text>`
  }

  svg += `</svg>`

  let buffer = await sharp(Buffer.from(svg)).png().toBuffer()
  return conn.sendMessage(m.chat, { image: buffer, caption }, { quoted: m })
}

function botMove(game) {
  let moves = game.moves({ verbose: true })
  if (!moves.length) return null
  let captures = moves.filter(m => m.captured)
  let pool = captures.length && Math.random() < 0.8 ? captures : moves
  let move = pool[Math.floor(Math.random() * pool.length)]
  return game.move(move.san)
}

let handler = async (m, { conn, args, usedPrefix }) => {
  let id = m.chat
  let input = (args[0] || '').trim()

  if (!input || input === 'جديد' || input === 'ابدأ') {
    let game = new Chess()
    global.chessGames[id] = { game, player: m.sender }
    return sendBoard(conn, m, game,
      `♟️ *بدأت لعبة الشطرنج*\nانت الأبيض، وانا الأسود\n\nحرك كذا:\n*${usedPrefix}شطرنج e4*\n*${usedPrefix}شطرنج Nf3*\n\nللاستسلام: *${usedPrefix}شطرنج استسلام*`)
  }

  let data = global.chessGames[id]
  if (!data) return m.reply(`ما في لعبة شغالة\nابدأ بـ *${usedPrefix}شطرنج*`)

  if (input === 'استسلام') {
    delete global.chessGames[id]
    return m.reply('🏳️ استسلمت، فاز البوت')
  }

  if (input === 'رقعة') {
    return sendBoard(conn, m, data.game, 'هذي الرقعة الحين')
  }

  let game = data.game
  let myMove
  try {
    myMove = game.move(input)
  } catch {
    return m.reply(`❌ نقلة غير قانونية: *${input}*\nجرب مثال: *${usedPrefix}شطرنج e4*`)
  }

  if (game.isCheckmate()) {
    delete global.chessGames[id]
    return sendBoard(conn, m, game, `🏆 كش مات! لعبت *${myMove.san}* وفزت عليّ`)
  }
  if (game.isDraw()) {
    delete global.chessGames[id]
    return m.reply('🤝 تعادل')
  }

  let reply = botMove(game)

  if (game.isCheckmate()) {
    delete global.chessGames[id]
    return sendBoard(conn, m, game, `♟️ لعبت *${myMove.san}*، وانا لعبت *${reply.san}*\n🏆 كش مات، فزت عليك`)
  }

  let check = game.isCheck() ? '\n⚠️ كش! ملكك في خطر' : ''
  return sendBoard(conn, m, game,
    `✅ لعبت *${myMove.san}*\n🤖 انا لعبت *${reply.san}*${check}\n\nدورك، مثال: *${usedPrefix}شطرنج Nf3*`)
}

handler.help = ['شطرنج']
handler.tags = ['game']
handler.command = ['شطرنج', 'chess']

export default handler