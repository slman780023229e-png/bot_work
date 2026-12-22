// plugins/روابط_سينا.js
// ✧ .هات روابط <اسم> → القالب كامل
// ✧ .رابط <اسم أو آخر اسم> → رابط واحد لحاله
// ✦ للمطورين بس

import { readFileSync, existsSync } from 'fs'
import path, { dirname } from 'path'
import { fileURLToPath } from 'url'

const CHANNEL_ISTIMARAT = 'https://whatsapp.com/channel/0029VbE7dLf35fM4en0Ync1V'

let devCache = false
let devCacheTime = 0
const isDevMode = () => {
    try {
        const now = Date.now()
        if (now - devCacheTime < 2000) return devCache
        const p = path.join(dirname(fileURLToPath(import.meta.url)), '..', 'developer.json')
        if (existsSync(p)) {
            const data = JSON.parse(readFileSync(p, 'utf-8'))
            if (data.self === true) { devCache = true; devCacheTime = now; return true }
        }
        if (global.settings?.self === true) { devCache = true; devCacheTime = now; return true }
        if (global.opts?.self === true) { devCache = true; devCacheTime = now; return true }
        devCache = false; devCacheTime = now; return false
    } catch { return devCache }
}

const extractNum = (v) => String(v || '').split('@')[0].split(':')[0].replace(/\D/g, '')
const isROwnerNum = (m, conn) => {
    const senderNum = extractNum(m.sender)
    const botJidNum = extractNum(conn?.user?.jid || conn?.user?.id)
    const botLidNum = extractNum(conn?.user?.lid)
    if (m.key?.fromMe === true) return true
    if (m.fromMe === true) return true
    if (senderNum && (senderNum === botJidNum || (botLidNum && senderNum === botLidNum))) return true
    if ((global.owner || []).includes(senderNum)) return true
    return false
}

const extractEmojis = (s) => {
    const matches = String(s || '').match(/\p{Extended_Pictographic}/gu) || []
    return [...new Set(matches)]
}

const unfancy = (s) => {
    let out = ''
    for (const ch of String(s || '')) {
        const cp = ch.codePointAt(0)
        if (cp >= 0x1D400 && cp <= 0x1D7FF) {
            out += ch.normalize('NFKD').replace(/[^A-Za-z]/g, '') || ch
            continue
        }
        out += ch
    }
    return out
}
const norm = (s) => unfancy(s).toLowerCase().normalize('NFKD')
    .replace(/[ـً-ْٰـ]/g, '').replace(/ک/g, 'ك').replace(/ی/g, 'ي').replace(/ؤ/g, 'و').replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ').trim()

const getVariants = (term) => {
    const t = norm(term)
    const vars = new Set([t])
    const dict = {
        'سينا': ['sina'], 'sina': ['سينا'],
        'رايتون': ['raiton'], 'raiton': ['رايتون'],
        'نيموريا': ['nimoria', 'nemoria'], 'nimoria': ['نيموريا'],
        'صحيفة': ['sahifa'], 'تلاميذ': ['talamiz'],
        'اعلانات': ['ads'], 'ads': ['اعلانات'],
        'ادمن': ['admin'], 'admin': ['ادمن'],
        'وورك': ['work'], 'work': ['وورك'],
    }
    if (dict[t]) dict[t].forEach(v => vars.add(norm(v)))
    if (t.includes('sina') || t.includes('سينا')) { vars.add('n.m.r'); vars.add('nmr') }
    return [...vars]
}

const getLink = async (conn, g) => {
    if (!g) return ''
    try { const code = await conn.groupInviteCode(g.id); return `https://chat.whatsapp.com/${code}` } catch { return '' }
}
const box = (link) => link ? `〔  ${link}  〕` : `〔  〕`
const line = `⎔⋅• ━ ╼╃ ⌬〔🌗〕⌬ ╄╾ ━ •⋅⎔`

// ✦✦✦ مطابقة بالاسم الكامل أو آخر الاسم ✦✦✦
// القروب: 🍃┇ 𝑺𝒊𝒏𝒂 ╷❄️╵𝑾𝑶𝑹𝑲
// آخر اسمه = WORK → لو كتبت WORK يجيبه
// اسمه الكامل = سينا وورك → لو كتبت سينا وورك يجيبه
const matchesName = (groupName, term, variants) => {
    const n = norm(groupName)
    const t = norm(term)
    // 1. الاسم فيه الكلمة
    if (variants.some(v => v && n.includes(v))) return true
    // 2. آخر كلمة في اسم القروب = اللي كتبته
    // نشيل الشعارات والرموز، وناخذ آخر كلمة
    const clean = n.replace(/[^\p{L}\p{N}\s.]/gu, ' ').replace(/\s+/g, ' ').trim()
    const words = clean.split(' ').filter(Boolean)
    const lastWord = words[words.length - 1] || ''
    if (lastWord && variants.some(v => v === lastWord)) return true
    // 3. آخر كلمتين
    const lastTwo = words.slice(-2).join(' ')
    if (lastTwo && variants.some(v => v === lastTwo)) return true
    return false
}

