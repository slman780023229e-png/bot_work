// plugins/منشن.js
// ✧ 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓 - منشن جميع أعضاء الجروب 📢

import axios from 'axios'

const imageUrl = 'https://cdn.jsdelivr.net/gh/slman780023229e-png/arthur@main/bot/_.jpg'

const EXTRA_OWNERS = [
  // '9677xxxxxxx',
]

const SECTIONS = {
  OWNER:     { emoji: '👑', title: 'KING',  order: 1 },
  DEVELOPER: { emoji: '🛠️', title: 'DEV',   order: 2 },
  ADMINS:    { emoji: '🛡️', title: 'MODS',  order: 3 },
  MEMBERS:   { emoji: '💎', title: 'TELS',  order: 4 },
}

const DEVELOPER_NUMBERS = [
  // '9677xxxxxxx',
]

const countries = [
  ['20', '🇪🇬', 'مصر'], ['213', '🇩🇿', 'الجزائر'], ['216', '🇹🇳', 'تونس'],
  ['212', '🇲🇦', 'المغرب'], ['218', '🇱🇾', 'ليبيا'], ['249', '🇸🇩', 'السودان'],
  ['966', '🇸🇦', 'السعودية'], ['971', '🇦🇪', 'الإمارات'], ['974', '🇶🇦', 'قطر'],
  ['965', '🇰🇼', 'الكويت'], ['973', '🇧🇭', 'البحرين'], ['968', '🇴🇲', 'عُمان'],
  ['962', '🇯🇴', 'الأردن'], ['961', '🇱🇧', 'لبنان'], ['964', '🇮🇶', 'العراق'],
  ['967', '🇾🇪', 'اليمن'], ['970', '🇵🇸', 'فلسطين'], ['963', '🇸🇾', 'سوريا'],
  ['90', '🇹🇷', 'تركيا'], ['44', '🇬🇧', 'بريطانيا'], ['33', '🇫🇷', 'فرنسا'],
  ['49', '🇩🇪', 'ألمانيا'], ['39', '🇮🇹', 'إيطاليا'], ['34', '🇪🇸', 'إسبانيا'],
  ['7', '🇷🇺', 'روسيا'], ['81', '🇯🇵', 'اليابان'], ['82', '🇰🇷', 'كوريا الجنوبية'],
  ['86', '🇨🇳', 'الصين'], ['91', '🇮🇳', 'الهند'], ['92', '🇵🇰', 'باكستان'],
  ['880', '🇧🇩', 'بنغلاديش'], ['62', '🇮🇩', 'إندونيسيا'], ['60', '🇲🇾', 'ماليزيا'],
  ['65', '🇸🇬', 'سنغافورة'], ['63', '🇵🇭', 'الفلبين'], ['66', '🇹🇭', 'تايلاند'],
  ['55', '🇧🇷', 'البرازيل'], ['52', '🇲🇽', 'المكسيك'], ['27', '🇿🇦', 'جنوب أفريقيا'],
  ['234', '🇳🇬', 'نيجيريا'], ['254', '🇰🇪', 'كينيا'], ['61', '🇦🇺', 'أستراليا'],
  ['64', '🇳🇿', 'نيوزيلندا'], ['353', '🇮🇪', 'أيرلندا'], ['31', '🇳🇱', 'هولندا'],
  ['32', '🇧🇪', 'بلجيكا'], ['41', '🇨🇭', 'سويسرا'], ['43', '🇦🇹', 'النمسا'],
  ['45', '🇩🇰', 'الدنمارك'], ['46', '🇸🇪', 'السويد'], ['47', '🇳🇴', 'النرويج'],
  ['48', '🇵🇱', 'بولندا'], ['351', '🇵🇹', 'البرتغال'], ['30', '🇬🇷', 'اليونان'],
  ['98', '🇮🇷', 'إيران'], ['972', '🇮🇱', 'إسرائيل'], ['93', '🇦🇫', 'أفغانستان'],
  ['998', '🇺🇿', 'أوزبكستان'], ['994', '🇦🇿', 'أذربيجان'], ['995', '🇬🇪', 'جورجيا'],
  ['1', '🇺🇸', 'أمريكا/كندا']
]

function getCountry(number) {
  number = String(number || '').replace(/\D/g, '')
  const sorted = [...countries].sort((a, b) => b[0].length - a[0].length)
  for (const [code, flag, country] of sorted) {
    if (number.startsWith(code)) return { flag, country }
  }
  return { flag: '🌍', country: 'غير معروف' }
}

async function react(conn, m, emoji) {
  try { await conn.sendMessage(m.chat, { react: { text: emoji, key: m.key } }) } catch {}
}

function getOwnerNumbers(conn) {
  let list = [...EXTRA_OWNERS]
  try {
    const gOwners = global.owner || global.config?.owner || (conn?.user?.id ? [conn.user.id] : [])
    const arr = Array.isArray(gOwners) ? gOwners : [gOwners]
    for (const o of arr) {
      if (!o) continue
      let num = Array.isArray(o) ? o[0] : o?.number || o?.jid || o
      num = String(num).replace(/\D/g, '').replace(/@.*/, '')
      if (num) list.push(num)
    }
  } catch {}
  return [...new Set(list.map(n => String(n).replace(/\D/g, '').replace(/^\+/, '')))]
}

