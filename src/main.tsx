import { createRoot } from 'react-dom/client';
import { App } from './App';
import { iniciarConta } from './dados/conta';
import { iniciarDados } from './dados/iniciar';
import '@fontsource-variable/libre-franklin/wght.css';
import '@fontsource/im-fell-double-pica/latin-400.css';
import '@fontsource/im-fell-dw-pica/latin-400.css';
import './estilo.css';

const raiz = createRoot(document.getElementById('raiz')!);
iniciarDados().then(() => { void navigator.storage?.persist?.(); iniciarConta(); raiz.render(<App />); })
  .catch((erro) => {
    console.error(erro);
    raiz.render(<main className="tela"><h1>Não foi possível abrir seus dados</h1><p>Feche outras abas do app, confira se há espaço no aparelho e tente de novo. A navegação privada também pode impedir o salvamento.</p><button className="botao principal" onClick={() => location.reload()}>Tentar de novo</button></main>);
  });
