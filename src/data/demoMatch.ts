import { LiveState, Match, Player, Team } from './types';
import { buildLiveTeam } from './syncLive';

// Jogo fictício da zona de teste. Times e nomes inventados de propósito: não
// dá para usar a demonstração no lugar do app numa transmissão de verdade.

const squad = (side: string, list: string): Player[] =>
  list.split(', ').map((item, i) => {
    const [number, ...name] = item.split(' ');
    return { id: `${side}-${i}`, number, name: name.join(' ') };
  });

const team = (name: string, side: string, coach: string, color: string, accent: string,
  logo: string, starters: string, reserves: string, curiosities: string): Team => ({
  name, coach, color, accent, logo, formation: '4-4-2',
  starters: squad(`${side}s`, starters), reserves: squad(`${side}r`, reserves),
  unlisted: [], curiosities,
});

export const DEMO_MATCH: Match = {
  id: 'demo', createdAt: '2027-01-01T00:00:00.000Z',
  competition: 'Copa de Teste', round: 'Final', matchDate: '', matchTime: '16:00',
  stadium: 'Estádio do Bairro',
  referee: 'Paulo Nogueira', assistant1: 'Rita Campos', assistant2: 'Davi Rocha', var_ref: '', fourthReferee: '',
  reporter: 'Lia Moraes', commentator1: 'Beto Sales', commentator2: '',
  generalNotes: '• Primeira final entre os dois times\n• Ler o patrocinador aos 15 minutos',
  sortOrder: 'number',
  teamA: team('ÁGUIAS', 'a', 'Sérgio Lima', '#a00303', '#ffffff', '/teste/aguias.png',
    '1 Marcos, 2 Léo, 3 Alisson, 4 Bruno, 5 Vitinho, 6 Tiago, 7 Kelvin, 8 Fabinho, 9 Renan, 10 Dudu, 11 Rafa',
    '12 Wesley, 14 Igor, 16 Matheus, 18 Caio, 20 Yuri',
    '• Invicto há 6 jogos\n• Renan é o artilheiro, com 8 gols'),
  teamB: team('JAVALIS', 'b', 'Jorge Prado', '#043d00', '#ffffff', '/teste/javalis.png',
    '1 Cássio, 2 Nathan, 3 Ramon, 4 Iago, 5 Kauã, 6 Everton, 7 Juninho, 8 Murilo, 9 Pedrinho, 10 Lucas, 11 Breno',
    '12 Hugo, 13 Vinícius, 15 Sávio, 17 Luan, 19 Enzo',
    '• Melhor defesa do campeonato\n• Juninho voltou de lesão'),
};

/** Segundo tempo já em andamento, com o cronômetro rodando. */
export function demoLiveState(): LiveState {
  return {
    sortOrder: 'number', goalLog: [], fieldPos: {}, fieldFlipped: false,
    clock: { running: true, elapsed: 58 * 60_000, startedAt: Date.now() },
    teamA: buildLiveTeam(DEMO_MATCH.teamA, 'number'),
    teamB: buildLiveTeam(DEMO_MATCH.teamB, 'number'),
  };
}