function getSectionFor(number, isAdmin, ownerNumbers) {
  const clean = String(number).replace(/\D/g, '')
  if (ownerNumbers.some(o => clean === o || clean.endsWith(o) || o.endsWith(clean))) return 'OWNER'
  if (DEVELOPER_NUMBERS.some(d => clean === String(d).replace(/\D/g, '') || clean.endsWith(String(d).replace(/\D/g, '')))) return 'DEVELOPER'
  if (isAdmin) return 'ADMINS'
  return 'MEMBERS'
}

const handler = async (m, { conn, isAdmin, isOwner }) => {
  try {
    if (!m.isGroup) {
      await react(conn, m, '❌')
      return m.reply(`*◇❐ ═━━╾ 📢 ╼━━═ ❐◇*\n*┃* ❌ *الأمر ده شغال داخل الجروبات فقط* 👥\n*◇❐ ═━━╾ ✦ ╼━━═ ❐◇*`)
    }
    if (!isAdmin && !isOwner) {
      await react(conn, m, '🔒')
      return m.reply(`*◇❐ ═━━╾ 📢 ╼━━═ ❐◇*\n*┃* 🔒 *الأمر ده للمشرفين والمطور فقط* 👑\n*◇❐ ═━━╾ ✦ ╼━━═ ❐◇*`)
    }

    await react(conn, m, '📢')
    await conn.reply(m.chat, `*◇❐ ═━━╾ 📢 ╼━━═ ❐◇*\n*┃* 📢 جاري منشن جميع الأعضاء...\n*┃* ⏳ لحظة بس\n*◇❐ ═━━╾ ✦ ╼━━═ ❐◇*`, m)

    const metadata = await conn.groupMetadata(m.chat)
    const participants = metadata.participants || []
    if (!participants.length) {
      await react(conn, m, '❌')
      return m.reply(`*◇❐ ═━━╾ 📢 ╼━━═ ❐◇*\n*┃* ❌ *مفيش أعضاء في الجروب.*\n*◇❐ ═━━╾ ✦ ╼━━═ ❐◇*`)
    }

    const ownerNumbers = getOwnerNumbers(conn)
    const mentions = []
    const grouped = { OWNER: [], DEVELOPER: [], ADMINS: [], MEMBERS: [] }

    for (const p of participants) {
      const jid = p.id
      if (!jid) continue
      let number = p.phoneNumber || p.phone || jid.split('@')[0]
      number = String(number).replace(/\D/g, '')
      const isPAdmin = p.admin === 'admin' || p.admin === 'superadmin'
      const section = getSectionFor(number, isPAdmin, ownerNumbers)
      grouped[section].push({ jid, number, isPAdmin })
    }

    for (const k in grouped) grouped[k].sort((a, b) => a.number.localeCompare(b.number))

    let text = ``
    text += `*◇❐ ═━━╾ 📢 ╼━━═ ❐◇*\n`
    text += `*┃* 📢 *منشن جميع أعضاء الجروب*\n`
    text += `*┃* 📛 *الجروب:* ${metadata.subject || 'بدون اسم'}\n`
    text += `*┃* 👤 *العدد:* ${participants.length} عضو\n`
    text += `*┃*\n`

    const orderedSections = Object.keys(SECTIONS).sort((a, b) => SECTIONS[a].order - SECTIONS[b].order)
    for (const secKey of orderedSections) {
      const list = grouped[secKey]
      if (!list.length) continue
      const sec = SECTIONS[secKey]
      text += `*┃* ${sec.emoji} *${sec.title}* (${list.length})\n`
      for (const u of list) {
        mentions.push(u.jid)
        const info = getCountry(u.number)
        text += `*┃* ${info.flag} @${u.number} — ${info.country}\n`
      }
      text += `*┃*\n`
    }

    text += `*┃* ✨ *تم منشن جميع الأعضاء*\n`
    text += `*┃* 👥 *${participants.length} عضو*\n`
    text += `*┃* 📢 *𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓*\n`
    text += `*◇❐ ═━━╾ ✦ ╼━━═ ❐◇*`

    let imageBuffer = null
    try {
      const response = await axios.get(imageUrl, { responseType: 'arraybuffer', timeout: 15000 })
      imageBuffer = Buffer.from(response.data)
    } catch {}

    if (imageBuffer) {
      await conn.sendMessage(m.chat, { image: imageBuffer, caption: text, mentions }, { quoted: m })
    } else {
      await conn.sendMessage(m.chat, { text, mentions }, { quoted: m })
    }
    await react(conn, m, '✅')

  } catch (error) {
    console.error('❌ خطأ في أمر منشن:', error)
    await react(conn, m, '❌')
    await m.reply(`*◇❐ ═━━╾ 📢 ╼━━═ ❐◇*\n*┃* ❌ *حصل خطأ أثناء تنفيذ أمر المنشن* 📢\n*┃*\n*┃* تأكد إن البوت موجود في الجروب وعنده صلاحية إرسال الرسائل.\n*◇❐ ═━━╾ ✦ ╼━━═ ❐◇*`)
  }
}

handler.help = ['منشن']
handler.tags = ['group']
handler.command = ['منشن']

export default handler