// plugins/تاسيس.js
// ✧ 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓 - تأسيس مجموعة 👑

const MY_NUMBER = '967780023229' // ← غيره وحط رقمك هنا بدون +

const box = (icon, lines) => {
    let body = lines.map(l => `*┃* ${l}`).join('\n')
    return `*◇❐ ═━╾ ${icon} ╼━═ ❐◇*\n${body}\n*◇❐ ═━╾ ${icon} ╼━═ ❐◇*`
}

const getNumber = (jid) => String(jid || '').split('@')[0].replace(/[^0-9]/g, '')

let handler = async (m, { conn, text, isOwner }) => {
    // تحقق انك انت المالك - من الرقم او من isOwner حق index.js
    let senderNum = getNumber(m.sender)
    let isMe = isOwner || senderNum === MY_NUMBER

    if (!isMe) {
        if (m.react) await m.react('🚫').catch(() => {})
        return m.reply(box('🚫', [`🚫 ╎ الأمر ده للمطور فقط.`]))
    }

    if (!text?.trim()) {
        return m.reply(box('⚠️', [
            `⚠️ ╎ اكتب اسم المجموعة.`,
            `📌 ╎ مثال: .تأسيس 𝐄𝐕𝐄𝐑𝐍𝐈𝐆𝐇𝐓`,
            `📌 ╎ مع وصف: .تأسيس الاسم | الوصف`
        ]))
    }

    let [rawName, ...descParts] = text.split('|')
    let groupName = rawName.trim().slice(0, 100)
    let groupDesc = descParts.join('|').trim()

    if (!groupName) return m.reply('❌ اكتب اسم المجموعة')

    try {
        if (m.react) await m.react('⏳').catch(() => {})

        // نجيب JID حقك الحقيقي
        let myJid = MY_NUMBER + '@s.whatsapp.net'
        let botJid = conn.user?.id || conn.user?.jid || ''
        let botNum = getNumber(botJid)

        // اذا رقمك هو رقم البوت نفسه، نسوي مجموعة بلا اعضاء اضافيين
        // اذا لا، نضيفك انت كمشارك
        let participants = []
        if (MY_NUMBER !== botNum) participants = [myJid]

        // واتساب ما يقبل مجموعة فاضية، لازم عضو واحد على الاقل
        // عشان كذا اذا انت هو البوت، نضيف رقمك انت كعضو وهمي وبعدين نحذفه
        // الحل الافضل: نسويها فيك انت
        let group
        try {
            group = await conn.groupCreate(groupName, participants)
        } catch (e) {
            // لو فشل لان المشاركين فاضيين، نجرب نضيف البوت نفسه
            group = await conn.groupCreate(groupName, [botJid])
        }

        // نضيفك اذا ما انضفت
        let addedYou = participants.length > 0
        if (!addedYou && MY_NUMBER !== botNum) {
            try {
                let res = await conn.groupParticipantsUpdate(group.id, [myJid], 'add')
                addedYou = !res?.[0]?.status || res[0].status == 200
            } catch {}
        }

        // نرفعك مشرف
        let promoted = false
        if (addedYou) {
            try {
                let res = await conn.groupParticipantsUpdate(group.id, [myJid], 'promote')
                promoted = !res?.[0]?.status || res[0].status == 200
            } catch {}
        }

        if (groupDesc) {
            await conn.groupUpdateDescription(group.id, groupDesc).catch(() => {})
        }

        // جلب الرابط
        let link = null
        for (let i = 0; i < 3 && !link; i++) {
            try {
                let code = await conn.groupInviteCode(group.id)
                if (code) link = `https://chat.whatsapp.com/${code}`
            } catch {
                await new Promise(r => setTimeout(r, 1200))
            }
        }

        if (m.react) await m.react('👑').catch(() => {})

        await conn.sendMessage(m.chat, {
            text: box('👑', [
                `👑 ╎ تم تأسيس المجموعة`,
                `🏷️ ╎ الاسم: ${groupName}`,
                link ? `🔗 ╎ الرابط: ${link}` : `🔗 ╎ تعذر جلب الرابط، اكتب .رابط داخل المجموعة`,
                promoted ? `✨ ╎ تمت إضافتك ورفعك مشرف.` : `✨ ╎ ادخل من الرابط.`
            ]),
            mentions: [m.sender]
        }, { quoted: m })

    } catch (e) {
        console.error('TASEES ERROR:', e)
        if (m.react) await m.react('❌').catch(() => {})
        return m.reply(box('❌', [
            `❌ ╎ فشل تأسيس المجموعة.`,
            `⚠️ ╎ السبب: ${e?.message || e}`
        ]))
    }
}

handler.help = ['تأسيس']
handler.tags = ['owner']
handler.command = /^(تأسيس|تاسيس|انشاء|إنشاء|create|creategroup)$/i

export default handler