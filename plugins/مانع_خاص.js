// plugins/مانع_خاص.js
// ✧ 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓 - مانع خاص / رد تلقائي مشغول ✧

const pendingTimers = new Map() // chatId -> timeout
const lastOwnerReply = new Map() // chatId -> timestamp
const alreadyReplied = new Map() // chatId -> timestamp اخر رد تلقائي عشان ما يسبم

const listener = async function (m, { conn, isROwner, usedPrefix }) {
    try {
        const chatId = m.chat || ""
        // خاص فقط - مو جروب
        const isPrivate = chatId.endsWith("@s.whatsapp.net")
        if (!isPrivate) return
        if (!m.message && !m.mtype) return

        const sender = m.sender
        const senderNumber = sender.split("@")[0]
        const text = (m.text || m.body || "").trim()
        const prefix = usedPrefix || "."

        const botJid = conn.user.jid
        const botNumber = botJid.split(":")[0].split("@")[0]
        const isBot = sender === botJid || senderNumber === botNumber

        // لو البوت نفسه ارسل، اعتبره رد من المالك والغي المؤقت
        // عشان لو انت رديت من البوت نفسه
        if (isBot) {
            lastOwnerReply.set(chatId, Date.now())
            if (pendingTimers.has(chatId)) {
                clearTimeout(pendingTimers.get(chatId))
                pendingTimers.delete(chatId)
                console.log(`[مانع_خاص] ✅ المالك رد في ${chatId} - تم الغاء المؤقت`)
            }
            return
        }

        // ═══ 1 | الأوامر ═══
        const isCmd = text.startsWith(prefix + "مانع_خاص") || text.startsWith(prefix + "مانع-خاص") || text === "مانع_خاص" || text === "مانع-خاص"

        if (isCmd) {
            // الاوامر للمالك فقط
            if (!isROwner) return

            if (!global.db.data.settings) global.db.data.settings = {}
            if (!global.db.data.settings[botJid]) global.db.data.settings[botJid] = {}
            let setting = global.db.data.settings[botJid]
            let arg = text.replace(/.*مانع[_-]خاص\s*/i, "").trim().toLowerCase()

            if (arg === "تفعيل" || arg === "on" || arg === "تشغيل") {
                setting.autoBusy = true
                if (global.db.write) await global.db.write()
                console.log(`[مانع_خاص] ✅ تم التفعيل`)
                return conn.sendMessage(chatId, { text: '✅ تم تفعيل مانع الخاص\nلو اي واحد راسلك خاص ومرت دقيقة وما رديت، البوت بيرد عليه انك مشغول' }, { quoted: m })
            }
            if (arg === "تعطيل" || arg === "off" || arg === "ايقاف") {
                setting.autoBusy = false
                if (global.db.write) await global.db.write()
                return conn.sendMessage(chatId, { text: '❌ تم تعطيل مانع الخاص.' }, { quoted: m })
            }
            if (arg === "حالة" || arg === "فحص") {
                return conn.sendMessage(chatId, { text: `الحالة: ${setting.autoBusy ? "مفعّل ✅" : "معطّل ❌"}` }, { quoted: m })
            }
            return conn.sendMessage(chatId, { text: `• ${prefix}مانع_خاص تفعيل\n• ${prefix}مانع_خاص تعطيل\n• ${prefix}مانع_خاص حالة` }, { quoted: m })
        }

        // ═══ 2 | المستمع ═══
        console.log(`[مانع_خاص] رسالة خاص | نوع: ${m.mtype} | من: ${senderNumber} | نص: ${text.slice(0, 30)}`)

        let setting = global.db?.data?.settings?.[botJid]
        console.log(`[مانع_خاص] هل المانع مفعّل؟ ${setting?.autoBusy}`)
        if (!setting?.autoBusy) return

        // لو المالك هو اللي يراسل، هذا يعتبر رد - الغي المؤقت
        if (isROwner) {
            lastOwnerReply.set(chatId, Date.now())
            if (pendingTimers.has(chatId)) {
                clearTimeout(pendingTimers.get(chatId))
                pendingTimers.delete(chatId)
                console.log(`[مانع_خاص] المالك رد - تم الغاء المؤقت لـ ${senderNumber}`)
            }
            return
        }

        // تجاهل رسائل الحالة والستوري
        if (chatId === "status@broadcast") return
        // تجاهل لو الشخص هو المالك نفسه
        if (senderNumber === conn.user.jid.split("@")[0]) return

        // لو فيه مؤقت شغال لهذا الشخص، لا تسوي واحد ثاني
        if (pendingTimers.has(chatId)) {
            console.log(`[مانع_خاص] فيه مؤقت شغال اصلاً لـ ${senderNumber} - تخطي`)
            return
        }

        // منع السبام: لو رديت عليه قبل اقل من 10 دقايق، لا ترد مرة ثانية
        const lastReply = alreadyReplied.get(chatId) || 0
        if (Date.now() - lastReply < 10 * 60 * 1000) {
            console.log(`[مانع_خاص] رديت عليه قبل شوي - تخطي عشان ما نسبم`)
            return
        }

        const msgTime = Date.now()
        console.log(`[مانع_خاص] ⏳ بدأ العد 60 ثانية لـ ${senderNumber}`)

        const timer = setTimeout(async () => {
            try {
                pendingTimers.delete(chatId)

                // هل المالك رد خلال الدقيقة؟
                const lastReplyTime = lastOwnerReply.get(chatId) || 0
                if (lastReplyTime > msgTime) {
                    console.log(`[مانع_خاص] المالك رد خلال الدقيقة - ما بنرسل شي لـ ${senderNumber}`)
                    return
                }

                // ارسل رسالة المشغول
                await conn.sendMessage(chatId, { text: `انا مشغول عندما اتوفر سوف ارد عليك لاحقا 🙏` })
                alreadyReplied.set(chatId, Date.now())
                console.log(`[مانع_خاص] ✅ تم ارسال رسالة مشغول لـ ${senderNumber}`)

            } catch (e) {
                console.log(`[مانع_خاص] ❌ فشل ارسال رسالة مشغول: ${e.message}`)
            }
        }, 60 * 1000) // دقيقة كاملة

        pendingTimers.set(chatId, timer)

    } catch (e) {
        console.error("[مانع_خاص] خطأ عام:", e)
    }
}

let handler = async (m, { conn, usedPrefix }) => { return }

handler.before = listener
handler.all = listener
handler.command = /^(مانع_خاص|مانع-خاص)$/i
handler.group = false
handler.botAdmin = false
handler.private = false // يشتغل في الخاص والاوامر

export default handler