// plugins/روابط_سينا.js
// ✧ .هات روابط <شعار أو اسم> — للمطورين بس، صامت لغيرهم
// ✦ القالب يرسل دايماً حتى لو فاضي، وصحيفة + تلاميذ دايماً يجلبها

import { readFileSync, existsSync } from 'fs'
import path, { dirname } from 'path'
import { fileURLToPath } from 'url'

// ─────────── وضع المطورين ───────────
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

// ─────────── هل هو مطور؟ — رقم البوت نفسه = مطور ───────────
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

// ─────────── إيموجي ───────────
const extractEmojis = (s) => {
    const matches = String(s || '').match(/\p{Extended_Pictographic}/gu) || []
    return [...new Set(matches)]
}

// ─────────── تطبيع ───────────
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
// الأقواس بعيدة شوي
const box = (link) => link ? `〔  ${link}  〕` : `〔  〕`
const line = `⎔⋅• ━ ╼╃ ⌬〔🌗〕⌬ ╄╾ ━ •⋅⎔`

// ─────────── المنطق ───────────
const runLogic = async (m, conn) => {
    const raw = (m.text || '').trim().replace(/^\.\s*/, '')
    const rawParts = raw.split(/\s+/)
    const first = (rawParts[0] || '').toLowerCase()

    let term = ''
    if (first === 'هات_روابط' || first === 'هات' || first === 'جيب') {
        let rest = raw.slice(first.length).trim()
        if (rest.toLowerCase().startsWith('روابط')) rest = rest.slice(6).trim()
        term = rest
    } else if (first === 'روابط_سينا' || first === 'روابط') {
        term = rawParts.slice(1).join(' ').trim() || 'سينا'
    } else return false

    // ✦ للمطورين بس — غير المطور صامت تماماً، بدون أي رد
    if (!isROwnerNum(m, conn)) return true

    if (!term) {
        await conn.sendMessage(m.chat, { text: `⚠️ اكتب الاسم أو الشعار:\n.هات روابط ⚡️\n.هات روابط ❄️\n.هات روابط 🍃` }, { quoted: m })
        return true
    }

    await conn.sendMessage(m.chat, { text: `⏳ جاري جلب روابط *${term}*...` }, { quoted: m })

    try {
        const allGroups = await conn.groupFetchAllParticipating().catch(() => ({}))
        const list = Object.values(allGroups || [])

        const termEmojis = extractEmojis(term)
        const variants = getVariants(term)
        const termNorm = norm(term)

        // ✦ القروبات المطابقة للبحث / الشعار
        const matchedByTerm = list.filter(g => {
            const name = g.subject || ''
            if (termEmojis.length > 0) {
                const groupEmojis = extractEmojis(name)
                if (termEmojis.some(e => groupEmojis.includes(e))) return true
                const nameNoVS = name.replace(/️/g, '')
                if (termEmojis.some(e => nameNoVS.includes(e.replace(/️/g, '')))) return true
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
            const n = norm(name)
            return variants.some(v => v && n.includes(v))
        })

        // ✦✦✦ دايماً يجلبها — حتى لو البحث عن شي ثاني ✦✦✦
        // صحيفة: أي اسم مشابه صحيفة
        const gSahifa = list.find(g => norm(g.subject).includes('صحيف'))
        // تلاميذ: أي قروب اسمه تلاميذ
        const gTalamizAny = list.filter(g => norm(g.subject).includes('تلاميذ'))
        const gDuq = gTalamizAny.find(g => norm(g.subject).includes('دوق'))
        const gMalik = gTalamizAny.find(g => norm(g.subject).includes('ملك') || norm(g.subject).includes('ملک'))
        const gImbrator = gTalamizAny.find(g => norm(g.subject).includes('امبراطور') || norm(g.subject).includes('امبراطو')) || gTalamizAny[0] // أي تلاميذ يحط رابطه دايماً

        // استمارات: قناة / قروب استمارات فيه شعار نيموريا 🍃
        let gIstimarat = list.find(g => norm(g.subject).includes('استمار') && (g.subject.includes('🍃') || g.subject.includes('🌗')))
        if (!gIstimarat) gIstimarat = list.find(g => norm(g.subject).includes('استمار'))

        // باقي الخانات من البحث
        const findInMatched = (fn) => matchedByTerm.find(g => fn(norm(g.subject))) || list.find(g => fn(norm(g.subject)) && matchedByTerm.includes(g))
        const gAsasi = matchedByTerm.find(g => norm(g.subject).includes('n.m.r') || norm(g.subject).includes('nmr')) || matchedByTerm.find(g => (norm(g.subject).includes('sina') || norm(g.subject).includes('سينا')) && !norm(g.subject).includes('ads') && !norm(g.subject).includes('admin') && !norm(g.subject).includes('work') && !norm(g.subject).includes('اعلان') && !norm(g.subject).includes('ادمن') && !norm(g.subject).includes('صحيف') && !norm(g.subject).includes('تلاميذ'))
        const gAds = matchedByTerm.find(g => norm(g.subject).includes('ads') || norm(g.subject).includes('اعلان'))
        const gIstaqbal = matchedByTerm.find(g => norm(g.subject).includes('استقبال'))
        const gWork = matchedByTerm.find(g => norm(g.subject).includes('work') || norm(g.subject).includes('وورك') || norm(g.subject).includes('ورك'))

        const links = {
            asasi: await getLink(conn, gAsasi),
            ads: await getLink(conn, gAds),
            istaqbal: await getLink(conn, gIstaqbal),
            work: await getLink(conn, gWork),
            istimarat: await getLink(conn, gIstimarat),
            sahifa: await getLink(conn, gSahifa),
            duq: await getLink(conn, gDuq),
            malik: await getLink(conn, gMalik),
            imbrator: await getLink(conn, gImbrator),
        }

        // ✦ القالب يرسل دايماً حتى لو فاضي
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

        // رسالة منفصلة — الأسماء المطابقة
        let second = `🍃 *القروبات المطابقة لـ "${term}" (${matchedByTerm.length}):*\n\n`
        for (const g of matchedByTerm) second += `• ${g.subject}\n`
        second += `\n*دايماً يجلبها:*\n• صحيفة: ${gSahifa ? gSahifa.subject : 'ما لقيتها'}\n• تلاميذ: ${gTalamizAny.map(g => g.subject).join(' ، ') || 'ما لقيتها'}`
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

handler.help = ['هات روابط']
handler.tags = ['الاداره']
handler.command = /^(هات_روابط|هات|جيب|روابط|روابط_سينا)$/i
export default handler