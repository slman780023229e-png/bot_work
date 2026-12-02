let handler = async  (m, {conn} ) =>  {
// نخبر البوت ان هذا امر ينتضرو وصول رساله من الشخص 
//.mرساله الشخص 
//conn اتصال البوت 
if (!m.isGroup)  return m.reply('هذا الامر للغروبات فقط') 
//اذ ما كان في الجروب يرد عليه الامر هذا للغروبات فقط 
let who = m.mentionedJid[0] 
//حط الاشخاص الي منشناهم وختار اول 1 
if (!who) return m.reply('منشن الشخص لي تريد رفعه') 
//اذ ما منشن وقف لا تعنل شي ورد عليه منشن الشخص لي تريد رفعه 
await conn.groupParticipantsUpdate(m.chat, [who],  'promote') 
//حدث الجروب والاعضا وخذ المنشن من.who وخلي صاحب المنشن مشرف
return m.reply('تم الترقيه ✅') 
} 
 handler.command = ['طلع'] 
//نخبره ان هذا اسم الامر
export default handler 
//تصدير الامر عشان يشتغل