import { GRAVURAS, type Devocional } from '../../dados/versiculos';
import './logos.css';

export function Leitura({ d }: { d: Devocional }) {
  return (
    <>
      <figure className="lg-gravura noite"><img src={`${import.meta.env.BASE_URL}gravuras/${d.gravura}.webp`} alt={`${GRAVURAS[d.gravura]}, gravura de Gustave Doré`} /></figure>
      <div className="lg-texto">
        <h1>{d.titulo}</h1>
        <blockquote><p>{d.texto}</p><cite>{d.referencia}</cite></blockquote>
      </div>
      <div className="lg-reflexao"><p>{d.contexto}</p><p>{d.sentido}</p><p>{d.reflexao}</p></div>
      <section className="lg-silencio"><h2>Um momento em silêncio</h2><p>{d.silencio}</p></section>
      <section className="lg-oracao"><h2>Oração</h2><p>{d.oracao}</p></section>
    </>
  );
}
