import { createRoot } from 'react-dom/client';
import { App } from './App';
import { iniciarDados } from './dados/iniciar';
import '@fontsource-variable/archivo/wdth.css';
import '@fontsource-variable/newsreader/opsz.css';
import './estilo.css';

const raiz = createRoot(document.getElementById('raiz')!);
iniciarDados().then(() => { void navigator.storage?.persist?.(); raiz.render(<App />); })
  .catch((erro) => {
    console.error(erro);
    raiz.render(<main className="tela"><h1>Não foi possível abrir seus dados</h1><p>Feche outras abas do app, confira se há espaço no aparelho e tente de novo. A navegação privada também pode impedir o salvamento.</p><button className="botao principal" onClick={() => location.reload()}>Tentar de novo</button></main>);
  });
