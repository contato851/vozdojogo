import { useEffect, useRef, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Check, Plus, X } from 'lucide-react';
import Logo from './Logo';
import TestZone from './TestZone';
import liveShot from '../assets/tela-ao-vivo.jpg';
import fieldShot from '../assets/tela-campo.jpg';
import { useAuth } from '../context/AuthContext';
import { PRICE_LABEL } from '../data/plan';
import './LandingPage.css';

// Vídeo da página: cole aqui o endereço do "iframe" (Cloudflare Stream).
// Com endereço, o vídeo entra na abertura no lugar da imagem do app.
const PAGE_VIDEO = '';

const BUY = '/login?conta=nova';

const PAPER = [
  ['Substituição', 'Riscar um nome, escrever outro e achar na hora', 'Toca em quem sai e escolhe quem entra'],
  ['Gol', 'Anotar o minuto e acertar o placar', 'Um toque: placar e minuto entram sozinhos'],
  ['Segundo amarelo', 'Lembrar quem já tinha cartão', 'O vermelho acende sozinho'],
  ['Próximo jogo', 'Escrever tudo de novo', 'O elenco salvo volta com você'],
];

const MORE = [
  ['Monte uma vez', 'Digite na ordem que vier: pelo número, a lista se arruma. O elenco fica salvo na sua conta. Time de várzea ou de base, você cria.'],
  ['Suas anotações à mão', 'Tabu, artilheiro, patrocinador: o que você quer soltar no meio do jogo.'],
  ['A equipe acompanha', 'Você manda o link do computador ou tablet. Comentarista e repórter veem o jogo pelo celular.'],
  ['Sinal ruim no estádio', 'Depois de aberto uma vez com internet, ele abre sem sinal. E dá para instalar como aplicativo.'],
];

const FAQ = [
  ['A escalação já vem pronta?', 'Não. Você digita os jogadores, ou usa um elenco que salvou antes.'],
  ['Meu time não está na lista. E agora?', 'Você cria o time e o elenco. Fica salvo na sua conta.'],
  ['Preciso de computador?', 'Não, funciona no celular. Mas rende mais no computador ou tablet (de preferência deitado): os dois times aparecem lado a lado e é de lá que você manda o link para a equipe.'],
  ['Preciso de internet no estádio?', 'Para o primeiro acesso, sim. Depois ele abre sem sinal, e a partida fica salva no aparelho. O link para a equipe precisa de internet.'],
  ['Posso usar em mais de um aparelho?', 'Sim, com a mesma conta. Elencos e times salvos aparecem nos dois; a partida em andamento fica no aparelho onde foi montada.'],
  ['É mensalidade?', `Não. São ${PRICE_LABEL} uma vez, por um ano. Nada é cobrado de novo sem você pedir.`],
  ['Como eu pago?', 'Pix ou cartão, pelo Mercado Pago. O acesso libera assim que o pagamento é confirmado.'],
  ['E se eu não gostar?', 'Você tem 7 dias para desistir e receber o dinheiro de volta.'],
];

const scrollTo = (id: string) => (e: React.MouseEvent) => {
  e.preventDefault();
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.getElementById(id)?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth' });
};

