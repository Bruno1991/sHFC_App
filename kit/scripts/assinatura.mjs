// O publicacao.json: {"dados": base64(json), "assinatura": base64}. O hub e os apps só aceitam com a chave do dono
// (Catalogo.kt); o tamanho e o SHA-256 de cada arquivo estão dentro, então nada trocado no caminho é aceito.
import { createHash, createPrivateKey, createPublicKey, sign, verify } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { kit } from './app.mjs';

export const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

export function assinar(dados) {
  const json = Buffer.from(JSON.stringify(dados));
  const chave = createPrivateKey(readFileSync(process.env.FERRAMENTAS_CATALOGO_CHAVE ?? 'C:/dev/.secrets/ferramentas-catalogo.pem'));
  return JSON.stringify({ dados: json.toString('base64'), assinatura: sign('sha256', json, chave).toString('base64') });
}

export function conferir(texto) {
  const { dados, assinatura } = JSON.parse(texto);
  const key = Buffer.from(readFileSync(`${kit}android/app/catalogo-chave-publica.txt`, 'utf8').trim(), 'base64');
  const json = Buffer.from(dados, 'base64');
  const ok = verify('sha256', json, createPublicKey({ key, format: 'der', type: 'spki' }), Buffer.from(assinatura, 'base64'));
  if (!ok) throw new Error('publicacao.json sem a assinatura certa.');
  return JSON.parse(json.toString('utf8'));
}
