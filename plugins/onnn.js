// plugins/onnn.js

const pendingTimers = new Map()
const alreadyReplied = new Map()

// ═══ الأوامر ═══
let handler = async (m, { conn, command }) => {
  if (command === "onnn") {
    if (!global.db.data.settings) global.db.data.settings = {}
    global.db.data.settings["autoBusy"] = true
    return conn.sendMessage(m.chat, { text: "✅ تم تشغيل مانع الخاص\nالحين لو احد راسلك خاص ومرت دقيقة وما رديت، برد عليه انك مشغول" }, { quoted: m })
  }

  if (command === "offf") {
    if (!global.db.data.settings) global.db.data.settings = {}
    global.db.data.settings["autoBusy"] = false
    return conn.sendMessage(m.chat, { text: "❌ تم تعطيل مانع الخاص" }, { quoted: m })
  }
}
handler.help = ['onnn', 'offf']
handler.tags = ['owner']
handler.command = /^(onnn|offf)$/i

// ═══ المستمع ═══
handler.all = async (m, { conn }) => {
  try {
    if (m.isBaileys && !m.fromMe) return
    if (!m.message) return
    if (m.isGroup) return
    if (m.chat === "status@broadcast") return

    let chat = m.chat
    let text = String(m.text || m.body || "").trim()
    if (!text) return
    if (text.includes("انا مشغول")) return
    if (text.toLowerCase().includes("onnn") || text.toLowerCase().includes("offf")) return

    let isActive = global.db.data.settings?.["autoBusy"]
    if (!isActive) return
    if (pendingTimers.has(chat)) return

    let lastReply = alreadyReplied.get(chat) || 0
    if (Date.now() - lastReply < 10 * 60 * 1000) return

    let timer = setTimeout(async () => {
      pendingTimers.delete(chat)
      await conn.sendMessage(chat, { text: "انا مشغول عندما اتوفر سوف ارد عليك لاحقا 🙏" })
      alreadyReplied.set(chat, Date.now())
    }, 60 * 1000)
    pendingTimers.set(chat, timer)

  } catch (e) { console.log("antiPrivate all error:", e) }
}

export default handler