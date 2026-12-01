// لعبة اكس او - XO - مزبوط 100%
import { ButtonV2 } from '../core/NIXCODE.js'
import fetch from 'node-fetch'

class MentionButton extends ButtonV2 {
  constructor(conn, mentions = []) { super(conn); this._mentions = mentions; this._conn = conn }
  async send(chat) {
    let conn = this._conn, mentions = this._mentions || []
    let origRelay = conn.relayMessage?.bind(conn)
    let origSend = conn.sendMessage?.bind(conn)
    let inject = (c) => {
      try {
        let msg = c?.message || c
        if (!msg || typeof msg !== 'object') return
        msg.messageContextInfo = msg.messageContextInfo || {}
        msg.messageContextInfo.mentionedJid = [...new Set([...(msg.messageContextInfo.mentionedJid || []), ...mentions])]
      } catch {}
    }
    if (origRelay) conn.relayMessage = async (jid, c, o) => { inject(c); return origRelay(jid, c, o) }
    if (origSend) conn.sendMessage = async (jid, c, o) => { inject(c); return origSend(jid, c, { ...(o || {}), mentions }) }
    try { return await super.send(chat) }
    finally { if (origRelay) conn.relayMessage = origRelay; if (origSend) conn.sendMessage = origSend }
  }
}

let games = {}
let points = {}
let DECOR = `*◇❐ ═━╾ 🎮 ╼━═ ❐◇*`
let GAME_IMG = 'https://cdn.jsdelivr.net/gh/slman780023229e-png/arthur@main/bot/arthur_xhgy29.jpg'
let _imgCache = null
async function getGameImage() {
  try {
    if (_imgCache) return _imgCache
    let res = await fetch(GAME_IMG)
    _imgCache = Buffer.from(await res.arrayBuffer())
    return _imgCache
  } catch { return GAME_IMG }
}

let winnerWords = [`🔥 أسطورة! لعبك نار`,`👑 ملك اللعبة! ذكائك مو طبيعي`,`💎 فنان! كل حركة مدروسة`,`⚡ وحش! سحقت خصمك`,`🌟 بطل! تستاهل الفوز`]
let loserWords = [`💔 لقد خسرت... حاول مرة ثانية`,`😢 لقد خسرت هالمرة، الجاية لك`,`🥲 لقد خسرت، بس الأبطال يرجعون أقوى`]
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

// ✦ لو ButtonV2 خرب، نرسل برسالة عادية عشان ما يسكت
async function sendGame(conn, chat, body, mentions = [], buttons = []) {
  let thumb = await getGameImage()
  try {
    let card = new MentionButton(conn, mentions).setBody(body).setFooter('© 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓')
    if (thumb) card.setThumbnail(thumb)
    for (let b of buttons) card.addButton(b[0], b[1])
    return await card.send(chat)
  } catch (e) {
    console.log('[XO] ButtonV2 فشل، نرسل عادي:', e.message)
    return await conn.sendMessage(chat, { text: body, mentions })
  }
}

function getSelectedId(m) {
  let msg = m?.message
  if (!msg) return ''
  msg = msg.ephemeralMessage?.message || msg.viewOnceMessage?.message || msg.viewOnceMessageV2?.message || msg
  if (msg?.listResponseMessage?.singleSelectReply?.selectedRowId) return String(msg.listResponseMessage.singleSelectReply.selectedRowId).trim()
  if (msg?.buttonsResponseMessage?.selectedButtonId) return String(msg.buttonsResponseMessage.selectedButtonId).trim()
  if (msg?.templateButtonReplyMessage?.selectedId) return String(msg.templateButtonReplyMessage.selectedId).trim()
  let pj = msg?.interactiveResponseMessage?.nativeFlowResponseMessage?.paramsJson
  if (pj) { try { let p = typeof pj === 'string' ? JSON.parse(pj) : pj; if (p?.id) return String(p.id).trim() } catch {} }
  if (msg?.interactiveResponseMessage?.body?.text) return String(msg.interactiveResponseMessage.body.text).trim()
  return ''
}