export default function LandingPage() {
  const { user } = useAuth();
  const heroActions = useRef<HTMLDivElement>(null);
  const testZone = useRef<HTMLElement>(null);
  const pricing = useRef<HTMLElement>(null);
  const [showBar, setShowBar] = useState(false);

  // Botão de compra no rodapé do celular: aparece depois da abertura e some
  // na zona de teste e no preço, que têm os próprios botões.
  useEffect(() => {
    const hero = heroActions.current;
    const own = [testZone.current, pricing.current].filter(Boolean) as Element[];
    if (!hero || !('IntersectionObserver' in window)) return;
    let passedHero = false;
    const covered = new Set<Element>();
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.target === hero) passedHero = !entry.isIntersecting && entry.boundingClientRect.top < 0;
        else if (entry.isIntersecting) covered.add(entry.target);
        else covered.delete(entry.target);
      });
      setShowBar(passedHero && covered.size === 0);
    });
    [hero, ...own].forEach(el => observer.observe(el));
    return () => observer.disconnect();
  }, [user]);

  if (user) return <Navigate to="/escalacao" replace />;

  return (
    <div className="lp">
      <header className="lp-wrap lp-top">
        <Logo size="sm" />
        <Link to="/login" className="lp-enter">Entrar</Link>
      </header>

      <main>
        <div className="lp-wrap lp-hero">
          <h1>Montei pra minha narração.<br />Se ajudar na sua, usa também.</h1>
          <p>Pra quem narra futebol: escalação, placar, cartões, substituições e cronômetro numa tela só, para você olhar menos pro papel e mais pro jogo.</p>
          <div className="lp-actions" ref={heroActions}>
            <Link className="lp-btn solid" to={BUY}>Quero usar: {PRICE_LABEL} por 1 ano</Link>
            <a className="lp-btn ghost" href="#teste" onClick={scrollTo('teste')}>Testar agora</a>
          </div>
          <p className="lp-small">Pagamento único, sem mensalidade, com 7 dias para desistir.<br />Rende mais no computador ou tablet. No celular também funciona.</p>

          {PAGE_VIDEO ? (
            <div className="lp-shot lp-video">
              <iframe src={PAGE_VIDEO} title="Como o Voz do Jogo funciona" loading="lazy" allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen />
            </div>
          ) : (
            <>
              <img className="lp-shot" src={liveShot} width={1800} height={1296}
                alt="Tela ao vivo do Voz do Jogo: placar, cronômetro, gols e as duas escalações lado a lado" />
              {import.meta.env.DEV && <p className="lp-small">Rascunho: quando houver vídeo, ele entra no lugar desta imagem.</p>}
            </>
          )}
        </div>

        <section className="lp-light">
          <div className="lp-wrap lp-compare">
            <div className="lp-story">
              <h2>Do papelzinho pra tela</h2>
              <p>Comecei a narrar em 2024, treinando em cima dos jogos da Copinha na CazéTV.</p>
              <p>Quase todo narrador que eu conheço usa o papelzinho, com nome e número. Eu montei um PowerPoint pra mim. Ficou mais moderno, mas a cada substituição era apagar um nome e digitar outro, e isso tomava tempo demais.</p>
              <p>Aí, com a ajuda da IA, fui construindo um sisteminha meu. Já tem mais de um ano. Agora ele pode ser seu também.</p>
              <p className="lp-sign">Johnny, narrador</p>
            </div>
            <div>
              <table className="lp-table">
                <thead>
                  <tr><th scope="col"><span className="sr-only">Lance</span></th><th scope="col">No papel</th><th scope="col">No Voz do Jogo</th></tr>
                </thead>
                <tbody>
                  {PAPER.map(([what, paper, app]) => (
                    <tr key={what}><th scope="row">{what}</th><td data-col="No papel">{paper}</td><td data-col="No Voz do Jogo">{app}</td></tr>
                  ))}
                </tbody>
              </table>
              <Link className="lp-btn solid" to={BUY}>Quero usar: {PRICE_LABEL} por 1 ano</Link>
            </div>
          </div>
        </section>

        <section id="teste" className="lp-test" ref={testZone}>
          <div className="lp-wrap">
            <h2>Testa aí. É a mesma tela do jogo.</h2>
            <p className="lp-lead">Times inventados, segundo tempo rolando. Pode clicar à vontade: nada é salvo.</p>
            <p className="lp-phone">No celular aparece um time de cada vez. No computador ou tablet, os dois ficam lado a lado.</p>
            <TestZone />
            <div className="lp-after">
              <Link className="lp-btn solid" to={BUY}>Quero usar: {PRICE_LABEL} por 1 ano</Link>
            </div>
          </div>
        </section>

        <section className="lp-light">
          <div className="lp-wrap">
            <h2 className="lp-center">Os times já estão lá</h2>
            <p className="lp-lead">Séries A, B, C e os 27 estaduais de 2027, com cores e escudo. A escalação você digita.</p>
            <figure className="lp-field">
              <img src={fieldShot} width={1400} height={854} loading="lazy"
                alt="Campo tático com os 22 jogadores posicionados, mostrando gols, cartões e substituição" />
              <figcaption>Além da lista, o campo tático. Se da sua cabine o ataque é para o outro lado, é só inverter.</figcaption>
            </figure>
            <div className="lp-more">
              {MORE.map(([title, text]) => (
                <div key={title}>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="lp-pricing" id="preco" ref={pricing}>
          <div className="lp-wrap">
            <h2 className="lp-center">Pronto para os estaduais de 2027</h2>
            <div className="lp-price">
              <div>
                <div className="lp-value">{PRICE_LABEL}</div>
                <p>Um ano de acesso, pago uma vez. Dá cerca de R$ 8 por mês.</p>
                <Link className="lp-btn solid" to={BUY}>Quero meu acesso</Link>
              </div>
              <ul>
                {['Times de 2027 já cadastrados', 'Computador e tablet, e funciona no celular',
                  'Pix ou cartão, pelo Mercado Pago', 'Sem mensalidade e sem renovação automática',
                  '7 dias para desistir e receber o dinheiro de volta'].map(item => (
                  <li key={item}><Check size={20} aria-hidden="true" />{item}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section className="lp-light">
          <div className="lp-wrap lp-doubts">
            <h2>O que ele não faz</h2>
            <ul className="lp-not">
              <li><X size={18} aria-hidden="true" />Não traz os jogadores. Time, cores e escudo já vêm; a escalação você digita, ou usa um elenco que salvou.</li>
              <li><X size={18} aria-hidden="true" />Não traz estatística nem histórico dos jogadores.</li>
              <li><X size={18} aria-hidden="true" />Não transmite o jogo. A voz continua sendo a sua.</li>
            </ul>
            <div className="lp-faq">
              <h2>Perguntas que todo mundo faz</h2>
              {FAQ.map(([question, answer]) => (
                <details key={question}>
                  <summary>{question}<Plus size={18} aria-hidden="true" /></summary>
                  <p>{answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="lp-foot">
        <h2>Boa transmissão.</h2>
        <Link className="lp-btn solid" to={BUY}>Quero usar: {PRICE_LABEL} por 1 ano</Link>
      </footer>

      <div className={`lp-bar${showBar ? ' on' : ''}`} {...(showBar ? {} : { inert: '' })}>
        <Link className="lp-btn solid" to={BUY}>Quero usar: {PRICE_LABEL} por 1 ano</Link>
      </div>
    </div>
  );
}
