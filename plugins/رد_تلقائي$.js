// plugins/مانع_خاص.js
// ✧ 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓 - رد تلقائي للخاص ✧

const pendingChats = new Map() // نخزن وقت آخر رسالة لكل شخص

const listener = async function (m, { conn, isOwner }) {
    try {
        const chatId = m.chat || ""
        const isPrivate = chatId.endsWith("@s.whatsapp.net")
        if (!isPrivate) return // نشتغل على الخاص فقط
        if (m.fromMe) return // نتجاهل رسائل البوت نفسه
        if (isOwner) return // نتجاهل المالك
        
        const sender = m.sender
        const now = Date.now()
        
        // ═══ 1 | لو الرسالة أمر خاص بالبوت ═══
        const text = (m.text || m.body || "").trim()
        const prefix = "." // غيره حسب بادئة بوتك
        if (text.startsWith(prefix + "رد_تلقائي")) {
            let arg = text.replace(/.*رد_تلقائي\s*/i, "").trim().toLowerCase()
            if (!global.db.data.users[sender]) global.db.data.users[sender] = {}
            let user = global.db.data.users[sender]
            
            if (arg === "تفعيل" || arg === "on") {
                user.autoReply = true
                if (global.db.write) await global.db.write()
                return conn.sendMessage(chatId, { text: '✅ تم تفعيل الرد التلقائي للخاص' }, { quoted: m })
            }
            if (arg === "تعطيل" || arg === "off") {
                user.autoReply = false
                if (global.db.write) await global.db.write()
                return conn.sendMessage(chatId, { text: '❌ تم تعطيل الرد التلقائي للخاص' }, { quoted: m })
            }
            return conn.sendMessage(chatId, { text: `• ${prefix}رد_تلقائي تفعيل\n• ${prefix}رد_تلقائي تعطيل` }, { quoted: m })
        }

        // ═══ 2 | المستمع الرئيسي ═══
        let userData = global.db?.data?.users?.[sender]
        if (!userData?.autoReply) return // لو ما فعل الرد التلقائي

        // نحفظ وقت آخر رسالة
        pendingChats.set(sender, now)
        
        // ننتظر دقيقة ونشوف هل رديت ولا لا
        setTimeout(async () => {
            try {
                const lastTime = pendingChats.get(sender)
                if (!lastTime || lastTime !== now) return // لو رديت خلال الدقيقة، نلغي
                
                // نتأكد إنك ما رديت
                const chat = await conn.chats.get(chatId)
                const lastMsgFromMe = chat?.messages?.findLast(msg => msg.key.fromMe)
                
                if (!lastMsgFromMe || lastMsgFromMe.messageTimestamp < Math.floor(now / 1000)) {
                    await conn.sendMessage(chatId, { 
                        text: `⏳ هذا الشخص مشغول حاليًا\nسيتم الرد عليك لاحقًا` 
                    })
                    console.log(`[مانع_خاص] تم الرد التلقائي على ${sender}`)
                }
                
                pendingChats.delete(sender)
            } catch (e) {
                console.error("[مانع_خاص] خطأ في التايمر:", e)
            }
        }, 60000) // 60 ثانية = دقيقة

    } catch (e) {
        console.error("[مانع_خاص] خطأ عام:", e)
    }
}

let handler = async (m, { conn }) => { return }

handler.before = listener
handler.all = listener
handler.command = /^رد_تلقائي$/i
handler.private = true

export default handler