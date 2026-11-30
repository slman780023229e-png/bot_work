// لعبة اكس او - XO - نسخة مصلحة + مزخرفة
let games = {}
let points = {} // نقاط اللاعبين

// ===== الزخرفة =====
let DECOR = `*◇❐ ═━╾ 🎮 ╼━═ ❐◇*`

// كلام حلو للفائز
let winnerWords = [
  `🔥 أسطووورة! لعبك نار ما حد يقدر عليك`,
  `👑 ملك اللعبة! ذكائك مو طبيعي`,
  `💎 فنان! كل حركة منك كانت مدروسة`,
  `⚡ وحش! سحقت خصمك سحق`,
  `🌟 بطل بمعنى الكلمة! تستاهل الفوز`,
  `🏆 عقلية بطل! لعبك يدرس`,
  `💪 كفووو! ما في أحد قدك`
]
// كلام للخاسر
let loserWords = [
  `💔 لقد خسرت... حاول مرة ثانية يا بطل`,
  `😢 لقد خسرت هذه المرة، المرة الجاية لك`,
  `🥲 لقد خسرت، بس لا تزعل، الأبطال يخسرون ويرجعون أقوى`,
  `💔 لقد خسرت، خصمك كان أذكى هالمرة`
]

let addPoints = (id, n) => {
  let num = String(id).split('@')[0].split(':')[0].replace(/\D/g, '')
  points[num] = (points[num] || 0) + n
  return points[num]
}

let render = (board) => {
  let e = { X: '❌', O: '⭕', '': '⬜' }
  return `${e[board[0]]} │ ${e[board[1]]} │ ${e[board[2]]}\n───┼───┼───\n${e[board[3]]} │ ${e[board[4]]} │ ${e[board[5]]}\n───┼───┼───\n${e[board[6]]} │ ${e[board[7]]} │ ${e[board[8]]}\n\n╭─ أرقام الخانات ─╮\n①  ②  ③\n④  ⑤  ⑥\n⑦  ⑧  ⑨\n╰────────────────╯`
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
    text: `${DECOR}\n*🎮  تحدي اكس او جديد  🎮*\n${DECOR}\n\n⚔️  @${sender.split('@')[0]}  ❌\n      🆚\n⭕  @${mentioned.split('@')[0]}\n\n⏳ يا @${mentioned.split('@')[0]} اكتب *قبول* عشان نبدأ\nاو *رفض* عشان ترفض\n\n💎 الفائز: +50 نقطة\n${DECOR}`,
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
        text: `${DECOR}\n*⚔️  بدأت المعركة  ⚔️*\n${DECOR}\n\n❌ @${game.playerX.split('@')[0]}\n🆚\n⭕ @${game.playerO.split('@')[0]}\n\n${render(game.board)}\n\n👉 الدور لـ @${game.playerX.split('@')[0]} ❌\n📩 ارسل رقم من 1 لـ 9\n${DECOR}`,
        mentions: [game.playerX, game.playerO]
      })
    }
    if (text === 'رفض' && same(sender, game.playerO)) {
      delete games[chat]
      return m.reply(`${DECOR}\n❌ رفض اللعبة\n${DECOR}`)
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
      if (result === 'تعادل') {
        msg = `${DECOR}\n*🤝  تعادل! ما حد فاز  🤝*\n${DECOR}\n\n${render(game.board)}\n\n💎 كل واحد +10 نقاط\n${DECOR}`
        addPoints(game.playerX, 10)
        addPoints(game.playerO, 10)
      } else {
        let winner = result === 'X' ? game.playerX : game.playerO
        let loser = result === 'X' ? game.playerO : game.playerX
        let wPoints = addPoints(winner, 50)
        let lPoints = addPoints(loser, 5)
        let wWord = winnerWords[Math.floor(Math.random() * winnerWords.length)]
        let lWord = loserWords[Math.floor(Math.random() * loserWords.length)]
        msg = `${DECOR}\n*🏆  انتهت المباراة بفوز أسطوري  🏆*\n${DECOR}\n\n${render(game.board)}\n\n╭─ 🏆 *الفائز* ─╮\n│\n│  👑 @${winner.split('@')[0]}\n│  ✨ ${wWord}\n│  💎 +50 نقطة\n│  💰 رصيدك: ${wPoints} نقطة\n│\n╰─────────────────╯\n\n╭─ 💔 *الخاسر* ─╮\n│\n│  😢 @${loser.split('@')[0]}\n│  💔 ${lWord}\n│  💰 +5 نقاط مواساة\n│  💰 رصيدك: ${lPoints} نقطة\n│\n╰─────────────────╯\n\n${DECOR}`
      }
      delete games[chat]
      return conn.sendMessage(chat, { text: msg, mentions: [game.playerX, game.playerO] })
    }

    game.turn = isX ? game.playerO : game.playerX
    let turnSymbol = isX ? '⭕' : '❌'
    return conn.sendMessage(chat, {
      text: `${DECOR}\n✅ تم اللعب بنجاح\n\n${render(game.board)}\n\n👉 الدور لـ @${game.turn.split('@')[0]} ${turnSymbol}\n${DECOR}`,
      mentions: [game.playerX, game.playerO]
    })
  }
}

export default handler