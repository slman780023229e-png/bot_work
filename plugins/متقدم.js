// plugins/متقدم.js
// ✧ 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓 - 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓 - رسائل Meta AI المتقدمة ✨

import { generateWAMessageFromContent, generateMessageIDV2 } from '@whiskeysockets/baileys';

let handler = async (m, { conn }) => {
    try {
        await conn.sendMessage(m.chat, { react: { text: '✨', key: m.key } });

        // 1. إعدادات الـ Meta
        const botMeta = {
            isForwarded: true,
            forwardingScore: 1,
            forwardedAiBotMessageInfo: { 
                botJid: "867051314767696@bot"
            },
            forwardOrigin: 4
        };

        // 2. جلب صورة البروفايل
        let imageUrl = 'https://cdn.jsdelivr.net/gh/slman780023229e-png/arthur@main/bot/main.jpg';
        try {
            const botJid = conn.user.id.split(':')[0] + '@s.whatsapp.net';
            imageUrl = await conn.profilePictureUrl(botJid, 'image');
        } catch(e) {}

        // ✦✦✦ حاوية الاسم + الصورة - زي Meta AI ✦✦✦
        const top = '〘 〙〘 〙〘 〙'

        // دالة حاوية عادية
        const box = (text) => {
            const lines = String(text).split('\n')
            const max = Math.max(...lines.map(l => l.replace(/\*/g, '').length), 22)
            const w = Math.min(Math.max(max + 4, 26), 38)
            const topB = '┏' + '━'.repeat(w) + '┓'
            const botB = '┗' + '━'.repeat(w) + '┛'
            const mid = lines.map(l => {
                const clean = l.replace(/\*/g, '')
                const pad = Math.max(0, w - clean.length - 2)
                return `┃ ${l}${' '.repeat(pad)}┃`
            }).join('\n')
            return `${topB}\n${mid}\n${botB}`
        }

        // 3. بناء الهيكل
        const richMessage = {
            richResponseMessage: {
                messageType: 1,
                submessages: [
                    // ✦ حاوية الاسم + الصورة - البداية
                    {
                        messageType: 2,
                        messageText: `\n${top}\n┏━━━━━━━━━━━━━━━━━━━━━┓\n┃ ✨ *❄️ 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓 ❄️* ✨\n┃ 👑 *مملكة آرثر ترحب بك*\n┃ ━━━━━━━━━━━━━━━━━━━ ┃\n`,
                    },
                    // ✦ الصورة داخل الحاوية
                    {
                        messageType: 3,
                        imageMetadata: {
                            imageUrl: {
                                imagePreviewUrl: imageUrl,
                                imageHighResUrl: imageUrl,
                                sourceUrl: "https://wa.me/967780023229"
                            },
                            imageText: "👑 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓 - مملكة آرثر",
                            alignment: 2,
                            tapLinkUrl: "https://wa.me/967780023229"
                        }
                    },
                    // ✦ تكملة الحاوية بعد الصورة
                    {
                        messageType: 2,
                        messageText: `┃ 💎 *حيث الفخامة تلتقي بالقوة*\n┃ 🦅 *بوتك الأول .. بلا منازع*\n┗━━━━━━━━━━━━━━━━━━━━━┛\n`,
                    },
                    {
                        messageType: 2,
                        messageText: `\n📊 *〘 1 - جدول الأوامر 〙*\n${box('⚡ كل اللي تحتاجه في مكان واحد\n🎯 اختر .. وجرب .. واستمتع')}\n`,
                    },
                    {
                        messageType: 4,
                        tableMetadata: {
                            title: "أوامر ARTHUR BOT",
                            rows: [
                                { items: ["الأمر", "الوصف", "مثال"], isHeading: true },
                                { items: [".اوامر", "القائمة الرئيسية", ".اوامر"], isHeading: false },
                                { items: [".قسم", "أقسام البوت", ".قسم العاب"], isHeading: false },
                                { items: [".مانهوا", "بحث عن مانهوا", ".مانهوا solo"], isHeading: false },
                                { items: [".كلود", "ذكاء Claude", ".كلود مرحبا"], isHeading: false },
                                { items: [".ملصقات", "صناعة ملصقات", ".ملصقات انمي"], isHeading: false },
                                { items: [".ستوري", "عرض الحالات", ".ستوري 1"], isHeading: false },
                                { items: [".حالات", "كل الحالات", ".حالات"], isHeading: false },
                                { items: [".متقدم", "هذه الرسالة", ".متقدم"], isHeading: false }
                            ]
                        }
                    },
                    {
                        messageType: 2,
                        messageText: `\n💻 *〘 2 - كود ARTHUR 〙*\n${box('🔥 بوت مصنوع بحب\n💎 بدقة .. وهيبة .. وفخامة')}\n`,
                    },
                    {
                        messageType: 5,
                        codeMetadata: {
                            codeLanguage: "javascript",
                            codeBlocks: [
                                { highlightType: 2, codeContent: 'const bot = {' },
                                { highlightType: 3, codeContent: '    name: "𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓",' },
                                { highlightType: 4, codeContent: '    owner: "𝓼𝓵𝓶𝓪𝓷",' },
                                { highlightType: 3, codeContent: '    power: "∞",' },
                                { highlightType: 4, codeContent: '    style: "فخامة × هيبة",' },
                                { highlightType: 3, codeContent: '    status: "الأفضل دائماً",' },
                                { highlightType: 1, codeContent: '};' },
                                { highlightType: 2, codeContent: '' },
                                { highlightType: 3, codeContent: '// 👑 مملكة آرثر ترحب بك' }
                            ]
                        }
                    },
                    {
                        messageType: 2,
                        messageText: `\n🌟 *〘 3 - ليش آرثر ؟ 〙*\n${box('✅ سرعة خرافية .. ما ينتظر\n✅ أوامر كثيرة .. ما تمل\n✅ تصميم فخم .. يليق بك\n✅ تحديثات دايما .. بدون توقف\n✅ دعم سريع .. من المطور نفسه')}\n\n👑 *جرب بنفسك .. واحكم*\n`,
                    },
                    {
                        messageType: 2,
                        messageText: `\n⚡ *〘 4 - أوامر سريعة جربها الآن 〙*\n${box('🎮 .قسم العاب - للمتعة والتحدي\n📥 .قسم التحميلات - حمل أي شي\n🛡️ .قسم المجموعات - إدارة قروبك\n🤖 .قسم الذكاء - اسأل أي شي\n🖼️ .ستوري 1 - شوف آخر حالة')}\n\n💬 *اكتب أي أمر .. وخل الباقي علينا*\n`,
                    },
                    // ✦ حاوية ثانية للاسم + الصورة - الختام
                    {
                        messageType: 2,
                        messageText: `\n┏━━━━━━━━━━━━━━━━━━━━━┓\n┃ 👑 *المطور: 𝓼𝓵𝓶𝓪𝓷*\n┃ ━━━━━━━━━━━━━━━━━━━ ┃\n`,
                    },
                    {
                        messageType: 3,
                        imageMetadata: {
                            imageUrl: {
                                imagePreviewUrl: imageUrl,
                                imageHighResUrl: imageUrl,
                                sourceUrl: "https://wa.me/967780023229"
                            },
                            imageText: "⚡ 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓 - حيث تصنع الأساطير",
                            alignment: 2,
                            tapLinkUrl: "https://wa.me/967780023229"
                        }
                    },
                    {
                        messageType: 2,
                        messageText: `┃ ⚡ *𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓*\n┃ 💎 *شكراً لأنك اخترت الأفضل*\n┗━━━━━━━━━━━━━━━━━━━━━┛\n${top}\n`,
                    }
                ],
                contextInfo: botMeta
            }
        };

        // 4. إنشاء الرسالة
        const msg = await generateWAMessageFromContent(m.chat, { 
            botForwardedMessage: { message: richMessage } 
        }, {
            senderId: conn.user.id,
            userJid: conn.user.id,
            messageId: generateMessageIDV2(conn.user.id)
        });

        // 5. إرسال الرسالة
        await conn.relayMessage(m.chat, msg.message, { messageId: msg.key.id });
        await conn.sendMessage(m.chat, { react: { text: '✅', key: m.key } });

    } catch (err) {
        console.error("[ARTHUR BOT-Meta]", err);
        await conn.sendMessage(m.chat, { react: { text: '❌', key: m.key } });
        
        // رسالة بديلة - حاوية الاسم + الصورة
        await conn.sendMessage(m.chat, {
            text: "┏━━━━━━━━━━━━━━━━━━━━━┓\n┃ ❄️ *𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓* ❄️\n┃ 👑 *مملكة آرثر*\n┃ ━━━━━━━━━━━━━━━━━━━ ┃\n┃ 💎 حيث الفخامة تلتقي بالقوة\n┃ 📊 .اوامر | .مانهوا | .كلود\n┃ 👑 المطور: 𝓼𝓵𝓶𝓪𝓷\n┗━━━━━━━━━━━━━━━━━━━━━┛"
        }, { quoted: m });
    }
}

handler.help = ['متقدم'];
handler.tags = ['tools'];
handler.command = /^(متقدم|ميتا|meta|rich)$/i;

export default handler;