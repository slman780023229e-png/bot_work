// لعبة اكس او - XO - نسخة مصلحة
let games = {}

let render = (board) => {
  let e = { X: '❌', O: '⭕', '': '⬜' }
  return `${e[board[0]]}${e[board[1]]}${e[board[2]]}\n${e[board[3]]}${e[board[4]]}${e[board[5]]}\n${e[board[6]]}${e[board[7]]}${e[board[8]]}\n\n1 2 3\n4 5 6\n7 8 9`
}

let checkWin = (b) => {
  let wins = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]]
  for (let w of wins) {
    if (b[w[0]] && b[w[0]] === b[w[1]] && b[w[1]] === b[w[2]]) return b[w[0]]
  }
  if (!b.includes('')) return 'تعادل'
  return null
}

// هذي تحل مشكلة LID - تقارن الرقم بس بدون @lid و @s.whatsapp.net
let same = (a, b) => {
  if (!a || !b) return false
  if (a === b) return true
  let na = String(a).split('@')[0].split(':')[0].replace(/\D/g, '')
  let nb = String(b).split('@')[0].split(':')[0].replace(/\D/g, '')
  return na && nb && na === nb
}

let handler = async (m, { conn, usedPrefix }) => {
  let sender = m.sender
  let mentioned = m.mentionedJid?.[0]
  let chat = m.chat

  if (games[chat] && games[chat].status === 'playing') return m.reply('⚠️ في لعبة شغالة حالياً')
  if (!mentioned) return m.reply(`❌ منشن الشخص\nمثال: ${usedPrefix}اكس @الشخص`)
  if (same(mentioned, sender)) return m.reply('❌ ما تقدر تلعب مع نفسك 😂')

  games[chat] = {
    playerX: sender,
    playerO: mentioned,
    board: ['','','','','','','','',''],
    turn: sender,
    status: 'waiting'
  }

  await conn.sendMessage(chat, {
    text: `🎮 *لعبة اكس او*\n\n@${sender.split('@')[0]} ❌ VS @${mentioned.split('@')[0]} ⭕\n\nيا @${mentioned.split('@')[0]} اكتب *قبول* عشان نبدأ`,
    mentions: [sender, mentioned]
  })
}
handler.command = /^(اكس|xo)$/i
handler.help = ['اكس']

// ===== هذا هو التصحيح المهم =====
// لا تسوي export function before
// لازم تلزقها في نفس الـ handler
handler.before = async (m, { conn }) => {
  if (!m.text || m.isBaileys) return
  let chat = m.chat
  let game = games[chat]
  if (!game) return

  let text = m.text.trim().toLowerCase()
  let sender = m.sender

  // --- القبول ---
  if (game.status === 'waiting') {
    if (text === 'قبول' && same(sender, game.playerO)) {
      game.status = 'playing'
      return conn.sendMessage(chat, {
        text: `✅ بدأت اللعبة!\n\n${render(game.board)}\n\nدور @${game.playerX.split('@')[0]} ❌\nارسل رقم من 1 لـ 9`,
        mentions: [game.playerX, game.playerO]
      })
    }
    if (text === 'رفض' && same(sender, game.playerO)) {
      delete games[chat]
      return m.reply('❌ رفض اللعبة')
    }
    return
  }

  // --- اللعب ---
  if (game.status === 'playing') {
    if (!same(sender, game.playerX) && !same(sender, game.playerO)) return
    if (!same(sender, game.turn)) return
    if (!/^[1-9]$/.test(text)) return

    let idx = Number(text) - 1
    if (game.board[idx]) return m.reply('❌ هذي الخانة مليانة')

    let isX = same(sender, game.playerX)
    let symbol = isX ? 'X' : 'O'
    game.board[idx] = symbol

    let result = checkWin(game.board)
    if (result) {
      let msg = ''
      if (result === 'تعادل') msg = `🤝 *تعادل!*\n\n${render(game.board)}`
      else {
        let winner = result === 'X' ? game.playerX : game.playerO
        msg = `🏆 *الفائز هو @${winner.split('@')[0]}*\n\n${render(game.board)}`
      }
      delete games[chat]
      return conn.sendMessage(chat, { text: msg, mentions: [game.playerX, game.playerO] })
    }

    game.turn = isX ? game.playerO : game.playerX
    let turnSymbol = isX ? '⭕' : '❌'
    return conn.sendMessage(chat, {
      text: `${render(game.board)}\n\nدور @${game.turn.split('@')[0]} ${turnSymbol}`,
      mentions: [game.playerX, game.playerO]
    })
  }
}

export default handler