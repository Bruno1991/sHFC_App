/** Endereço que abre o WhatsApp com o texto pronto (o Android abre o app; no navegador, o WhatsApp Web). */
const WHATSAPP_BASE = 'https://wa.me/';

/** Só os dígitos do número digitado (DDI 55 + DDD + número; espaços, traços e "+" saem). */
export function soDigitos(fone: string): string {
  return fone.replace(/\D/g, '');
}

/** Com número: conversa direta com ele. Sem número: o WhatsApp pergunta o contato ou grupo. */
export function linkWhatsApp(mensagem: string, fone: string): string {
  const numero = soDigitos(fone);
  return `${WHATSAPP_BASE}${numero}?text=${encodeURIComponent(mensagem)}`;
}