let handler = async (m, { conn, usedPrefix }) => {
  // ✦ نجيب النص صح: من الزر أو من الكتابة
  let rawText = (getSelectedId(m) || m.text || m.body || '').trim()
  let text = rawText.toLowerCase().replace(/^[.!/#]/, '')
  // ✦ المهم: اكس ممكن يجي معه منشن، عشان كذا نستخدم startsWith مو ===
  let isStart = text === 'اكس' || text === 'xo' || text.startsWith('اكس ') || text.startsWith('اكس@') || text.startsWith('xo ')
  let sender = m.sender
  let chat = m.chat
  let game = games[chat]

  if (game) {
    if (game.status === 'waiting') {
      if (text === 'قبول' && same(sender, game.playerO)) {
        game.status = 'playing'
        return sendGame(conn, chat, `${DECOR}\n⚔️ بدأت المعركة\n\n${render(game.board)}\n\nدور @${game.playerX.split('@')[0]} ❌\n\nاكتب رقم الخانة 1-9`, [game.playerX, game.playerO])
      }
      if (text === 'رفض' && same(sender, game.playerO)) { delete games[chat]; return m.reply('❌ رفض اللعبة') }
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
          addPoints(game.playerX, 10); addPoints(game.playerO, 10)
        } else {
          let winner = result === 'X' ? game.playerX : game.playerO
          let loser = result === 'X' ? game.playerO : game.playerX
          let wPoints = addPoints(winner, 50)
          let lPoints = addPoints(loser, 5)
          let wWord = winnerWords[Math.floor(Math.random() * winnerWords.length)]
          let lWord = loserWords[Math.floor(Math.random() * loserWords.length)]
          msg = `${DECOR}\n🏆 الفائز: @${winner.split('@')[0]}\n✨ ${wWord}\n💎 +50 | رصيدك ${wPoints}\n\n💔 الخاسر: @${loser.split('@')[0]}\n${lWord}\n💰 +5 | رصيدك ${lPoints}\n\n${render(game.board)}`
        }
        delete games[chat]
        return sendGame(conn, chat, msg, [game.playerX, game.playerO])
      }
      game.turn = isX ? game.playerO : game.playerX
      let turnSymbol = isX ? '⭕' : '❌'
      return sendGame(conn, chat, `${render(game.board)}\n\nدور @${game.turn.split('@')[0]} ${turnSymbol}`, [game.playerX, game.playerO])
    }
    return
  }

  if (!isStart) return
  let mentioned = m.mentionedJid?.[0]
  if (!mentioned) return m.reply(`❌ منشن الشخص\nمثال: ${usedPrefix}اكس @الشخص`)
  if (same(mentioned, sender)) return m.reply('❌ ما تقدر تلعب مع نفسك 😂')
  games[chat] = { playerX: sender, playerO: mentioned, board: ['','','','','','','','',''], turn: sender, status: 'waiting' }
  await sendGame(conn, chat,
    `${DECOR}\n🎮 تحدي اكس او\n@${sender.split('@')[0]} ❌ 🆚 ⭕ @${mentioned.split('@')[0]}\n\nيا @${mentioned.split('@')[0]} اكتب *قبول* أو اضغط الزر`,
    [sender, mentioned],
    [['✅ قبول', 'قبول'], ['❌ رفض', 'رفض']]
  )
}

// ✦ زي اوامر: before بس يحول الزر لـ نص، ما يلعب
handler.before = async (m) => {
  let selected = getSelectedId(m)
  if (!selected) return
  // لو ضغط زر قبول / رفض / رقم، نحوله لـ نص عادي بدون نقطة
  // عشان handler يقراه من m.text
  if (/^(قبول|رفض|[1-9])$/i.test(selected)) {
    m.text = selected
    m.body = selected
  }
}

handler.help = ['اكس']
handler.tags = ['game']
handler.command = /^(اكس|xo|قبول|رفض|[1-9])$/i

export default handler