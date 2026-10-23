import { supabase } from '../src/supabase.js'
import { formatBrazilianPhone, generateBrazilianPhoneVariations } from '../src/whatsapp-multi.js'
const { data } = await supabase.from('vendedores').select('id, nome, telefone').not('telefone','is',null).eq('ativo', true)
for (const v of data!) {
  const tel = (v.telefone||'').replace(/\D/g,'')
  const sender = '55' + tel
  const fmt = formatBrazilianPhone(sender)
  const vars = generateBrazilianPhoneVariations(fmt)
  console.log(v.nome, '| tel:', tel, '| sender:', sender, '| fmt:', fmt, '| vars:', vars)
}
process.exit(0)
