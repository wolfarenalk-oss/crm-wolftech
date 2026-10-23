import { findVendedorByPhone } from '../src/database.js'
for (const n of ['5531996693699', '5574999710533', '5531999990001', '5500000000000']) {
  const v = await findVendedorByPhone(n)
  console.log(n, '→', v ? `${v.id} ${v.nome} (${v.cargo})` : 'null')
}
process.exit(0)
