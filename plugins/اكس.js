// لعبة اكس او - XO - منشن + أزرار
import { ButtonV2 } from '../core/NIXCODE.js'

let games = {}
let points = {}

let DECOR = `*◇❐ ═━╾ 🎮 ╼━═ ❐◇*`
let GAME_IMG = 'https://cdn.jsdelivr.net/gh/slman780023229e-png/arthur@main/bot/arthur_xhgy29.jpg'

let winnerWords = [
  `🔥 أسطورة! لعبك نار`,
  `👑 ملك اللعبة! ذكائك مو طبيعي`,
  `💎 فنان! كل حركة مدروسة`,
  `⚡ وحش! سحقت خصمك`,
  `🌟 بطل! تستاهل الفوز`
]
let loserWords = [
  `💔 لقد خسرت... حاول مرة ثانية`,
  `😢 لقد خسرت هالمرة، الجاية لك`,
  `🥲 لقد خسرت، بس الأبطال يرجعون أقوى`
]

let addPoints = (id, n) => {
  let num = String(id).split('@')[0].split(':')[0].replace(/\D/g, '')
  points[num] = (points[num] || 0) + n
  return points[num]
}

let render = (b) => {
  let c = b.map((v, i) => v === 'X' ? '❌' : v === 'O' ? '⭕' : `${i+1}️⃣`)
  return `${c[0]} ${c[1]} ${c[2]}\n${c[3]} ${c[4]} ${c[5]}\n${c[6]} ${c[7]} ${c[8]}`
}

let checkWin = (b) => {
  let wins = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]]
  for (let w of wins) {
    if (b[w[0]] && b[w[0]] === b[w[1]] && b[w[1]] === b[w[2]]) return b[w[0]]
  }
  if (!b.includes('')) return 'تعادل'
  return null
}

let same = (a, b) => {
  if (!a || !b) return false
  if (a === b) return true
  let na = String(a).split('@')[0].split(':')[0].replace(/\D/g, '')
  let nb = String(b).split('@')[0].split(':')[0].replace(/\D/g, '')
  return na && nb && na === nb
}

// ✦ هذي الدالة هي اللي تزبط المنشن مع ButtonV2
async function sendGame(conn, chat, body, mentions = []) {
  let btn = new ButtonV2(conn)
    .setBody(body)
    .setFooter(global.watermark || '✧ 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓 ✧')
    .setThumbnail(GAME_IMG)

  // لو ButtonV2 يدعم setMentions نستخدمها
  if (typeof btn.setMentions === 'function') btn.setMentions(mentions)
  if (typeof btn.setMention === 'function') btn.setMention(mentions)

  // نمرر المنشن بأكثر من طريقة عشان يشتغل أكيد
  try {
    await btn.send(chat, { mentions })
  } catch {
    await btn.send(chat)
    // fallback: رسالة عادية بالمنشن لو ButtonV2 ما قبل المنشن
    await conn.sendMessage(chat, { text: body, mentions })
  }
  return true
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

  // التحدي - بالمنشن الصح
  await new ButtonV2(conn)
    .setBody(`${DECOR}\n🎮 تحدي اكس او\n@${sender.split('@')[0]} ❌ 🆚 ⭕ @${mentioned.split('@')[0]}\n\nيا @${mentioned.split('@')[0]} اكتب *قبول*`)
    .setFooter(global.watermark || '✧ 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓 ✧')
    .setThumbnail(GAME_IMG)
    .addButton('✅ قبول', 'قبول')
    .addButton('❌ رفض', 'رفض')
    .send(chat, { mentions: [sender, mentioned] })
}
handler.command = /^(اكس|xo)$/i
handler.help = ['اكس']
handler.tags = ['game'];
handler.before = async (m, { conn }) => {
  if (!m.text || m.isBaileys) return
  let chat = m.chat
  let game = games[chat]
  if (!game) return

  let text = m.text.trim().toLowerCase()
  let sender = m.sender

  if (game.status === 'waiting') {
    if (text === 'قبول' && same(sender, game.playerO)) {
      game.status = 'playing'
      return sendGame(conn, chat,
        `${DECOR}\n⚔️ بدأت المعركة\n\n${render(game.board)}\n\nدور @${game.playerX.split('@')[0]} ❌\n\nاكتب رقم الخانة 1-9 أو اضغط عليها`,
        [game.playerX, game.playerO]
      )
    }
    if (text === 'رفض' && same(sender, game.playerO)) {
      delete games[chat]
      return m.reply('❌ رفض اللعبة')
    }
    return
  }

  if (game.status === 'playing') {
    if (!same(sender, game.playerX) && !same(sender, game.playerO)) return
    if (!same(sender, game.turn)) return
    if (!/^[1-9]$/.test(text)) return

    let idx = Number(text) - 1
    if (game.board[idx]) return m.reply('❌ الخانة مليانة')

    let isX = same(sender, game.playerX)
    game.board[idx] = isX ? 'X' : 'O'

    let result = checkWin(game.board)
    if (result) {
      let msg = ''
      if (result === 'تعادل') {
        msg = `${DECOR}\n🤝 تعادل!\n\n${render(game.board)}`
        addPoints(game.playerX, 10)
        addPoints(game.playerO, 10)
      } else {
        let winner = result === 'X' ? game.playerX : game.playerO
        let loser = result === 'X' ? game.playerO : game.playerX
        let wPoints = addPoints(winner, 50)
        let lPoints = addPoints(loser, 5)
        let wWord = winnerWords[Math.floor(Math.random() * winnerWords.length)]
        let lWord = loserWords[Math.floor(Math.random() * loserWords.length)]
        // ✦ هنا المنشن يطلع أزرق مو أرقام
        msg = `${DECOR}\n🏆 الفائز: @${winner.split('@')[0]}\n✨ ${wWord}\n💎 +50 | رصيدك ${wPoints}\n\n💔 الخاسر: @${loser.split('@')[0]}\n${lWord}\n💰 +5 | رصيدك ${lPoints}\n\n${render(game.board)}`
      }
      delete games[chat]
      return sendGame(conn, chat, msg, [game.playerX, game.playerO])
    }

    game.turn = isX ? game.playerO : game.playerX
    let turnSymbol = isX ? '⭕' : '❌'
    // ✦ الدور الحين منشن أزرق مو رقم
    return sendGame(conn, chat,
      `${render(game.board)}\n\nدور @${game.turn.split('@')[0]} ${turnSymbol}`,
      [game.playerX, game.playerO]
    )
  }
}

export default handler