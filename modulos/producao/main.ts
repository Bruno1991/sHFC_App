import { byId, forceUppercase } from '../../comum/dom';
import { lerEspelho } from '../../comum/espelho';
import { iniciar } from '../../comum/iniciar';
import { startApp } from './app';
import { STORAGE_KEY } from './storage';

forceUppercase();
// O espelho é lido antes de o app abrir (e gravar): se for mais novo que o localStorage, é ele que vale.
iniciar(async () => startApp(byId('app'), window.localStorage, await lerEspelho(STORAGE_KEY)));
