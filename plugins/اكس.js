// لعبة اكس او - XO - أزرار صغار جنب بعض بدون سهم بـ AIRich
import { AIRich } from '../core/NIXCODE.js'
import fetch from 'node-fetch'

let FANCY_NAMES = {
  '967780023229': '𝓢𝓪𝓵𝓶𝓪𝓷',
  '967783028397': '𝓢𝓪𝓵𝓶𝓪𝓷',
  '967715795639': '𝓢𝓪𝓵𝓶𝓪𝓷',
  '212779899525': '𝓐𝔂𝓪𝓱',
  '212645520893': '𝓐𝔂𝓪𝓱',
}

let getFancyName = (jid) => {
  let num = String(jid).split('@')[0].split(':')[0].replace(/\D/g, '')
  if (FANCY_NAMES[num]) return FANCY_NAMES[num]
  for (let k in FANCY_NAMES) {
    if (num.endsWith(k) || k.endsWith(num)) return FANCY_NAMES[k]
  }
  return `Player ${num.slice(-4)}`
}

let games = {}
let points = {}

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

// ============================================
// ✦ هنا السر: AIRich + addSuggest = صغار جنب بعض بدون سهم
// ✦ ButtonV2 = طوال / Button = صغار بس بسهم
// ============================================
async function sendGame(conn, chat, body, buttons = []) {
  let thumb = await getGameImage()
  let fullBody = frame(body)
  try {
    let card = new AIRich(conn)
      .setTitle('𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓')
      .setFooter('© 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓')

    // الصورة
    if (thumb) card.addImage(thumb)

    // النص
    card.addText(fullBody)

    // الأزرار الصغار بدون سهم - هنا
    // buttons = [['1','1'],['2','2']] -> ناخذ النص بس
    // لما يضغط عليها، واتساب يرسل النص كرسالة "1" و all يمسكها
    if (buttons.length) {
      let labels = buttons.map(b => b[0])
      // للوحة: 1 2 3 4 5 6 7 8 9
      // للبداية: قبول / رفض
      card.addSuggest(labels, { scroll: true })
    }

    return await card.send(chat)
  } catch (e) {
    console.log('[XO] AIRich فشل:', e.message)
    return await conn.sendMessage(chat, { text: fullBody })
  }
}

let getBoardButtons = (board) => {
  let btns = []
  for (let i = 0; i < 9; i++) {
    if (!board[i]) btns.push([`${i + 1}`, `${i + 1}`])
  }
  return btns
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
  let sender = m.sender
  let chat = m.chat
  let mentioned = m.mentionedJid?.[0]
  if (games[chat]) return m.reply(frame('⚠️ في لعبة شغالة حالياً'))
  if (!mentioned) return m.reply(frame(`❌ منشن الشخص\nمثال: ${usedPrefix}اكس @الشخص`))
  if (same(mentioned, sender)) return m.reply(frame('❌ ما تقدر تلعب مع نفسك 😂'))
  let nameX = getFancyName(sender)
  let nameO = getFancyName(mentioned)
  games[chat] = { playerX: sender, playerO: mentioned, nameX, nameO, board: ['','','','','','','','',''], turn: sender, status: 'waiting' }
  await sendGame(conn, chat,
    `🎮 تحدي اكس او\n${nameX} ❌ 🆚 ⭕ ${nameO}\n\nيا ${nameO} اكتب *قبول* أو اضغط الزر`,
    [['✅ قبول', 'قبول'], ['❌ رفض', 'رفض']]
  )
}
handler.help = ['اكس']
handler.tags = ['game']
handler.command = /^(اكس|xo)$/i

handler.all = async (m, { conn }) => {
  if (m.isBaileys) return
  let chat = m.chat
  let game = games[chat]
  if (!game) return
  let text = (getSelectedId(m) || m.text || m.body || '').trim().toLowerCase().replace(/^[.!/#]/, '')
  // ✦ لو ضغط حبة Suggest، واتساب بيرسل نصها، مثلا "قبول" أو "1"
  // عشان كذا نشيل الإيموجي لو فيه
  text = text.replace(/✅|❌|🔄/g, '').trim()
  // "✅ قبول" تصير "قبول"
  if (text.includes('قبول')) text = 'قبول'
  if (text.includes('رفض')) text = 'رفض'
  if (text.includes('العب')) text = 'اكس'
  let sender = m.sender

  if (game.status === 'waiting') {
    if (text === 'قبول' && same(sender, game.playerO)) {
      game.status = 'playing'
      return sendGame(conn, chat,
        `⚔️ بدأت المعركة\n\n${render(game.board)}\n\nدور ${game.nameX} ❌\n\nاضغط رقم الخانة أو اكتبه`,
        getBoardButtons(game.board)
      )
    }
    if (text === 'رفض' && same(sender, game.playerO)) {
      delete games[chat]
      return conn.sendMessage(chat, { text: frame('❌ رفض اللعبة') })
    }
    return
  }

  if (game.status === 'playing') {
    if (!same(sender, game.playerX) && !same(sender, game.playerO)) return
    if (!same(sender, game.turn)) return
    if (!/^[1-9]$/.test(text)) return
    let idx = Number(text) - 1
    if (game.board[idx]) return conn.sendMessage(chat, { text: frame('❌ الخانة مليانة') })
    let isX = same(sender, game.playerX)
    game.board[idx] = isX ? 'X' : 'O'
    let result = checkWin(game.board)
    if (result) {
      let msg = ''
      if (result === 'تعادل') {
        msg = `🤝 تعادل!\n\n${render(game.board)}`
        addPoints(game.playerX, 10); addPoints(game.playerO, 10)
      } else {
        let winner = result === 'X' ? game.playerX : game.playerO
        let loser = result === 'X' ? game.playerO : game.playerX
        let wPoints = addPoints(winner, 50)
        let lPoints = addPoints(loser, 5)
        let wWord = winnerWords[Math.floor(Math.random() * winnerWords.length)]
        let lWord = loserWords[Math.floor(Math.random() * loserWords.length)]
        let nameW = winner === game.playerX ? game.nameX : game.nameO
        let nameL = loser === game.playerX ? game.nameX : game.nameO
        msg = `🏆 الفائز: ${nameW}\n✨ ${wWord}\n💎 +50 | رصيدك ${wPoints}\n\n💔 الخاسر: ${nameL}\n${lWord}\n💰 +5 | رصيدك ${lPoints}\n\n${render(game.board)}`
      }
      delete games[chat]
      return sendGame(conn, chat, msg, [['🔄 العب مرة ثانية', 'اكس']])
    }
    game.turn = isX ? game.playerO : game.playerX
    let turnSymbol = isX ? '⭕' : '❌'
    let nameTurn = game.turn === game.playerX ? game.nameX : game.nameO
    return sendGame(conn, chat,
      `${render(game.board)}\n\nدور ${nameTurn} ${turnSymbol}\n\nاضغط رقم الخانة أو اكتبه`,
      getBoardButtons(game.board)
    )
  }
}

export default handler