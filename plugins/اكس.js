// لعبة اكس او - XO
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

let handler = async (m, { conn, usedPrefix }) => {
  let sender = m.sender
  let mentioned = m.mentionedJid?.[0]
  let chat = m.chat

  // اذا في لعبة شغالة بنفس الشات لا تبدأ جديدة
  if (games[chat] && games[chat].status === 'playing') return m.reply('⚠️ في لعبة شغالة حالياً، خلصوها اول')

  if (!mentioned) return m.reply(`❌ منشن الشخص\nمثال: ${usedPrefix}اكس @الشخص`)
  if (mentioned === sender) return m.reply('❌ ما تقدر تلعب مع نفسك 😂')

  // الغاء اللعبة القديمة لو في انتظار
  games[chat] = {
    playerX: sender,
    playerO: mentioned,
    board: ['','','','','','','','',''],
    turn: sender,
    status: 'waiting'
  }

  let name1 = '@' + sender.split('@')[0]
  let name2 = '@' + mentioned.split('@')[0]

  await conn.sendMessage(chat, {
    text: `🎮 *لعبة اكس او*\n\n${name1} ❌ VS ${name2} ⭕\n\nيا ${name2} اكتب *قبول* عشان نبدأ`,
    mentions: [sender, mentioned]
  })
}
handler.command = /^(اكس|xo)$/i
handler.help = ['اكس']
export default handler

// ===== المستمع - لازم يكون في نفس الملف او ملف منفصل =====
export async function before(m, { conn }) {
  if (!m.text || m.isBaileys) return
  let chat = m.chat
  let game = games[chat]
  if (!game) return

  let text = m.text.trim().toLowerCase()
  let sender = m.sender

  // --- القبول ---
  if (game.status === 'waiting') {
    if (text === 'قبول' && sender === game.playerO) {
      game.status = 'playing'
      let nameX = '@' + game.playerX.split('@')[0]
      return conn.sendMessage(chat, {
        text: `✅ بدأت اللعبة!\n\n${render(game.board)}\n\nدور ${nameX} ❌\nارسل رقم من 1 لـ 9`,
        mentions: [game.playerX, game.playerO]
      })
    }
    if (text === 'رفض' && sender === game.playerO) {
      delete games[chat]
      return m.reply('❌ رفض اللعبة')
    }
    return
  }

  // --- اللعب ---
  if (game.status === 'playing') {
    if (sender !== game.playerX && sender !== game.playerO) return
    if (sender !== game.turn) return // مو دورك
    if (!/^[1-9]$/.test(text)) return

    let idx = Number(text) - 1
    if (game.board[idx]) return m.reply('❌ هذي الخانة مليانة، اختار غيرها')

    let symbol = sender === game.playerX ? 'X' : 'O'
    game.board[idx] = symbol

    let result = checkWin(game.board)
    if (result) {
      let msg = ''
      if (result === 'تعادل') msg = `🤝 *تعادل!*\n\n${render(game.board)}`
      else {
        let winner = result === 'X' ? game.playerX : game.playerO
        let winnerName = '@' + winner.split('@')[0]
        msg = `🏆 *الفائز هو ${winnerName}*\n\n${render(game.board)}`
      }
      delete games[chat]
      return conn.sendMessage(chat, { text: msg, mentions: [game.playerX, game.playerO] })
    }

    game.turn = sender === game.playerX ? game.playerO : game.playerX
    let turnName = '@' + game.turn.split('@')[0]
    let turnSymbol = game.turn === game.playerX ? '❌' : '⭕'
    return conn.sendMessage(chat, {
      text: `${render(game.board)}\n\nدور ${turnName} ${turnSymbol}`,
      mentions: [game.playerX, game.playerO]
    })
  }
}