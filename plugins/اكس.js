// لعبة اكس او - XO - مزبوطة: اسمين + قبول يستجيب
import { ButtonV2 } from '../core/NIXCODE.js'
import fetch from 'node-fetch'

let games = {}
let points = {}

let DECOR = `*◇❐ ═━╾ 🎮 ╼━═ ❐◇*`
let GAME_IMG = 'https://cdn.jsdelivr.net/gh/slman780023229e-png/arthur@main/bot/arthur_xhgy29.jpg'
let _imgBuf = null

async function getThumb() {
  if (_imgBuf) return _imgBuf
  try {
    let res = await fetch(GAME_IMG, { headers: { 'User-Agent': 'Mozilla/5.0' } })
    _imgBuf = Buffer.from(await res.arrayBuffer())
    return _imgBuf
  } catch { return GAME_IMG }
}

// ✦ زي اوامر: نجيب الزر المضغوط من interactiveResponseMessage مو من m.text
function getSelectedId(m) {
  let msg = m?.message
  if (!msg) return ''
  // فك التغليف زي اوامر
  msg = msg.ephemeralMessage?.message || msg.viewOnceMessage?.message || msg.viewOnceMessageV2?.message || msg
  let row = msg?.listResponseMessage?.singleSelectReply?.selectedRowId
  if (row) return String(row).trim()
  let btn = msg?.buttonsResponseMessage?.selectedButtonId || msg?.templateButtonReplyMessage?.selectedId
  if (btn) return String(btn).trim()
  let paramsJson = msg?.interactiveResponseMessage?.nativeFlowResponseMessage?.paramsJson
  if (paramsJson) {
    try {
      let p = typeof paramsJson === 'string' ? JSON.parse(paramsJson) : paramsJson
      if (p?.id) return String(p.id).trim()
    } catch {}
  }
  let body = msg?.interactiveResponseMessage?.body?.text
  if (body) return String(body).trim()
  return ''
}

// ✦ نجيب اسم أي شخص صح، مو اسم المرسل بس
async function getName(conn, m, jid) {
  const clean = (v = '') => String(v).replace(/@+/g, '').trim()
  // 1. من قاعدة البيانات
  let dbName = clean(global?.db?.data?.users?.[jid]?.name)
  if (dbName) return dbName
  // 2. لو هو المرسل، pushName يزبط
  if (jid === m?.sender) {
    let n = clean(m?.pushName || m?.notify)
    if (n) return n
  }
  // 3. من القروب - هذي اللي تجيب اسم الثاني صح
  try {
    const meta = await conn.groupMetadata(m.chat)
    const p = (meta?.participants || []).find(x => x.id === jid || x.jid === jid || x.lid === jid)
    if (p?.notify) return clean(p.notify)
    if (p?.name) return clean(p.name)
  } catch {}
  // 4. من واتساب نفسه
  try {
    const n = clean(await conn.getName(jid))
    if (n && !/^\d+$/.test(n)) return n
  } catch {}
  return String(jid).split('@')[0]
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

async function sendGame(conn, chat, body, buttons = []) {
  let thumb = await getThumb()
  let card = new ButtonV2(conn).setBody(body).setFooter(global.watermark || '© 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓')
  if (thumb) card.setThumbnail(thumb)
  for (let b of buttons) card.addButton(b[0], b[1])
  return await card.send(chat)
}

let handler = async (m, { conn, usedPrefix }) => {
  let sender = m.sender
  let mentioned = m.mentionedJid?.[0]
  let chat = m.chat
  if (games[chat] && games[chat].status === 'playing') return m.reply('⚠️ في لعبة شغالة حالياً')
  if (!mentioned) return m.reply(`❌ منشن الشخص\nمثال: ${usedPrefix}اكس @الشخص`)
  if (same(mentioned, sender)) return m.reply('❌ ما تقدر تلعب مع نفسك 😂')

  // ✦ نخزن الاسمين من البداية عشان ما يتلخبطون بعدين
  let nameX = await getName(conn, m, sender)
  let nameO = await getName(conn, m, mentioned)

  games[chat] = {
    playerX: sender,
    playerO: mentioned,
    nameX, nameO,
    board: ['','','','','','','','',''],
    turn: sender,
    status: 'waiting'
  }

  await sendGame(conn, chat,
    `${DECOR}\n🎮 تحدي اكس او\n${nameX} ❌ 🆚 ⭕ ${nameO}\n\nيا ${nameO} اكتب *قبول* أو اضغط الزر`,
    [['✅ قبول', 'قبول'], ['❌ رفض', 'رفض']]
  )
}
handler.command = /^(اكس|xo)$/i
handler.help = ['اكس']
handler.tags = ['game'];
handler.before = async (m, { conn }) => {
  if (m.isBaileys) return
  let chat = m.chat
  let game = games[chat]
  if (!game) return

  // ✦ نقرا الزر + النص مع بعض، عشان قبول يشتغل بالطريقتين
  let selected = getSelectedId(m)
  let text = (selected || m.text || '').trim().toLowerCase()
  let sender = m.sender

  if (game.status === 'waiting') {
    if (text === 'قبول' && same(sender, game.playerO)) {
      game.status = 'playing'
      return sendGame(conn, chat, `${DECOR}\n⚔️ بدأت المعركة\n\n${render(game.board)}\n\nدور ${game.nameX} ❌\n\nاكتب رقم الخانة 1-9`)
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
        let nameW = winner === game.playerX ? game.nameX : game.nameO
        let nameL = loser === game.playerX ? game.nameX : game.nameO
        msg = `${DECOR}\n🏆 الفائز: ${nameW}\n✨ ${wWord}\n💎 +50 | رصيدك ${wPoints}\n\n💔 الخاسر: ${nameL}\n${lWord}\n💰 +5 | رصيدك ${lPoints}\n\n${render(game.board)}`
      }
      delete games[chat]
      return sendGame(conn, chat, msg)
    }
    game.turn = isX ? game.playerO : game.playerX
    let turnSymbol = isX ? '⭕' : '❌'
    let nameTurn = game.turn === game.playerX ? game.nameX : game.nameO
    return sendGame(conn, chat, `${render(game.board)}\n\nدور ${nameTurn} ${turnSymbol}`)
  }
}
export default handler