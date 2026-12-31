import { GRAVURAS, type Devocional } from '../../dados/versiculos';
import './logos.css';

export function Passagem({ d }: { d: Devocional }) {
  return (
    <>
      <figure className="lg-gravura noite"><img src={`${import.meta.env.BASE_URL}gravuras/${d.gravura}.webp`} alt={`${GRAVURAS[d.gravura]}, gravura de Gustave Doré`} /></figure>
      <div className="lg-texto">
        <h1>{d.titulo}</h1>
        <blockquote><p>{d.texto}</p><cite>{d.referencia}</cite></blockquote>
        <p>{d.contexto}</p>
      </div>
    </>
  );
}
export function Aplicacao({ d }: { d: Devocional }) {
  return (
    <div className="lg-aplicacao">
      <p>{d.sentido}</p>
      <section className="lg-treino"><h2>Para levar ao treino</h2><p>{d.treino}</p></section>
      <section className="lg-oracao"><h2>Oração</h2><p>{d.oracao}</p></section>
    </div>
  );
}
