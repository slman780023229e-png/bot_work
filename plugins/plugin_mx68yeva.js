let handler = async  (m, {conn}  )  =>  {
 if  (!m.isGroup) 
return m.reply('الامر للمجموعات فقط') 
if who = m.mentionedJid{0} 
if (!who) return m.reply('منشن@')
await conn.groupParticipantsUpdate(m.chet, {who}'  'promote') 
  return m.reply('تم الرفع ✅') 
} 

 handler. command = ['طلع'] 
 export default handler