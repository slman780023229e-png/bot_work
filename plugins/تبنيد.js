// plugins/تبنيد.js
// ✧ 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓 - مزاح التبنيد 😂

const delay = (ms) => new Promise(r => setTimeout(r, ms))

async function react(conn, m, emoji) {
  try { await conn.sendMessage(m.chat, { react: { text: emoji, key: m.key } }) } catch {}
}

const box = (lines) => `*◇❐ ═━━╾ 🚨 ╼━━═ ❐◇*\n${lines}\n*◇❐ ═━━╾ 🚨 ╼━━═ ❐◇*`

const handler = async (m, { conn }) => {
  const target = m.quoted?.sender || m.quoted?.participant || m.mentionedJid?.[0] || null

  if (!target) {
    await react(conn, m, '❌')
    return m.reply(box(`*┃* ❌ *رد على رسالة الشخص اللي تبي تمزح معه*\n*┃* واكتب *.تبنيد*`))
  }

  const num = String(target).split('@')[0].split(':')[0]
  const mention = [target]

  await react(conn, m, '🚨')

  // 1 - البداية
  await conn.sendMessage(m.chat, {
    text: box(`*┃* 🚨 *جاري ارسال البلاغات...*\n*┃* 📩 *تم ارسال 1 بلاغ*\n*┃* ⏳ *انتظر...*`),
    mentions: mention
  }, { quoted: m })
  await delay(2000)

  // 2
  await conn.sendMessage(m.chat, {
    text: box(`*┃* 🚨 *جاري ارسال البلاغات...*\n*┃* 📩 *تم ارسال 15 بلاغ*\n*┃* 📩 *تم ارسال 47 بلاغ*\n*┃* ⏳ *جاري...*`),
    mentions: mention
  })
  await delay(2500)

  // 3
  await conn.sendMessage(m.chat, {
    text: box(`*┃* ⚠️ *تم قبول البلاغات من واتساب*\n*┃* 🚨 *سيتم تبنيد رقمك*\n*┃* 👤 *الرقم:* @${num}\n*┃* ⏳ *جاري التبنيد...*`),
    mentions: mention
  })
  await delay(2500)

  // 4 - الرعب
  await conn.sendMessage(m.chat, {
    text: box(`*┃* 🚨 *جاري التبنيد... 10%*\n*┃* 🚨 *جاري التبنيد... 50%*\n*┃* 🚨 *جاري التبنيد... 90%*\n*┃* 📵 *سيتم حظر رقمك خلال ثواني*`),
    mentions: mention
  })
  await delay(3000)

  // 5 - النهاية 👑
  await react(conn, m, '👑')
  await conn.sendMessage(m.chat, {
    text: box(`*┃* 👑 *وصلت للخطوة الأخيرة*\n*┃* ⚜️ *لإكمال الخطوة الأخيرة*\n*┃* 🔒 *يجب موافقة صانع البوت*\n*┃* ⏳ *انتظر... قرارك بيد الصانع*\n*┃* 📸 *𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓*`),
    mentions: mention
  }, { quoted: m })
}
handler.help = ['تبنيد']
handler.tags = ['group']
handler.command = /^(تبنيد|تبنيدد|باند|مزاح)$/i

export default handler