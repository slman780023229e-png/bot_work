// plugins/مانع_جهات.js
// ✧ ARTHUR BOT - مانع جهات الاتصال

const listener = async function (m, { conn, isROwner, isAdmin, isBotAdmin, usedPrefix }) {
    try {
        // لا نعتمد على m.isGroup لأنه يجي undefined في بعض القوالب
        // نفحص هل الشات جروب من نهايته
        const chatId = m.chat || ""
        const isGroupChat = chatId.endsWith("@g.us") || m.isGroup === true
        if (!isGroupChat) return
        if (!m.message && !m.mtype) return

        const sender = m.sender || ''
        if (!sender) return
        const senderNumber = sender.split("@")[0]
        const text = (m.text || m.body || "").trim()
        const prefix = usedPrefix || "."

        // ═══ 1 | الأوامر ═══
        const isCmd = text.startsWith(prefix + "مانع_جهات") || text.startsWith(prefix + "مانع-جهات") || text === "مانع_جهات" || text === "مانع-جهات"

        if (isCmd) {
            if (!global.db.data.chats[chatId]) global.db.data.chats[chatId] = {}
            let chat = global.db.data.chats[chatId]
            let arg = text.replace(/.*مانع[_-]جهات\s*/i, "").trim().toLowerCase()

            if (arg === "تفعيل" || arg === "on" || arg === "تشغيل") {
                chat.antiContact = true
                if (typeof global.db.save === 'function') await global.db.save()
                console.log(`[مانع_جهات] ✅ تم التفعيل في ${chatId} | القيمة الحين: ${global.db.data.chats[chatId].antiContact}`)
                return conn.sendMessage(chatId, { text: '✅ تم تفعيل مانع جهات الاتصال\nجرب الحين ارسل جهة اتصال من رقم ثاني' }, { quoted: m })
            }
            if (arg === "تعطيل" || arg === "off" || arg === "ايقاف") {
                chat.antiContact = false
                if (typeof global.db.save === 'function') await global.db.save()
                return conn.sendMessage(chatId, { text: '❌ تم تعطيل مانع جهات الاتصال.' }, { quoted: m })
            }
            if (arg === "حالة" || arg === "فحص") {
                return conn.sendMessage(chatId, { text: `الحالة: ${chat.antiContact ? "مفعّل ✅" : "معطّل ❌"}\nالجروب: ${chatId}\nالبوت مشرف؟ ${isBotAdmin}` }, { quoted: m })
            }
            return conn.sendMessage(chatId, { text: `• ${prefix}مانع_جهات تفعيل\n• ${prefix}مانع_جهات تعطيل\n• ${prefix}مانع_جهات حالة` }, { quoted: m })
        }

        // ═══ 2 | المستمع ═══
        let chat = global.db?.data?.chats?.[chatId]
        if (!chat?.antiContact) return

        // فحص جهة الاتصال بكل الطرق الممكنة
        const msg = m.message || {}
        const isContact =
            m.mtype === "contactMessage" ||
            m.mtype === "contactsArrayMessage" ||
            !!msg.contactMessage ||
            !!msg.contactsArrayMessage ||
            !!msg.viewOnceMessage?.message?.contactMessage ||
            !!msg.viewOnceMessage?.message?.contactsArrayMessage ||
            !!msg.viewOnceMessageV2?.message?.contactMessage ||
            !!msg.ephemeralMessage?.message?.contactMessage ||
            JSON.stringify(msg).includes("contactMessage") ||
            JSON.stringify(msg).includes("contactsArrayMessage") ||
            JSON.stringify(msg).includes("displayName") && JSON.stringify(msg).includes("vcard")

        if (!isContact) return


        const botJid = conn.user?.jid || ''
        if (isROwner) return
        if (!isBotAdmin) {
            await conn.sendMessage(chatId, { text: '⚠️ مانع الجهات مفعّل، لكن البوت ليس مشرفًا ولا يستطيع حذف الرسائل أو طرد الأعضاء.' }, { quoted: m }).catch(() => {})
            return
        }
        try {
            const metadata = await conn.groupMetadata(chatId)
            const target = (metadata?.participants || []).find(p => {
                const jid = String(p.id || p.jid || '').replace(/:\d+@/, '@')
                return jid === sender || jid.split('@')[0] === sender.split('@')[0]
            })
            if (target?.admin) {
                await conn.sendMessage(chatId, { text: '⚠️ تم تجاهل جهة الاتصال لأن مرسلها مشرف في المجموعة.' }, { quoted: m }).catch(() => {})
                return
            }
        } catch (e) {
            console.error('[مانع_جهات] تعذر التحقق من صلاحيات المرسل:', e?.message || e)
            return
        }
        if (sender === botJid || sender === botJid.split(":")[0] + "@s.whatsapp.net") {
            console.log(`[مانع_جهات] المرسل هو البوت نفسه، تخطي`)
            return
        }

        // ⚠️ شلت فحص isBotAdmin - بنحاول نطرد غصب ولو فشل بنقولك ليش
        // 1 | حذف
        try {
            await conn.sendMessage(chatId, {
                delete: { remoteJid: chatId, fromMe: false, id: m.key?.id, participant: sender }
            })
            console.log(`[مانع_جهات] ✅ تم الحذف`)
        } catch (e) {
            console.log(`[مانع_جهات] ❌ فشل الحذف: ${e.message}`)
            try { if (m.key) await conn.sendMessage(chatId, { delete: m.key }) } catch {}
        }

        // 2 | طرد
        try {
            await conn.groupParticipantsUpdate(chatId, [sender], "remove")
            console.log(`[مانع_جهات] ✅ تم الطرد`)
            await conn.sendMessage(chatId, {
                text: `🚫 تم طرد @${senderNumber}\nالسبب: إرسال جهة اتصال`,
                mentions: [sender]
            })
        } catch (e) {
            console.log(`[مانع_جهات] ❌ فشل الطرد: ${e.message}`)
            // هنا بيقولك في الجروب ليش ما طرد - هذي اهم رسالة
            await conn.sendMessage(chatId, { text: `⚠️ اكتشفت جهة اتصال من @${senderNumber} بس ما قدرت اطرده\nالسبب: ${e.message}\n\nتأكد ان البوت مشرف في الجروب!`, mentions: [sender] })
        }

    } catch (e) {
        console.error("[مانع_جهات] خطأ عام:", e)
    }
}

let handler = async (m, { conn, usedPrefix }) => { return }

handler.before = listener
handler.command = /^(مانع_جهات|مانع-جهات)$/i
handler.group = false
handler.botAdmin = false

export default handler