// plugins/روابط_سينا.js
// ✧ .روابط_سينا → قروبات سينا
// ✧ .هات روابط → صحيفة + تلاميذ + كل قروبات رايتون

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

// ─────────── تطبيع الاسم — مزخرف + عربي + انجليزي ───────────
const unfancy = (s) => {
    let out = ''
    for (const ch of String(s || '')) {
        const cp = ch.codePointAt(0)
        if (cp >= 0x1D400 && cp <= 0x1D7FF) {
            const norm = ch.normalize('NFKD').replace(/[^A-Za-z]/g, '')
            out += norm || ch
            continue
        }
        out += ch
    }
    return out
}
const norm = (s) => unfancy(s)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[ـً-ْٰـ]/g, '')
    .replace(/ک/g, 'ك')
    .replace(/ی/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ')
    .trim()

const isSinaGroup = (name) => {
    const n = norm(name)
    if (n.includes('sina')) return true
    if (n.includes('سينا')) return true
    if (n.includes('n.m.r')) return true
    if (n.includes('nmr')) return true
    if (String(name || '').includes('𝑺') || String(name || '').includes('𝒊')) return true
    return false
}

// ✦ رايتون — انجليزي أو عربي أو مزخرف
const isRaitonGroup = (name) => {
    const n = norm(name)
    if (n.includes('raiton')) return true
    if (n.includes('رايتون')) return true
    if (n.includes('رايتون')) return true
    if (String(name || '').includes('𝑹') || String(name || '').includes('𝑹𝒂')) return true
    return false
}

const getLink = async (conn, g) => {
    if (!g) return ''
    try {
        const code = await conn.groupInviteCode(g.id)
        return `https://chat.whatsapp.com/${code}`
    } catch { return '' }
}

// الأقواس بعيدة شوي: 〔  الرابط  〕
const box = (link) => link ? `〔  ${link}  〕` : `〔  〕`
const line = `⎔⋅• ━ ╼╃ ⌬〔🌗〕⌬ ╄╾ ━ •⋅⎔`

// ─────────── المنطق ───────────
const runLogic = async (m, conn, parsedCommand, parsedText) => {
    // فك الأمر — يقبل .هات روابط بمسافة، و .هات_روابط، و .روابط_سينا
    const raw = (m.text || '').trim().replace(/^\.\s*/, '').toLowerCase()
    const rawParts = raw.split(/\s+/)

    let mode = null
    if (parsedCommand) {
        const c = String(parsedCommand).toLowerCase()
        if (c === 'روابط_سينا' || c === 'روابط') mode = 'sina'
        if (c === 'هات_روابط' || c === 'هات' || c === 'جيب') mode = 'raiton'
    }
    if (!mode) {
        if (rawParts[0] === 'روابط_سينا') mode = 'sina'
        else if (rawParts[0] === 'هات_روابط') mode = 'raiton'
        else if ((rawParts[0] === 'هات' || rawParts[0] === 'جيب') && rawParts[1] === 'روابط') mode = 'raiton'
        else if (rawParts[0] === 'روابط' && rawParts[1] === 'سينا') mode = 'sina'
        else if (rawParts[0] === 'روابط') mode = 'sina'
        else return false
    }

    if (isDevMode() && !isROwnerNum(m, conn)) return true
    if (!isROwnerNum(m, conn)) return true

    const allGroups = await conn.groupFetchAllParticipating().catch(() => ({}))
    const list = Object.values(allGroups || {})

    // ═══════════════════════════════════════
    // ✦ وضع سينا
    // ═══════════════════════════════════════
    if (mode === 'sina') {
        await conn.sendMessage(m.chat, { text: `⏳ جاري جلب روابط سينا...` }, { quoted: m })
        const sinaGroups = list.filter(g => isSinaGroup(g.subject))
        const findBy = (fn) => sinaGroups.find(g => fn(norm(g.subject)))

        const gAsasi = findBy(n => (n.includes('n.m.r') || n.includes('nmr')) || (n.includes('sina') && !n.includes('ads') && !n.includes('admin') && !n.includes('work') && !n.includes('اعلان') && !n.includes('ادمن') && !n.includes('وورك') && !n.includes('ورك')))
        const gAds = findBy(n => n.includes('ads') || n.includes('اعلان'))
        const gAdmin = findBy(n => n.includes('admin') || n.includes('ادمن'))
        const gWork = findBy(n => n.includes('work') || n.includes('وورك') || n.includes('ورك'))
        const gIstaqbal = findBy(n => n.includes('استقبال'))
        const gIstimarat = findBy(n => n.includes('استمار'))
        const gSahifa = findBy(n => n.includes('صحيف'))
        const gDuq = findBy(n => n.includes('تلاميذ') && n.includes('دوق'))
        const gMalik = findBy(n => n.includes('تلاميذ') && (n.includes('ملك') || n.includes('ملک')))
        const gImbrator = findBy(n => n.includes('تلاميذ') && (n.includes('امبراطور') || n.includes('امبراطو')))

        const links = {
            asasi: await getLink(conn, gAsasi),
            ads: await getLink(conn, gAds),
            admin: await getLink(conn, gAdmin),
            work: await getLink(conn, gWork),
            istaqbal: await getLink(conn, gIstaqbal),
            istimarat: await getLink(conn, gIstimarat),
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

❉￤${box(links.istaqbal || links.admin)}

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
￤⇡ ˹ 𝐴𝐷𝑀𝐼𝑁𝑆 ◜🌗◞ 𝑴𝑶𝑶𝑵 ⇡￤

🍃 *كل قروبات سينا (${sinaGroups.length}):*
${sinaGroups.map(g => `• ${g.subject}`).join('\n') || 'ما فيه'}`

        await conn.sendMessage(m.chat, { text: out }, { quoted: m })
        return true
    }

    // ═══════════════════════════════════════
    // ✦ وضع هات روابط — صحيفة + تلاميذ + رايتون
    // ═══════════════════════════════════════
    if (mode === 'raiton') {
        await conn.sendMessage(m.chat, { text: `⏳ جاري جلب روابط صحيفة + تلاميذ + رايتون...` }, { quoted: m })

        const sahifaGroups = list.filter(g => norm(g.subject).includes('صحيف'))
        const talamizGroups = list.filter(g => norm(g.subject).includes('تلاميذ'))
        const raitonGroups = list.filter(g => isRaitonGroup(g.subject))

        // صحيفة — أول واحد
        const gSahifa = sahifaGroups[0]
        const linkSahifa = await getLink(conn, gSahifa)

        // تلاميذ — نفرقهم
        const gDuq = talamizGroups.find(g => norm(g.subject).includes('دوق'))
        const gMalik = talamizGroups.find(g => norm(g.subject).includes('ملك') || norm(g.subject).includes('ملک'))
        const gImbrator = talamizGroups.find(g => norm(g.subject).includes('امبراطور') || norm(g.subject).includes('امبراطو'))

        let raitonText = ''
        for (const g of raitonGroups) {
            const link = await getLink(conn, g)
            raitonText += `\n❈│${g.subject}\n\n❉￤${box(link)}\n`
        }
        if (!raitonText) raitonText = `\n❌ ما لقيت أي قروب اسمه رايتون — تأكد البوت داخل القروب\n`

        const out = `${line}

┇هـــنا تجـــد كـــل الـــࢪوابـــط المهـــمـــة للنـــقـــابـــة و الممـــلكـــة 雪┇
${line}

❈│صحيـــفة نـيـموريا ⟨🏰⟩

❉￤${box(linkSahifa)}

❈│تلاميـــذ الدوق ⟨💎⟩

❉￤${box(await getLink(conn, gDuq))}

❈│تلاميـــذ الــمــلــک ⟨🏮⟩

❉￤${box(await getLink(conn, gMalik))}

❈│تلاميـــذ الامـبـࢪاطــوࢪ ⟨🎯⟩

❉￤${box(await getLink(conn, gImbrator))}

${line}
🍃 *قروبات رايتون (${raitonGroups.length}):*
${raitonText}
${line}
￤⇡ ˹ 𝐴𝐷𝑀𝐼𝑁𝑆 ◜🌗◞ 𝑴𝑶𝑶𝑵 ⇡￤`

        await conn.sendMessage(m.chat, { text: out }, { quoted: m })
        return true
    }
    return false
}

const handler = async (m, { conn, command, text }) => {
    await runLogic(m, conn, command, text)
}

handler.help = ['روابط_سينا', 'هات روابط']
handler.tags = ['الاداره']
handler.command = /^(روابط_سينا|روابط|هات_روابط|هات|جيب)$/i
export default handler