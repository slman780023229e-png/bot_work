let  handler = async  (m,  {conn})  => {    
//نخبر البوت ان هذا امر ويتصل وينتضر الرساله

if  (!m.isGroup)  return  m.reply('الامرفي الغروبات فقط') 
//نقول للبوت اذ  ما كان في الغروب يوقف ويقول للغروب فقط
let  who = m.mentionedJid[0]  
if (!who) return m.reply('منشن الي تريد رفعه') 
///يطلع منشن الشخص واذ ما منشن يرد منشن

await conn.groupParticipantsUpdate(m.chat, [who], 'promote') 

  ///يحدث الجروب  وياخذ المنشن من woh ويخليه مشرف
} 
handler.command = ['طلع'] 
export default handler