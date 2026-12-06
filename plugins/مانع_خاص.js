// plugins/مانع_خاص.js
// ✧ ARTHUR BOT - مانع خاص - بنفس طريقة اكس او ✧

const pendingTimers = new Map()
const alreadyReplied = new Map()

// بدون أي إيموجي
const BUSY_MSG = "انا مشغول عندما اتوفر سوف ارد عليك لاحقا"

// ============================================
// ✦ الأوامر
// ============================================
let handler = async (m, { conn, usedPrefix }) => {
  try {
    let text = (m.text || m.body || "").trim().toLowerCase().replace(/^[.!/#]/, '')
    if (text === "مانع_خاص تفعيل" || text === "مانع-خاص تفعيل" || text === "مانع خاص تفعيل") {
      if (!global.db.data.settings) global.db.data.settings = {}
      global.db.data.settings["autoBusy"] = true
      if (global.db.save) await global.db.save()
      else if (global.db.write) await global.db.write()
      return m.reply("✅ تم تفعيل مانع الخاص\nبيرد الحين حتى عليك انت")
    }
    if (text === "مانع_خاص تعطيل" || text === "مانع-خاص تعطيل" || text === "مانع خاص تعطيل") {
      if (!global.db.data.settings) global.db.data.settings = {}
      global.db.data.settings["autoBusy"] = false
      if (global.db.save) await global.db.save()
      else if (global.db.write) await global.db.write()
      return m.reply("❌ تم تعطيل مانع الخاص")
    }
    if (text === "مانع_خاص حالة" || text === "مانع-خاص حالة" || text === "مانع خاص حالة") {
      let st = global.db.data.settings?.["autoBusy"]
      return m.reply(`الحالة: ${st ? "مفعّل ✅" : "معطّل ❌"}`)
    }
  } catch (e) { console.log("مانع_خاص handler error:", e) }
}
handler.help = ['مانع_خاص']
handler.tags = ['owner']
handler.command = /^(مانع_خاص|مانع-خاص|مانع خاص)$/i

// ============================================
// ✦ المستمع - نفس طريقة اكس او
// ============================================
handler.all = async (m, { conn }) => {
  try {
    if (m.isBaileys && !m.fromMe) return
    if (!m.message) return
    // شلنا منع المالك - الحين بيرد حتى على رسايلك انت

    let chat = m.chat
    if (!chat.endsWith("@s.whatsapp.net")) return
    if (chat === "status@broadcast") return

    // نفس سطر اكس او - يمسك رسائل نفسك
    let sender = m.sender || (m.fromMe ? (conn.user?.jid || conn.user?.id) : '')
    if (!sender) return
    let senderNumber = String(sender).split("@")[0].split(":")[0].replace(/\D/g, "")

    let text = String(m.text || m.body || "").trim()
    // لا ترد على رسالتك انت حق "انا مشغول" عشان ما يسوي لوب
    if (text.includes("انا مشغول")) return
    // لا ترد على الأوامر نفسها
    if (text.includes("مانع_خاص") || text.includes("مانع-خاص") || text.includes("مانع خاص")) return

    let isActive = global.db.data.settings?.["autoBusy"]
    if (!isActive) return

    if (pendingTimers.has(chat)) return
    let lastReply = alreadyReplied.get(chat) || 0
    if (Date.now() - lastReply < 10 * 60 * 1000) return

    console.log(`[مانع_خاص] ⏳ بدأ العد 60 ثانية لـ ${senderNumber}`)

    let timer = setTimeout(async () => {
      pendingTimers.delete(chat)
      await conn.sendMessage(chat, { text: BUSY_MSG })
      alreadyReplied.set(chat, Date.now())
      console.log(`[مانع_خاص] ✅ تم الارسال لـ ${senderNumber}`)
    }, 60 * 1000)
    pendingTimers.set(chat, timer)

  } catch (e) { console.log("مانع_خاص all error:", e) }
}

export default handler