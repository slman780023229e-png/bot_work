// plugins/روابط_سينا.js
// ✧ .هات روابط <أي شعار أو أي اسم>
// ✦ أي إيموجي تكتبه، حتى لو مو مسجل، يجيب قروباته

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

// ─────────── هل هو مطور؟ ───────────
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

// ─────────── استخراج الإيموجي من أي نص ───────────
// يجيب كل الإيموجي من النص، حتى لو كان مركب مثل ❄️ أو ⚡️
const extractEmojis = (s) => {
    const str = String(s || '')
    // Extended_Pictographic يجيب كل الإيموجي بكل اللغات
    const matches = str.match(/\p{Extended_Pictographic}/gu) || []
    // نشيل التكرار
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

// ─────────── ترتيب الخانات ───────────
const getPriority = (name) => {
    const n = norm(name)
    if (n.includes('n.m.r') || n.includes('nmr')) return 0
    if ((n.includes('sina') || n.includes('سينا')) && !n.includes('ads') && !n.includes('admin') && !n.includes('work') && !n.includes('اعلان') && !n.includes('ادمن') && !n.includes('وورك') && !n.includes('ورك') && !n.includes('صحيف') && !n.includes('تلاميذ') && !n.includes('استمار') && !n.includes('استقبال')) return 0
    if (n.includes('ads') || n.includes('اعلان')) return 1
    if (n.includes('استقبال')) return 2
    if (n.includes('admin') || n.includes('ادمن')) return 3
    if (n.includes('work') || n.includes('وورك') || n.includes('ورك')) return 4
    if (n.includes('استمار')) return 5
    if (n.includes('صحيف')) return 6
    if (n.includes('تلاميذ') && n.includes('دوق')) return 7
    if (n.includes('تلاميذ') && (n.includes('ملك') || n.includes('ملک'))) return 8
    if (n.includes('تلاميذ') && (n.includes('امبراطور') || n.includes('امبراطو'))) return 9
    if (n.includes('تلاميذ')) return 10
    return 11
}
const getLabel = (name) => {
    const p = getPriority(name)
    if (p === 0) return 'ࢪابـــط الاســـاسي ⟨🀄⟩'
    if (p === 1) return 'الأعـــلانـــات ⟨🎬⟩'
    if (p === 2) return 'الأستـــقبـــال ⟨📤⟩'
    if (p === 3) return 'الأدمن ⟨👑⟩'
    if (p === 4) return 'الـــووࢪك ⟨🗓️⟩'
    if (p === 5) return 'استمـــاࢪات ⟨🧾⟩'
    if (p === 6) return 'صحيـــفة نـيـموريا ⟨🏰⟩'
    if (p === 7) return 'تلاميـــذ الدوق ⟨💎⟩'
    if (p === 8) return 'تلاميـــذ الــمــلــک ⟨🏮⟩'
    if (p === 9) return 'تلاميـــذ الامـبـࢪاطــوࢪ ⟨🎯⟩'
    return `ࢪابـــط ⟨🔗⟩`
}

const getLink = async (conn, g) => {
    if (!g) return ''
    try { const code = await conn.groupInviteCode(g.id); return `https://chat.whatsapp.com/${code}` } catch { return '' }
}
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

    if (!term) {
        await conn.sendMessage(m.chat, { text: `⚠️ اكتب الاسم أو الشعار:\n.هات روابط ⚡️\n.هات روابط ❄️\n.هات روابط 🍃\n.هات روابط 🌙\n.هات روابط سينا` }, { quoted: m })
        return true
    }

    if (isDevMode() && !isROwnerNum(m, conn)) return true
    if (!isROwnerNum(m, conn)) return true

    await conn.sendMessage(m.chat, { text: `⏳ جاري جلب روابط *${term}*...` }, { quoted: m })

    try {
        const allGroups = await conn.groupFetchAllParticipating().catch(() => ({}))
        const list = Object.values(allGroups || {})

        // ✦✦✦ أهم شي — أي إيموجي تكتبه، نجيب القروبات اللي فيها نفس الإيموجي ✦✦✦
        // حتى لو الإيموجي مو مسجل عندنا من قبل
        const termEmojis = extractEmojis(term)
        const variants = getVariants(term)
        const termNorm = norm(term)

        const matched = list.filter(g => {
            const name = g.subject || ''
            // 1. إذا كتبت إيموجي → دور على نفس الإيموجي في اسم القروب
            if (termEmojis.length > 0) {
                const groupEmojis = extractEmojis(name)
                // إذا القروب فيه أي إيموجي من اللي كتبته → يعتبر مطابق
                if (termEmojis.some(e => groupEmojis.includes(e))) return true
                // احتياط — ❄️ و ❄ نفس الشي، ⚡️ و ⚡ نفس الشي
                const nameNoVS = name.replace(/️/g, '')
                const termNoVS = term.replace(/️/g, '')
                if (termEmojis.some(e => nameNoVS.includes(e.replace(/️/g, '')))) return true
            }
            // 2. إذا كتبت اسم — ترجمة عربي ↔ انجليزي ↔ مزخرف
            // وربط الشعار بالاسم: رايتون = ⚡️، سينا = ❄️، نيموريا = 🍃
            if (termNorm.includes('raiton') || termNorm.includes('رايتون')) {
                if (name.includes('⚡')) return true
            }
            if (termNorm.includes('sina') || termNorm.includes('سينا') || termNorm.includes('n.m.r') || termNorm.includes('nmr')) {
                if (name.includes('❄')) return true
            }
            if (termNorm.includes('nimoria') || termNorm.includes('نيموريا') || termNorm.includes('مملكة')) {
                if (name.includes('🍃') || name.includes('🌗') || name.includes('❄') || name.includes('⚡')) return true
            }
            // 3. مطابقة بالاسم العادي
            const n = norm(name)
            if (variants.some(v => v && n.includes(v))) return true
            // 4. إذا كتبت 🍃 = المملكة كلها
            if (termEmojis.includes('🍃') || termEmojis.includes('🌗')) {
                if (name.includes('🍃') || name.includes('🌗') || name.includes('❄') || name.includes('⚡')) return true
            }
            return false
        })

        matched.sort((a, b) => {
            const pa = getPriority(a.subject), pb = getPriority(b.subject)
            if (pa !== pb) return pa - pb
            return (a.subject || '').localeCompare(b.subject || '')
        })

        if (!matched.length) {
            await conn.sendMessage(m.chat, { text: `❌ ما لقيت أي قروب فيه *${term}* — تأكد البوت داخل القروب` }, { quoted: m })
            return true
        }

        // ─────── رسالة 1 — القالب مرتب ───────
        let out = `${line}\n\n┇هـــنا تجـــد كـــل الـــࢪوابـــط المهـــمـــة للنـــقـــابـــة و الممـــلكـــة 雪┇\n${line}\n`
        for (const g of matched) {
            const link = await getLink(conn, g)
            const label = getLabel(g.subject)
            const gEmojis = extractEmojis(g.subject).join('')
            out += `\n❈│${label} ${gEmojis}\n\n❉￤${box(link)}\n`
        }
        out += `\n${line}\n￤⇡ ˹ 𝐴𝐷𝑀𝐼𝑁𝑆 ◜🌗◞ 𝑴𝑶𝑶𝑵 ⇡￤`
        await conn.sendMessage(m.chat, { text: out }, { quoted: m })

        // ─────── رسالة 2 منفصلة — الأسماء المطابقة ───────
        let second = `🍃 *القروبات اللي فيها "${term}" (${matched.length}):*\n\n`
        for (const g of matched) {
            second += `• ${g.subject}\n  👥 ${g.participants?.length || '?'} عضو\n`
        }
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