import { androidBridge, type TelaConfiguracao } from './platform';

/** Posição do aparelho e o raio de erro dela, em metros. */
export interface Posicao {
  lat: number;
  lon: number;
  precisao: number;
}

export interface OpcoesGps {
  /** Até aqui (metros) a posição serve na hora. */
  precisaoBoa: number;
  /** Até aqui, só se não vier melhor no prazo; acima, "GPS impreciso". Sem valor: no prazo vale a melhor que veio. */
  precisaoAceitavel?: number;
  /** Idade máxima de uma posição já conhecida pelo aparelho (ms); 0 = só leitura nova. */
  maximumAge?: number;
  /** O que a pessoa digita se o GPS não der (entra nas mensagens): "a UTM", "a localidade". */
  oQueDigitar: string;
  /** "Localização precisa não permitida": quem só aceita a localização precisa do Android (a UTM). */
  exigePrecisa?: boolean;
}

/** Sem internet o GPS pode levar dezenas de segundos para achar os satélites. */
const ESPERA_MS = 45_000;

/** Falha que se resolve numa tela de configuração do Android (o APK abre). */
export class ErroDeConfiguracao extends Error {
  constructor(mensagem: string, readonly tela: TelaConfiguracao) {
    super(mensagem);
  }
}

/**
 * Posição pelo GPS do aparelho (funciona sem internet; a posição não sai do celular). Espera a leitura ficar boa: a
 * primeira costuma ser a da antena ou do Wi-Fi, com centenas de metros de erro. Rejeita com a mensagem para mostrar
 * (`ErroDeConfiguracao` quando uma tela do Android resolve), ou com AbortError se `signal` cancelar. No APK, a
 * MainActivity pede a permissão do Android; o prazo recomeça quando ela é respondida (senão correria com a pergunta na tela).
 */
export function pegarPosicao(signal: AbortSignal, o: OpcoesGps): Promise<Posicao> {
  const geo = globalThis.navigator?.geolocation;
  const naoPermitida = `Localização ${o.exigePrecisa ? 'precisa ' : ''}não permitida: libere nas configurações do celular ou digite ${o.oQueDigitar}.`;
  const desligada = `A localização do celular está desligada: ligue ou digite ${o.oQueDigitar}.`;
  const semPosicao = `O GPS não achou a posição: confira se a localização está ligada, vá para céu aberto ou digite ${o.oQueDigitar}.`;
  let prazo: ReturnType<typeof setTimeout> | undefined;
  let escuta: number | undefined;
  return new Promise<Posicao>((resolve, reject) => {
    if (!geo) return reject(new Error(semPosicao));
    // Sem isto, a busca só falharia no fim do prazo.
    if (androidBridge && !androidBridge.isLocationEnabled()) return reject(new ErroDeConfiguracao(desligada, 'location'));
    let melhor: Posicao | undefined;
    const vencer = () => {
      if (melhor && melhor.precisao <= (o.precisaoAceitavel ?? Infinity)) resolve(melhor);
      else reject(new Error(melhor ? `GPS impreciso (${melhor.precisao} m): vá para céu aberto e tente de novo, ou digite ${o.oQueDigitar}.` : semPosicao));
    };
    const contar = () => {
      clearTimeout(prazo);
      prazo = setTimeout(vencer, ESPERA_MS);
    };
    // Prazo próprio (o `timeout` da API não conta enquanto a permissão não é respondida); respondida, recomeça.
    contar();
    let respondeu = false;
    const resposta = () => {
      if (!respondeu) contar();
      respondeu = true;
    };
    signal.addEventListener('abort', () => reject(new DOMException('cancelado', 'AbortError')), { once: true });
    escuta = geo.watchPosition(
      ({ coords }) => {
        resposta();
        const precisao = Math.round(coords.accuracy);
        if (!melhor || precisao < melhor.precisao) melhor = { lat: coords.latitude, lon: coords.longitude, precisao };
        if (precisao <= o.precisaoBoa) resolve(melhor);
      },
      (e) => {
        if (e.code === 1) reject(new ErroDeConfiguracao(naoPermitida, 'app'));
        else resposta(); // sem posição agora (código 2 ou 3): pode vir até o prazo
      },
      { enableHighAccuracy: true, maximumAge: o.maximumAge ?? 0 },
    );
  }).finally(() => {
    clearTimeout(prazo);
    if (escuta !== undefined) geo?.clearWatch(escuta);
  });
}
