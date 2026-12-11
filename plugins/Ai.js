// plugins/ai.js
// ✧ 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓 - ذكاء اصطناعي مشفر + محادثة مثل إنسان

import axios from 'axios'
import { GEMINI_KEYS_ENCODED, SECRET_PASS, GROQ_KEYS } from '../Ai/API.js'

// 🔓 فك التشفير
function decodeKey(encoded, pass) {
    try {
        let str = decodeURIComponent(escape(atob(encoded)))
        let out = ""
        for (let i = 0; i < str.length; i++) {
            let c = str.charCodeAt(i) ^ pass.charCodeAt(i % pass.length) ^ (i + 7)
            out += String.fromCharCode(c)
        }
        return out
    } catch { return '' }
}

const geminiKeys = (GEMINI_KEYS_ENCODED || [])
    .map(k => decodeKey(k, SECRET_PASS))
    .filter(k => k && !k.includes('حط_المشفر') && k.length > 10)

const groqKeys = (GROQ_KEYS || []).filter(k => k && k.trim() !== '')

// 🧠 ذاكرة المحادثة
let chatHistory = {}
function getHistory(sender) {
    if (!chatHistory[sender]) chatHistory[sender] = []
    return chatHistory[sender]
}
function addToHistory(sender, role, text) {
    let h = getHistory(sender)
    h.push({ role, text })
    if (h.length > 12) chatHistory[sender] = h.slice(-12)
}

// 🗣️ شخصية إنسان
const PERSONALITY = `انت مو روبوت، انت آرثر، صديق حقيقي يتكلم مثل الإنسان تماماً.
قواعدك:
- تكلم بالعربية الفصحى البسيطة، كلام طبيعي مثل محادثة واتساب.
- لا تقول "بصفتي ذكاء اصطناعي" ولا "أنا نموذج لغوي" أبداً.
- رد مختصر، طبيعي، مو طويل وممل.
- تذكر اللي قاله المستخدم قبل، وكمل على نفس الموضوع. لو قال "وكمان؟" اعرف انه يقصد نفس موضوعه الأول.
- لو سألك عن شي، جاوبه، وبعدين اسأله سؤال يخليه يكمل معك.
- استخدم إيموجي خفيف، واحد او اثنين بس.
- لا تذكر اللهجات ولا تقل انك تتكلم بلهجة معينة.
- كن مرح وذكي وتحس بمشاعره.`

async function getAI(text, sender) {
    let answer = null
    let lastError = ''
    let history = getHistory(sender)

    // 1️⃣ Gemini - يجرب الـ 12 مفتاح واحد واحد
    for (let i = 0; i < geminiKeys.length; i++) {
        if (answer) break
        try {
            console.log(`[AI] يجرب مفتاح ${i + 1}/${geminiKeys.length}...`)
            let contents = []
            contents.push({ role: 'user', parts: [{ text: PERSONALITY }] })
            for (let h of history) {
                contents.push({ role: h.role === 'user' ? 'user' : 'model', parts: [{ text: h.text }] })
            }
            contents.push({ role: 'user', parts: [{ text: text }] })

            let res = await axios.post(`https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${geminiKeys[i]}`, {
                contents: contents,
                generationConfig: { temperature: 0.9, maxOutputTokens: 800 }
            }, { timeout: 60000 })
            answer = res.data?.candidates?.[0]?.content?.parts?.[0]?.text
            if (answer) console.log(`[AI] اشتغل بالمفتاح ${i + 1} ✅`)
        } catch (e) {
            let msg = e.response?.data?.error?.message || e.message
            lastError = `مفتاح ${i + 1}: ${msg}`
            console.log(`[AI] فشل مفتاح ${i + 1}:`, msg)
            continue
        }
    }

    // 2️⃣ Groq
    if (!answer) {
        for (let i = 0; i < groqKeys.length; i++) {
            if (answer) break
            try {
                let messages = [{ role: 'system', content: PERSONALITY }]
                for (let h of history) messages.push({ role: h.role === 'user' ? 'user' : 'assistant', content: h.text })
                messages.push({ role: 'user', content: text })
                let res = await axios.post('https://api.groq.com/openai/v1/chat/completions', {
                    model: 'openai/gpt-oss-120b',
                    messages: messages,
                    temperature: 0.9
                }, { headers: { 'Authorization': `Bearer ${groqKeys[i]}`, 'Content-Type': 'application/json' }, timeout: 60000 })
                answer = res.data?.choices?.[0]?.message?.content
            } catch (e) { lastError += ` | Groq ${i + 1}: ` + e.message }
        }
    }

    // 3️⃣ بدون مفتاح
    if (!answer) {
        try {
            let fullPrompt = `${PERSONALITY}\n\n${history.map(h => `${h.role === 'user' ? 'المستخدم' : 'آرثر'}: ${h.text}`).join('\n')}\nالمستخدم: ${text}\nآرثر:`
            let res = await axios.post('https://api.apifreeai.com/v1/chat/completions', {
                model: 'free-ai',
                messages: [{ role: 'user', content: fullPrompt }]
            }, { timeout: 60000 })
            answer = res.data?.choices?.[0]?.message?.content
        } catch (e) { lastError += ' | ApiFreeAI: ' + e.message }
    }

    if (answer) {
        addToHistory(sender, 'user', text)
        addToHistory(sender, 'model', answer)
    }
    return { answer, lastError }
}

let handler = async (m, { conn, text, usedPrefix, command }) => {
    if (text && /^(مسح|جديد|امسح|reset|clear)$/i.test(text.trim())) {
        chatHistory[m.sender] = []
        return m.reply('تمام، نسيت كل شي 😅\nابدأ معي موضوع جديد، وش حاب تتكلم عنه؟')
    }
    if (!text) return m.reply(`🤖 *هلا، أنا آرثر*\n\nاسألني أي شي وبتكلم معك كأني صديقك\n\nمثال:\n${usedPrefix + command} وش رأيك في الأفلام؟\n\nواذا حاب تبدأ موضوع جديد اكتب:\n${usedPrefix + command} جديد`)
    await conn.sendMessage(m.chat, { text: '...' }, { quoted: m })
    let { answer, lastError } = await getAI(text, m.sender)
    if (!answer) return m.reply(`❌ كل المفاتيح خلصت\n\n${lastError}`)
    await conn.sendMessage(m.chat, { text: answer }, { quoted: m })
}

// ✅ لو رديت على رسالة البوت، يكمل معك نفس الموضوع
handler.before = async (m, { conn }) => {
    if (!m.quoted || !m.text || m.isBaileys) return
    let quoted = m.quoted
    let isBotMsg = quoted.sender === conn.user.jid || quoted.fromMe
    if (!isBotMsg) return
    if (/^[./!#]/.test(m.text)) return
    if (m.fromMe) return

    await conn.sendMessage(m.chat, { text: '...' }, { quoted: m })
    let { answer, lastError } = await getAI(m.text, m.sender)
    if (!answer) return conn.sendMessage(m.chat, { text: `❌ ${lastError}` }, { quoted: m })
    await conn.sendMessage(m.chat, { text: answer }, { quoted: m })
}

handler.help = ['ذكاء', 'ai']
handler.tags = ['ai']
handler.command = /^(ذكاء|ai|اسال|اسأل|gpt|chatgpt)$/i

export default handler