const runLogic = async (m, conn) => {
    const raw = (m.text || '').trim().replace(/^\.\s*/, '')
    const rawParts = raw.split(/\s+/)
    const first = (rawParts[0] || '').toLowerCase()

    let mode = null
    let term = ''

    // .رابط <اسم> → رابط واحد لحاله
    if (first === 'رابط' || first === 'link') {
        mode = 'single'
        term = raw.slice(first.length).trim()
    }
    // .هات رابط <اسم> → رابط واحد لحاله
    else if ((first === 'هات' || first === 'جيب') && (rawParts[1] || '').toLowerCase() === 'رابط') {
        mode = 'single'
        term = rawParts.slice(2).join(' ').trim()
    }
    // .هات روابط <اسم> → القالب كامل
    else if (first === 'هات_روابط' || first === 'هات' || first === 'جيب') {
        let rest = raw.slice(first.length).trim()
        if (rest.toLowerCase().startsWith('روابط')) rest = rest.slice(6).trim()
        mode = 'template'
        term = rest
    }
    else if (first === 'روابط_سينا' || first === 'روابط') {
        mode = 'template'
        term = rawParts.slice(1).join(' ').trim() || 'سينا'
    }
    else return false

    // للمطورين بس — صامت
    if (!isROwnerNum(m, conn)) return true

    if (!term) {
        await conn.sendMessage(m.chat, { text: `⚠️ اكتب الاسم:\n.رابط وورك\n.رابط ADS\n.هات روابط سينا` }, { quoted: m })
        return true
    }

    // ✦ استمارات قناة — لو طلبتها لحالها
    if (norm(term).includes('استمار')) {
        await conn.sendMessage(m.chat, { text: `${box(CHANNEL_ISTIMARAT)}` }, { quoted: m })
        return true
    }

    try {
        const allGroups = await conn.groupFetchAllParticipating().catch(() => ({}))
        const list = Object.values(allGroups || [])

        const termEmojis = extractEmojis(term)
        const variants = getVariants(term)
        const termNorm = norm(term)

        const matched = list.filter(g => {
            const name = g.subject || ''
            if (termEmojis.length > 0) {
                const groupEmojis = extractEmojis(name)
                if (termEmojis.some(e => groupEmojis.includes(e))) return true
            }
            if (termNorm.includes('raiton') || termNorm.includes('رايتون')) {
                if (name.includes('⚡')) return true
            }
            if (termNorm.includes('sina') || termNorm.includes('سينا') || termNorm.includes('n.m.r') || termNorm.includes('nmr')) {
                if (name.includes('❄')) return true
            }
            if (termNorm.includes('nimoria') || termNorm.includes('نيموريا') || termNorm.includes('مملكة')) {
                if (name.includes('🍃') || name.includes('🌗') || name.includes('❄') || name.includes('⚡')) return true
            }
            if (termEmojis.includes('🍃') || termEmojis.includes('🌗')) {
                if (name.includes('🍃') || name.includes('🌗') || name.includes('❄') || name.includes('⚡')) return true
            }
            // ✦ بالاسم الكامل أو آخر الاسم
            if (matchesName(name, term, variants)) return true
            return false
        })

        if (!matched.length) {
            await conn.sendMessage(m.chat, { text: `❌ ما لقيت قروب اسمه *${term}*` }, { quoted: m })
            return true
        }

        // ─────── رابط واحد لحاله ───────
        if (mode === 'single') {
            // إذا لقى أكثر من واحد، ياخذ أدق واحد — اللي آخر اسمه يطابق تماماً
            let best = matched[0]
            const cleanTerm = norm(term)
            const exactLast = matched.find(g => {
                const clean = norm(g.subject).replace(/[^\p{L}\p{N}\s.]/gu, ' ').replace(/\s+/g, ' ').trim()
                const words = clean.split(' ').filter(Boolean)
                return words[words.length - 1] === cleanTerm
            })
            if (exactLast) best = exactLast

            const link = await getLink(conn, best)
            // رابط لحاله فقط، بدون قالب
            await conn.sendMessage(m.chat, { text: link || `❌ ما قدرت أجيب رابط *${best.subject}* — البوت مو أدمن` }, { quoted: m })
            return true
        }

        // ─────── القالب كامل ───────
        // ترتيب: أساسي → اعلانات → استقبال → وورك → صحيفة → تلاميذ...
        const getPriority = (name) => {
            const n = norm(name)
            if (n.includes('n.m.r') || n.includes('nmr')) return 0
            if ((n.includes('sina') || n.includes('سينا')) && !n.includes('ads') && !n.includes('admin') && !n.includes('work') && !n.includes('اعلان') && !n.includes('ادمن') && !n.includes('صحيف') && !n.includes('تلاميذ')) return 0
            if (n.includes('ads') || n.includes('اعلان')) return 1
            if (n.includes('استقبال')) return 2
            if (n.includes('admin') || n.includes('ادمن')) return 3
            if (n.includes('work') || n.includes('وورك') || n.includes('ورك')) return 4
            if (n.includes('استمار')) return 5
            if (n.includes('صحيف')) return 6
            if (n.includes('تلاميذ') && n.includes('دوق')) return 7
            if (n.includes('تلاميذ') && (n.includes('ملك') || n.includes('ملک'))) return 8
            if (n.includes('تلاميذ') && (n.includes('امبراطور') || n.includes('امبراطو'))) return 9
            return 10
        }
        matched.sort((a, b) => getPriority(a.subject) - getPriority(b.subject))

        // صحيفة + تلاميذ دايماً
        const gSahifa = list.find(g => norm(g.subject).includes('صحيف'))
        const gTalamizAny = list.filter(g => norm(g.subject).includes('تلاميذ'))
        const gDuq = gTalamizAny.find(g => norm(g.subject).includes('دوق'))
        const gMalik = gTalamizAny.find(g => norm(g.subject).includes('ملك') || norm(g.subject).includes('ملک'))
        const gImbrator = gTalamizAny.find(g => norm(g.subject).includes('امبراطور') || norm(g.subject).includes('امبراطو')) || gTalamizAny[0]
        const gAsasi = matched.find(g => norm(g.subject).includes('n.m.r') || norm(g.subject).includes('nmr')) || matched.find(g => (norm(g.subject).includes('sina') || norm(g.subject).includes('سينا')) && !norm(g.subject).includes('ads') && !norm(g.subject).includes('admin') && !norm(g.subject).includes('work'))
        const gAds = matched.find(g => norm(g.subject).includes('ads') || norm(g.subject).includes('اعلان'))
        const gIstaqbal = matched.find(g => norm(g.subject).includes('استقبال'))
        const gWork = matched.find(g => norm(g.subject).includes('work') || norm(g.subject).includes('وورك'))

        const links = {
            asasi: await getLink(conn, gAsasi),
            ads: await getLink(conn, gAds),
            istaqbal: await getLink(conn, gIstaqbal),
            work: await getLink(conn, gWork),
            istimarat: CHANNEL_ISTIMARAT,
            sahifa: await getLink(conn, gSahifa),
            duq: await getLink(conn, gDuq),
            malik: await getLink(conn, gMalik),
            imbrator: await getLink(conn, gImbrator),
        }

        const out = `${line}

┇هـــنا تجـــد كـــل الـــࢪوابـــط المهـــمـــة للنـــقـــابـــة و الممـــلكـــة 雪┇
${line}

❈│ࢪابـــط الاســـاسي ⟨🀄⟩

❉${box(links.asasi)}

❈│الأعـــلانـــات ⟨🎬⟩

❉￤${box(links.ads)}

❈│الأستـــقبـــال ⟨📤⟩

❉￤${box(links.istaqbal)}

❈│الـــووࢪك ⟨🗓️⟩

❉￤${box(links.work)}

❈│استمـــاࢪات ⟨🧾⟩

❉￤${box(links.istimarat)}

❈│صحيـــفة نـيـموريا ⟨🏰⟩

❉￤${box(links.sahifa)}

❈│تلاميـــذ الدوق ⟨💎⟩

❉￤${box(links.duq)}

❈│تلاميـــذ الــمــلــک ⟨🏮⟩

❉￤${box(links.malik)}

❈│تلاميـــذ الامـبـࢪاطــوࢪ ⟨🎯⟩

❉￤${box(links.imbrator)}

${line}
￤⇡ ˹ 𝐴𝐷𝑀𝐼𝑁𝑆 ◜🌗◞ 𝑴𝑶𝑶𝑵 ⇡￤`

        await conn.sendMessage(m.chat, { text: out }, { quoted: m })

        let second = `🍃 *القروبات المطابقة لـ "${term}" (${matched.length}):*\n\n`
        for (const g of matched) second += `• ${g.subject}\n`
        await conn.sendMessage(m.chat, { text: second }, { quoted: m })
        return true

    } catch (e) {
        await conn.sendMessage(m.chat, { text: `❌ خطأ: ${e?.message || e}` }, { quoted: m })
        return true
    }
}

const handler = async (m, { conn }) => {
    await runLogic(m, conn)
}

handler.help = ['هات روابط', 'رابط']
handler.tags = ['النقابات']
handler.command = /^(هات_روابط|هات|جيب|روابط|روابط_سينا|رابط|link)$/i
export default handler