// لعبة اكس او - XO - النسخة النهائية الخالية من الأخطاء
import { ButtonV2 } from '../core/NIXCODE.js'
import fetch from 'node-fetch'

// ============================================
// ✦ الأسماء الفخمة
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

// ✦ منشن + اسم جنبه
// يطلع: @967780023229 𝓢𝓪𝓵𝓶𝓪𝓷
let tag = (jid) => {
  if (!jid) return ''
  let num = String(jid).split('@')[0].split(':')[0].replace(/\D/g, '')
  return `@${num} ${getFancyName(jid)}`
}

let games = {}
let points = {}

// ============================================
// ✦ الإطار فوق وتحت نفس الشي
// ============================================
let TOP = `*◇❐ ═━╾ 🎮 ╼━═ ❐◇*`
let BOTTOM = `*◇❐ ═━╾ 🎮 ╼━═ ❐◇*`
let frame = (body) => `${TOP}\n${body}\n${BOTTOM}`

let GAME_IMG = 'https://cdn.jsdelivr.net/gh/slman780023229e-png/arthur@main/bot/arthur_xhgy29.jpg'
let _imgCache = null
async function getGameImage() {
  try {
    if (_imgCache) return _imgCache
    let res = await fetch(GAME_IMG)
    _imgCache = Buffer.from(await res.arrayBuffer())
    return _imgCache
  } catch {
    return GAME_IMG
  }
}

let winnerWords = [`🔥 أسطورة! لعبك نار`, `👑 ملك اللعبة! ذكائك مو طبيعي`, `💎 فنان! كل حركة مدروسة`, `⚡ وحش! سحقت خصمك`, `🌟 بطل! تستاهل الفوز`]
let loserWords = [`💔 لقد خسرت... حاول مرة ثانية`, `😢 لقد خسرت هالمرة، الجاية لك`, `🥲 لقد خسرت، بس الأبطال يرجعون أقوى`]

let addPoints = (id, n) => {
  let num = String(id).split('@')[0].split(':')[0].replace(/\D/g, '')
  points[num] = (points[num] || 0) + n
  return points[num]
}

let render = (b) => {
  let c = b.map((v, i) => v === 'X' ? '❌' : v === 'O' ? '⭕' : `${i + 1}️⃣`)
  return `${c[0]} ${c[1]} ${c[2]}\n${c[3]} ${c[4]} ${c[5]}\n${c[6]} ${c[7]} ${c[8]}`
}

let checkWin = (b) => {
  let wins = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]]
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
  if (!na || !nb) return false
  if (na === nb) return true
  if (na.length >= 9 && nb.length >= 9 && na.slice(-9) === nb.slice(-9)) return true
  return false
}

// ============================================
// ✦ البداية بس فيها صورة
// ============================================
async function sendWithButtons(conn, chat, body, buttons = [], mentions = []) {
  let thumb = await getGameImage()
  let fullBody = frame(body)
  try {
    let card = new ButtonV2(conn)
      .setBody(fullBody)
      .setFooter('© 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓')
      .setContextInfo({ mentionedJid: mentions })
    if (thumb) card.setThumbnail(thumb)
    for (let b of buttons) card.addButton(b[0], b[1])
    return await card.send(chat)
  } catch {
    return await conn.sendMessage(chat, { image: thumb, caption: fullBody, mentions })
  }
}

// ============================================
// ✦ الباقي بدون صورة - نص بس + منشن
// ============================================
async function sendPlain(conn, chat, body, mentions = []) {
  let fullBody = frame(body)
  return await conn.sendMessage(chat, { text: fullBody, mentions })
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
      try {
        let p = typeof pj === 'string' ? JSON.parse(pj) : pj
        if (p?.id) return String(p.id).trim()
      } catch {}
    }
    if (msg?.interactiveResponseMessage?.body?.text) return String(msg.interactiveResponseMessage.body.text).trim()
    return ''
  } catch {
    return ''
  }
}

