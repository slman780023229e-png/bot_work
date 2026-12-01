let handler = async  (m,  {conn}  )  =>   {
if (!m.quoted) 
return m.reply('تم التشغيل') 
return m.reply(m.quoted.text)
} 
handler.command =["ريان"] 
export default handler