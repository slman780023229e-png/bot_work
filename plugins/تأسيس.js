// plugins/تاسيس.js
// ✧ 𝐄𝐕𝐄𝐑𝐍𝐈𝐆𝐇𝐓 𝐁𝐎𝐓 - تأسيس مجموعة 👑

// ═══════ عدّل هنا بس ═══════
const MY_NUMBERS = ['9677xxxxxxxx'] // رقمك بصيغة دولية بدون +
const MY_LIDS = [] // الـ LID حقك إذا تعرفه، مثال: '123456789012345'
// ═══════════════════════════

const box = (icon, lines) => {
    let body = lines.map(l => `*┃* ${l}`).join('\n')
    return `*◇❐ ═━╾ ${icon} ╼━═ ❐◇*\n${body}\n*◇❐ ═━╾ ${icon} ╼━═ ❐◇*`
}

const getOwners = () => {
    let list = [...MY_NUMBERS]
    try {
        for (let v of (global.owner || [])) {
            let num = String(Array.isArray(v) ? v[0] : v).replace(/[^0-9]/g, '')
            if (num && !list.includes(num)) list.push(num)
        }
    } catch {}
    return list
}

const toRealJid = async (conn, jid, chat) => {
    let user = String(jid || '')
    try {
        if (user.endsWith('@lid') && conn.convertLidToRealJid) {
            let real = String(await conn.convertLidToRealJid(user, chat))
            if (real.endsWith('@s.whatsapp.net')) return real
        }
    } catch {}
    return user
}

const isMe = async (conn, raw, chat) => {
    let rawId = String(raw || '').split('@')[0].replace(/[^0-9]/g, '')
    if (MY_LIDS.includes(rawId)) return { yes: true, user: String(raw), number: rawId }

    let user = await toRealJid(conn, raw, chat)
    let number = user.split('@')[0].replace(/[^0-9]/g, '')
    return { yes: getOwners().includes(number), user, number }
}

const tryPromote = async (conn, groupId, candidates) => {
    for (let user of [...new Set(candidates.filter(Boolean))]) {
        try {
            let res = await conn.groupParticipantsUpdate(groupId, [user], 'promote')
            let status = res?.[0]?.status
            if (!status || status == 200) return user
        } catch {}
    }
    return null
}

const registerListener = (conn) => {
    if (!conn?.ev || conn._taseesListener) return
    conn._taseesListener = true

    conn.ev.on('group-participants.update', async (anu) => {
        try {
            if (anu.action !== 'add') return

            for (let p of (anu.participants || [])) {
                let raw = typeof p === 'string' ? p : (p.phoneNumber || p.id || p.jid || '')
                if (!raw) continue

                let me = await isMe(conn, raw, anu.id)
                if (!me.yes) continue

                // محاولة الرفع بالصيغتين: الرقم الحقيقي والـ LID
                let promoted = await tryPromote(conn, anu.id, [me.user, raw])
                if (!promoted) continue

                await conn.sendMessage(anu.id, {
                    text: box('👑', [
                        `👑 ╎ تم رفع المطور مشرف`,
                        `👤 ╎ @${me.number}`,
                        `✨ ╎ أهلاً بك في مجموعتك.`
                    ]),
                    mentions: [promoted]
                }).catch(() => {})
            }
        } catch (e) {
            console.error('TASEES PROMOTE ERROR:', e)
        }
    })
}

const handler = async (m, { conn, text, isOwner }) => {
    registerListener(conn)

    const react = async (emoji) => {
        try {
            if (m.react) await m.react(emoji)
            else await conn.sendMessage(m.chat, { react: { text: emoji, key: m.key } })
        } catch {}
    }

    let meCheck = await isMe(conn, m.sender, m.chat)
    if (!isOwner && !meCheck.yes) {
        await react('🚫')
        return m.reply(box('🚫', [`🚫 ╎ الأمر ده للمطور فقط.`]))
    }

    if (!text?.trim()) {
        await react('⚠️')
        return m.reply(box('⚠️', [
            `⚠️ ╎ اكتب اسم المجموعة.`,
            `📌 ╎ مثال: .تأسيس 𝐄𝐕𝐄𝐑𝐍𝐈𝐆𝐇𝐓`,
            `📌 ╎ مع وصف: .تأسيس الاسم | الوصف`
        ]))
    }

    // فصل الاسم عن الوصف إذا كتبت |
    let [rawName, ...descParts] = text.split('|')
    let groupName = rawName.trim().slice(0, 100)
    let groupDesc = descParts.join('|').trim()

    try {
        await react('⏳')

        let me = meCheck.user
        let isReal = me.endsWith('@s.whatsapp.net')
        let group = null
        let addedYou = false

        if (isReal) {
            try {
                group = await conn.groupCreate(groupName, [me])
                addedYou = true
            } catch (e) {
                console.error('CREATE WITH OWNER ERROR:', e?.message || e)
            }
        }

        if (!group) group = await conn.groupCreate(groupName, [])

        if (!addedYou && isReal) {
            try {
                let res = await conn.groupParticipantsUpdate(group.id, [me], 'add')
                addedYou = !res?.[0]?.status || res[0].status == 200
            } catch {}
        }

        let promoted = addedYou
            ? await tryPromote(conn, group.id, [me, m.sender])
            : null

        if (groupDesc) {
            await conn.groupUpdateDescription(group.id, groupDesc).catch(() => {})
        }

        // جلب الرابط مع إعادة محاولة
        let link = null
        for (let i = 0; i < 3 && !link; i++) {
            try {
                let code = await conn.groupInviteCode(group.id)
                if (code) link = `https://chat.whatsapp.com/${code}`
            } catch {
                await new Promise(r => setTimeout(r, 1500))
            }
        }

        // حفظ المجموعة في قاعدة البيانات إذا موجودة
        try {
            global.db.data.taseesGroups ||= {}
            global.db.data.taseesGroups[group.id] = {
                name: groupName,
                link,
                owner: me,
                createdAt: Date.now()
            }
        } catch {}

        await react('👑')

        await conn.sendMessage(m.chat, {
            text: box('👑', [
                `👑 ╎ تم تأسيس المجموعة`,
                `🏷️ ╎ الاسم: ${groupName}`,
                link ? `🔗 ╎ الرابط: ${link}` : `🔗 ╎ تعذّر جلب الرابط، جرّب .رابط داخل المجموعة`,
                promoted
                    ? `✨ ╎ تمت إضافتك ورفعك مشرف.`
                    : `✨ ╎ ادخل من الرابط وبيتم رفعك مشرف تلقائي.`
            ]),
            mentions: [m.sender]
        }, { quoted: m })

    } catch (e) {
        console.error('TASEES ERROR:', e)
        await react('❌')
        return m.reply(box('❌', [
            `❌ ╎ فشل تأسيس المجموعة.`,
            `⚠️ ╎ السبب: ${e?.message || e}`
        ]))
    }
}

handler.all = async function (m, { conn } = {}) {
    registerListener(conn || this)
}

handler.help = ['تأسيس']
handler.tags = ['owner']
handler.section = handler.section || handler.tags?.[0] || 'owner'
handler.category = handler.category || handler.section
handler.owner = true
handler.command = /^(تأسيس|تاسيس|انشاء|إنشاء|create|creategroup)$/i

export default handler