// ============================================
// ✦ بداية اللعبة
// ============================================
let handler = async (m, { conn, usedPrefix }) => {
  try {
    let sender = m.sender
    let chat = m.chat
    let mentioned = m.mentionedJid?.[0]
    if (games[chat]) return m.reply(frame('⚠️ في لعبة شغالة حالياً'))
    if (!mentioned) return m.reply(frame(`❌ منشن الشخص\nمثال: ${usedPrefix}اكس @الشخص`))
    if (same(mentioned, sender)) return m.reply(frame('❌ ما تقدر تلعب مع نفسك 😂'))

    games[chat] = { playerX: sender, playerO: mentioned, board: ['', '', '', '', '', '', '', '', ''], turn: sender, status: 'waiting' }

    // ✦ هنا بس الصورة
    await sendWithButtons(conn, chat,
      `🎮 تحدي اكس او\n${tag(sender)} ❌ 🆚 ⭕ ${tag(mentioned)}\n\nيا ${tag(mentioned)} اكتب *قبول* أو اضغط الزر`,
      [['✅ قبول', 'قبول'], ['❌ رفض', 'رفض']],
      [sender, mentioned]
    )
  } catch (e) {
    console.log('XO handler error:', e)
  }
}
handler.help = ['اكس']
handler.tags = ['game']
handler.command = /^(اكس|xo)$/i

// ============================================
// ✦ المستمع - مصحح
// ============================================
handler.all = async (m, { conn }) => {
  try {
    // ✦ الصح: نتجاهل رسائل Baileys، إلا لو كانت من رقم البوت نفسه
    // هذا يخلي قبول من رقم البوت يشتغل، بدون لوب
    if (m.isBaileys && !m.fromMe) return
    if (!m.message) return

    let chat = m.chat
    let game = games[chat]
    if (!game) return

    let sender = m.sender || (m.fromMe ? (conn.user?.jid || conn.user?.id) : '')
    if (!sender) return

    let rawText = getSelectedId(m) || m.text || m.body || ''
    let text = String(rawText).trim().toLowerCase().replace(/^[.!/#]/, '')

    if (game.status === 'waiting') {
      if (text === 'قبول' && same(sender, game.playerO)) {
        game.status = 'playing'
        return await sendPlain(conn, chat,
          `⚔️ بدأت المعركة\n\n${render(game.board)}\n\nدور ${tag(game.playerX)} ❌\n\nاكتب رقم الخانة 1-9`,
          [game.playerX, game.playerO]
        )
      }
      if (text === 'رفض' && same(sender, game.playerO)) {
        delete games[chat]
        return await conn.sendMessage(chat, { text: frame('❌ رفض اللعبة'), mentions: [game.playerO] })
      }
      return
    }

    if (game.status === 'playing') {
      if (!same(sender, game.playerX) && !same(sender, game.playerO)) return
      if (!same(sender, game.turn)) return
      if (!/^[1-9]$/.test(text)) return
      let idx = Number(text) - 1
      if (game.board[idx]) return await conn.sendMessage(chat, { text: frame('❌ الخانة مليانة'), mentions: [sender] })

      let isX = same(sender, game.playerX)
      game.board[idx] = isX ? 'X' : 'O'
      let result = checkWin(game.board)

      if (result) {
        let msg = ''
        if (result === 'تعادل') {
          msg = `🤝 تعادل!\n\n${render(game.board)}`
          addPoints(game.playerX, 10)
          addPoints(game.playerO, 10)
        } else {
          let winner = result === 'X' ? game.playerX : game.playerO
          let loser = result === 'X' ? game.playerO : game.playerX
          let wPoints = addPoints(winner, 50)
          let lPoints = addPoints(loser, 5)
          let wWord = winnerWords[Math.floor(Math.random() * winnerWords.length)]
          let lWord = loserWords[Math.floor(Math.random() * loserWords.length)]
          msg = `🏆 الفائز: ${tag(winner)}\n✨ ${wWord}\n💎 +50 | رصيدك ${wPoints}\n\n💔 الخاسر: ${tag(loser)}\n${lWord}\n💰 +5 | رصيدك ${lPoints}\n\n${render(game.board)}`
        }
        let pX = game.playerX
        let pO = game.playerO
        delete games[chat]
        return await sendPlain(conn, chat, `${msg}\n\nاكتب .اكس @الشخص للعب مرة ثانية`, [pX, pO])
      }

      game.turn = isX ? game.playerO : game.playerX
      let turnSymbol = isX ? '⭕' : '❌'
      return await sendPlain(conn, chat,
        `${render(game.board)}\n\nدور ${tag(game.turn)} ${turnSymbol}\n\nاكتب رقم الخانة 1-9`,
        [game.playerX, game.playerO]
      )
    }
  } catch (e) {
    console.log('XO all error:', e)
  }
}

export default handler