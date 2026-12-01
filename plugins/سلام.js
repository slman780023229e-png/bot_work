let handler = async  (m,  { conn  }  )  =>  {
if (!m.quoted) 
return m.reply('اهلابك')  
return m.reply(m.quoted.text) 
} 
handler.command = ['سلام'] 
export default handler