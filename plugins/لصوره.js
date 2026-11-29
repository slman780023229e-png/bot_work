// plugins/لصورة.js
// ✧ 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓 - تحويل الاستيكر إلى صورة 🖼️

import { promises as fs } from 'fs'
import { join } from 'path'
import { exec } from 'child_process'
import { promisify } from 'util'

const execAsync = promisify(exec)

let handler = async (m, { conn, usedPrefix, command }) => {
    // لازم ترد على استيكر
    if (!m.quoted || !/webp/.test(m.quoted.mimetype || '')) {
        return conn.reply(m.chat, `> ❄️ *𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓*\n> رد على الاستيكر بـ ${usedPrefix + command}`, m)
    }

    await conn.sendMessage(m.chat, { react: { text: '⏳', key: m.key } })

    try {
        let stickerBuffer = await m.quoted.download()
        if (!stickerBuffer) throw new Error('ما قدرت احمل الاستيكر')

        // لو الاستيكر صورة ثابتة webp، نحوله بـ sharp لو موجود، ولو لا بـ ffmpeg
        let resultBuffer = null

        // محاولة 1: sharp - اسرع وافضل
        try {
            const sharp = (await import('sharp')).default
            resultBuffer = await sharp(stickerBuffer).png().toBuffer()
        } catch (e) {
            console.log('sharp مش موجود، بجرب ffmpeg')
        }

        // محاولة 2: ffmpeg
        if (!resultBuffer) {
            const tmpDir = join(process.cwd(), 'tmp')
            await fs.mkdir(tmpDir, { recursive: true })
            const inputFile = join(tmpDir, Date.now() + '.webp')
            const outputFile = join(tmpDir, Date.now() + '.png')
            await fs.writeFile(inputFile, stickerBuffer)
            try {
                await execAsync(`ffmpeg -i "${inputFile}" -frames:v 1 "${outputFile}" -y`)
                resultBuffer = await fs.readFile(outputFile)
            } finally {
                await fs.unlink(inputFile).catch(() => {})
                await fs.unlink(outputFile).catch(() => {})
            }
        }

        if (!resultBuffer) throw new Error('فشل التحويل')

        await conn.sendMessage(m.chat, { react: { text: '✅', key: m.key } })
        await conn.sendMessage(m.chat, {
            image: resultBuffer,
            caption: `> ✅ *تم التحويل*\n> 📁 الحجم: ${(resultBuffer.length / 1024).toFixed(2)} KB`
        }, { quoted: m })

    } catch (e) {
        console.log('[ToImg]', e)
        await conn.sendMessage(m.chat, { react: { text: '❌', key: m.key } })
        conn.reply(m.chat, `> ❌ *فشل التحويل*\n> السبب: ${e.message}\n> 💡 جرب استيكر ثابت مش متحرك`, m)
    }
}

handler.command = ["لصوره", "لصورة", "toimg"]
handler.tags = ['sticker']
handler.help = ['لصورة']

export default handler