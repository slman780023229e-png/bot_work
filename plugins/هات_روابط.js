// plugins/هات_روابط.js
// ✧ .هات_روابط — يجيب روابط كل القروبات ويرتبها في قالبها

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

// ─────────── تطبيع الاسم عشان المطابقة ───────────
const norm = (s) => String(s || '')
    .toLowerCase()
    .replace(/[ـً-ْٰـ]/g, '')
    .replace(/ک/g, 'ك')
    .replace(/ی/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ')
    .trim()

// ─────────── الخانات — كل خانة وش الكلمات اللي تدل عليها ───────────
const SLOTS = [
    { key: 'اساسي', label: 'ࢪابـــط الاســـاسي ⟨🀄⟩', match: (n) => n.includes('n.m.r') || n.includes('nmr') || n.includes('sina') || n.includes('سينا') && n.includes('🇵🇸') || n === 'sina' },
    { key: 'اعلانات', label: 'الأعـــلانـــات ⟨🎬⟩', match: (n) => n.includes('ads') || n.includes('اعلان') },
    { key: 'استقبال', label: 'الأستـــقبـــال ⟨📤⟩', match: (n) => n.includes('استقبال') || n.includes('استقبال') },
    { key: 'وورك', label: 'الـــووࢪك ⟨🗓️⟩', match: (n) => n.includes('work') || n.includes('وورك') || n.includes('ورك') },
    { key: 'استمارات', label: 'استمـــاࢪات ⟨🧾⟩', match: (n) => n.includes('استمار') || n.includes('استمارة') },
    { key: 'صحيفة', label: 'صحيـــفة نـيـموريا ⟨🏰⟩', match: (n) => n.includes('صحيف') },
    { key: 'دوق', label: 'تلاميـــذ الدوق ⟨💎⟩', match: (n) => n.includes('تلاميذ') && n.includes('دوق') },
    { key: 'ملك', label: 'تلاميـــذ الــمــلــک ⟨🏮⟩', match: (n) => n.includes('تلاميذ') && (n.includes('ملك') || n.includes('ملک')) },
    { key: 'امبراطور', label: 'تلاميـــذ الامـبـࢪاطــوࢪ ⟨🎯⟩', match: (n) => n.includes('تلاميذ') && (n.includes('امبراطور') || n.includes('امبراطو')) },
    // احتياط — قروب الأدمن لو ما لقى استقبال
    { key: 'ادمن', label: 'الأدمن ⟨👑⟩', match: (n) => n.includes('admin'), hidden: true },
]

// ─────────── المنطق ───────────
const runLogic = async (m, conn, parsedCommand, parsedText) => {
    let command = parsedCommand ? String(parsedCommand).toLowerCase().trim() : null

    if (!command) {
        const raw = (m.text || '').trim().replace(/^\.\s*/, '')
        const first = raw.split(/\s+/)[0]?.toLowerCase() || ''
        if (first === 'هات_روابط' || first === 'هات_روابط' || first === 'هات' || first === 'جيب' || first === 'روابط') {
            // .هات روابط → هات + روابط
            if (first === 'هات' || first === 'جيب') {
                const second = raw.split(/\s+/)[1]?.toLowerCase() || ''
                if (second !== 'روابط' && second !== 'روابط') return false
            }
            command = 'هات_روابط'
        } else return false
    }

    if (command !== 'هات_روابط' && command !== 'هات' && command !== 'جيب' && command !== 'روابط') return false

    // وضع المطورين شغال ومو مطور → صامت
    if (isDevMode() && !isROwnerNum(m, conn)) return true
    if (!isROwnerNum(m, conn)) return true

    await conn.sendMessage(m.chat, { text: `⏳ جاري جلب الروابط...` }, { quoted: m })

    try {
        const allGroups = await conn.groupFetchAllParticipating()
        const list = Object.values(allGroups || {})

        // جيب رابط كل خانة
        const links = {}
        for (const slot of SLOTS) {
            const g = list.find(x => slot.match(norm(x.subject || '')))
            if (!g) { links[slot.key] = ''; continue }
            try {
                const code = await conn.groupInviteCode(g.id)
                links[slot.key] = `https://chat.whatsapp.com/${code}`
            } catch {
                links[slot.key] = ''
            }
        }

        // إذا الاستقبال فاضي، حط فيه الأدمن كبديل
        if (!links['استقبال'] && links['ادمن']) links['استقبال'] = links['ادمن']
        // إذا الأساسي فاضي، دور على أي قروب سينا
        if (!links['اساسي']) {
            const g = list.find(x => norm(x.subject || '').includes('sina') || norm(x.subject || '').includes('سينا'))
            if (g) {
                try { const code = await conn.groupInviteCode(g.id); links['اساسي'] = `https://chat.whatsapp.com/${code}` } catch {}
            }
        }

        const box = (link) => link ? link : '〔 〕'
        const line = `⎔⋅• ━ ╼╃ ⌬〔🌗〕⌬ ╄╾ ━ •⋅⎔`

        const out = `${line}

┇هـــنا تجـــد كـــل الـــࢪوابـــط المهـــمـــة للنـــقـــابـــة و الممـــلكـــة 雪┇
${line}

❈│${SLOTS[0].label}

❉〔${links['اساسي'] || ' '}〕

❈│${SLOTS[1].label}

❉￤〔${links['اعلانات'] || ' '}〕

❈│${SLOTS[2].label}

❉￤〔${links['استقبال'] || ' '}〕

❈│${SLOTS[3].label}

❉￤〔${links['وورك'] || ' '}〕

❈│${SLOTS[4].label}

❉￤〔${links['استمارات'] || '  '}〕

❈│${SLOTS[5].label}

❉￤〔${links['صحيفة'] || ' '}〕

❈│${SLOTS[6].label}

❉￤〔${links['دوق'] || ' '}〕

❈│${SLOTS[7].label}

❉￤〔${links['ملك'] || ' '}〕

❈│${SLOTS[8].label}

❉￤〔${links['امبراطور'] || ' '}〕

${line}
￤⇡ ˹ 𝐴𝐷𝑀𝐼𝑁𝑆 ◜🌗◞ 𝑴𝑶𝑶𝑵 ⇡￤`

        await conn.sendMessage(m.chat, { text: out }, { quoted: m })
        return true

    } catch (e) {
        await conn.sendMessage(m.chat, { text: `❌ خطأ: ${e?.message || e}` }, { quoted: m })
        return true
    }
}

const handler = async (m, { conn, command, text }) => {
    await runLogic(m, conn, command, text)
}

handler.help = ['هات_روابط']
handler.tags = ['الاداره']
handler.command = /^(هات_روابط|هات|جيب|روابط)$/i
export default handler