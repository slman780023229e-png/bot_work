// plugins/متقدم.js
// ✧ 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓 - حقوق + توقيع + ميزات ✨

import { generateWAMessageFromContent, generateMessageIDV2 } from '@whiskeysockets/baileys';

let handler = async (m, { conn }) => {
    try {
        await conn.sendMessage(m.chat, { react: { text: '✨', key: m.key } });

        const botMeta = {
            isForwarded: true,
            forwardingScore: 1,
            forwardedAiBotMessageInfo: { 
                botJid: "867051314767696@bot"
            },
            forwardOrigin: 4
        };

        let imageUrl = 'https://cdn.jsdelivr.net/gh/slman780023229e-png/arthur@main/bot/main.jpg';
        try {
            const botJid = conn.user.id.split(':')[0] + '@s.whatsapp.net';
            imageUrl = await conn.profilePictureUrl(botJid, 'image');
        } catch(e) {}

        const richMessage = {
            richResponseMessage: {
                messageType: 1,
                submessages: [
                    // ✦ حاوية 1 - الاسم + الترحيب - داخل حاوية ميتا
                    {
                        messageType: 4,
                        tableMetadata: {
                            title: "✨ ❄️ 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓 ❄️ ✨",
                            rows: [
                                { items: ["👋 أهلاً بك"], isHeading: false },
                                { items: ["⚡ بوتك .. سريع .. فخم .. متكامل"], isHeading: false }
                            ]
                        }
                    },
                    // ✦ حاوية 2 - الصورة
                    {
                        messageType: 3,
                        imageMetadata: {
                            imageUrl: {
                                imagePreviewUrl: imageUrl,
                                imageHighResUrl: imageUrl,
                                sourceUrl: "https://wa.me/967780023229"
                            },
                            imageText: "❄️ 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓",
                            alignment: 2,
                            tapLinkUrl: "https://wa.me/967780023229"
                        }
                    },
                    // ✦ حاوية 3 - الميزات
                    {
                        messageType: 4,
                        tableMetadata: {
                            title: "🌟 الميزات",
                            rows: [
                                { items: ["✅ سرعة خرافية"], isHeading: false },
                                { items: ["✅ أوامر كثيرة ومتنوعة"], isHeading: false },
                                { items: ["✅ ذكاء اصطناعي"], isHeading: false },
                                { items: ["✅ تحميلات .. العاب .. ملصقات"], isHeading: false },
                                { items: ["✅ تحديثات مستمرة"], isHeading: false },
                                { items: ["✅ دعم سريع"], isHeading: false }
                            ]
                        }
                    },
                    // ✦ حاوية 4 - الأوامر
                    {
                        messageType: 4,
                        tableMetadata: {
                            title: "📊 الأوامر",
                            rows: [
                                { items: ["الأمر", "الوصف"], isHeading: true },
                                { items: [".اوامر", "القائمة الرئيسية"], isHeading: false },
                                { items: [".قسم", "أقسام البوت"], isHeading: false },
                                { items: [".مانهوا", "بحث عن مانهوا"], isHeading: false },
                                { items: [".كلود", "ذكاء Claude"], isHeading: false },
                                { items: [".ملصقات", "صناعة ملصقات"], isHeading: false },
                                { items: [".ستوري", "عرض الحالات"], isHeading: false },
                                { items: [".حالات", "كل الحالات"], isHeading: false }
                            ]
                        }
                    },
                    // ✦ حاوية 5 - الكود - توقيع
                    {
                        messageType: 5,
                        codeMetadata: {
                            codeLanguage: "javascript",
                            codeBlocks: [
                                { highlightType: 2, codeContent: 'const bot = {' },
                                { highlightType: 3, codeContent: '    name: "𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓",' },
                                { highlightType: 4, codeContent: '    owner: "𝓼𝓵𝓶𝓪𝓷",' },
                                { highlightType: 3, codeContent: '    status: "الأفضل",' },
                                { highlightType: 1, codeContent: '};' }
                            ]
                        }
                    },
                    // ✦ حاوية 6 - الحقوق + التوقيع
                    {
                        messageType: 4,
                        tableMetadata: {
                            title: "© الحقوق",
                            rows: [
                                { items: ["👑 المطور: 𝓼𝓵𝓶𝓪𝓷"], isHeading: false },
                                { items: ["⚡ 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓"], isHeading: false },
                                { items: ["© جميع الحقوق محفوظة"], isHeading: false },
                                { items: ["🚫 يمنع النسخ بدون إذن"], isHeading: false },
                                { items: ["💎 شكراً لاستخدامك البوت"], isHeading: false }
                            ]
                        }
                    }
                ],
                contextInfo: botMeta
            }
        };

        const msg = await generateWAMessageFromContent(m.chat, { 
            botForwardedMessage: { message: richMessage } 
        }, {
            senderId: conn.user.id,
            userJid: conn.user.id,
            messageId: generateMessageIDV2(conn.user.id)
        });

        await conn.relayMessage(m.chat, msg.message, { messageId: msg.key.id });
        await conn.sendMessage(m.chat, { react: { text: '✅', key: m.key } });

    } catch (err) {
        console.error("[ARTHUR BOT-Meta]", err);
        await conn.sendMessage(m.chat, { react: { text: '❌', key: m.key } });
        await conn.sendMessage(m.chat, {
            text: "> ❄️ *𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓*\n> 👑 المطور: 𝓼𝓵𝓶𝓪𝓷\n> © جميع الحقوق محفوظة"
        }, { quoted: m });
    }
}

handler.help = ['متقدم'];
handler.tags = ['tools'];
handler.command = /^(متقدم|ميتا|meta|rich)$/i;

export default handler;