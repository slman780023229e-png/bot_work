// plugins/متقدم.js
// ✧ 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓 - كل الكلام داخل حاويات ميتا ✨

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
                    // ✦ حاوية 1 - كل الكلام الأول داخل جدول ميتا - عشان يدخل داخل الحاوية
                    {
                        messageType: 4,
                        tableMetadata: {
                            title: "✨ ❄️ 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓 ❄️ ✨",
                            rows: [
                                { items: ["👑 مملكة آرثر ترحب بك"], isHeading: false },
                                { items: ["💎 فخامة .. هيبة .. قوة"], isHeading: false },
                                { items: ["💎 حيث الفخامة تلتقي بالقوة"], isHeading: false },
                                { items: ["🦅 بوتك الأول .. بلا منازع"], isHeading: false },
                                { items: ["📊 جدول الأوامر"], isHeading: false },
                                { items: ["⚡ كل اللي تحتاجه في مكان واحد"], isHeading: false }
                            ]
                        }
                    },
                    // ✦ حاوية 2 - الصورة - حاوية ميتا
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
                    // ✦ حاوية 3 - الجدول الأصلي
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
                    // ✦ حاوية 4 - الكود - حاوية ميتا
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
                    // ✦ حاوية 5 - باقي الكلام داخل جدول ميتا - عشان ما يطلع برا
                    {
                        messageType: 4,
                        tableMetadata: {
                            title: "🌟 ليش آرثر ؟",
                            rows: [
                                { items: ["✅ سرعة خرافية .. ما ينتظر"], isHeading: false },
                                { items: ["✅ أوامر كثيرة .. ما تمل"], isHeading: false },
                                { items: ["✅ تصميم فخم .. يليق بك"], isHeading: false },
                                { items: ["✅ تحديثات دايما .. بدون توقف"], isHeading: false },
                                { items: ["✅ دعم سريع .. من المطور نفسه"], isHeading: false }
                            ]
                        }
                    },
                    // ✦ حاوية 6 - أوامر سريعة داخل جدول ميتا
                    {
                        messageType: 4,
                        tableMetadata: {
                            title: "⚡ أوامر سريعة جربها الآن",
                            rows: [
                                { items: ["🎮 .قسم العاب - للمتعة والتحدي"], isHeading: false },
                                { items: ["📥 .قسم التحميلات - حمل أي شي"], isHeading: false },
                                { items: ["🛡️ .قسم المجموعات - إدارة قروبك"], isHeading: false },
                                { items: ["🤖 .قسم الذكاء - اسأل أي شي"], isHeading: false },
                                { items: ["🖼️ .ستوري 1 - شوف آخر حالة"], isHeading: false }
                            ]
                        }
                    },
                    // ✦ حاوية 7 - الختام داخل جدول ميتا
                    {
                        messageType: 4,
                        tableMetadata: {
                            title: "👑 𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓",
                            rows: [
                                { items: ["💬 اكتب أي أمر .. وخل الباقي علينا"], isHeading: false },
                                { items: ["👑 جرب بنفسك .. واحكم"], isHeading: false },
                                { items: ["👑 المطور: 𝓼𝓵𝓶𝓪𝓷"], isHeading: false },
                                { items: ["⚡ حيث تصنع الأساطير"], isHeading: false },
                                { items: ["💎 شكراً لأنك اخترت الأفضل"], isHeading: false }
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
            text: "> ❄️ *𝐀𝐑𝐓𝐇𝐔𝐑 𝐁𝐎𝐓*\n> 👑 مملكة آرثر\n> 💎 حيث الفخامة تلتقي بالقوة\n> 👑 المطور: 𝓼𝓵𝓶𝓪𝓷"
        }, { quoted: m });
    }
}

handler.help = ['متقدم'];
handler.tags = ['tools'];
handler.command = /^(متقدم|ميتا|meta|rich)$/i;

export default handler;