import { useState, useEffect } from 'react';

// Bumped to v2 to invalidate a wrong cached logo for ATHLETIC CLUB (was
// resolving to Athletic Club de Bilbao instead of the Minas Gerais club).
const CACHE_KEY = 'vdj-team-logos-v3';

// Wikipedia search terms for clubs that need special mapping
const WIKI_OVERRIDES: Record<string, string> = {
  'FLAMENGO': 'Clube de Regatas do Flamengo',
  'VASCO': 'Club de Regatas Vasco da Gama',
  'BOTAFOGO': 'Botafogo de Futebol e Regatas',
  'FLUMINENSE': 'Fluminense Football Club',
  'PALMEIRAS': 'Sociedade Esportiva Palmeiras',
  'CORINTHIANS': 'Sport Club Corinthians Paulista',
  'SÃO PAULO': 'São Paulo Futebol Clube',
  'SANTOS': 'Santos Futebol Clube',
  'GRÊMIO': 'Grêmio Foot-Ball Porto Alegrense',
  'INTERNACIONAL': 'Sport Club Internacional',
  'CRUZEIRO': 'Cruzeiro Esporte Clube',
  'ATLÉTICO-MG': 'Clube Atlético Mineiro',
  'BAHIA': 'Esporte Clube Bahia',
  'VITÓRIA': 'Esporte Clube Vitória',
  'SPORT': 'Sport Club do Recife',
  'NÁUTICO': 'Clube Náutico Capibaribe',
  'SANTA CRUZ': 'Santa Cruz Futebol Clube',
  'CEARÁ': 'Ceará Sporting Club',
  'FORTALEZA': 'Fortaleza Esporte Clube',
  'CORITIBA': 'Coritiba Foot Ball Club',
  'ATHLETICO-PR': 'Club Athletico Paranaense',
  'PARANÁ': 'Paraná Clube',
  'GOIÁS': 'Goiás Esporte Clube',
  'ATLÉTICO-GO': 'Atlético Clube Goianiense',
  'VILA NOVA': 'Vila Nova Futebol Clube',
  'PONTE PRETA': 'Associação Atlética Ponte Preta',
  'GUARANI': 'Guarani Futebol Clube',
  'BRAGANTINO': 'Red Bull Bragantino',
  'AVAÍ': 'Avaí Futebol Clube',
  'FIGUEIRENSE': 'Figueirense Futebol Clube',
  'CHAPECOENSE': 'Associação Chapecoense de Futebol',
  'CRICIÚMA': 'Criciúma Esporte Clube',
  'JOINVILLE': 'Joinville Esporte Clube',
  'JUVENTUDE': 'Esporte Clube Juventude',
  'CUIABÁ': 'Cuiabá Esporte Clube',
  'AMÉRICA-MG': 'América Futebol Clube (Belo Horizonte)',
  'TOMBENSE': 'Tombense Futebol Clube',
  'REMO': 'Clube do Remo',
  'PAYSANDU': 'Paysandu Sport Club',
  'ABC': 'ABC Futebol Clube',
  'AMÉRICA-RN': 'América Futebol Clube (Natal)',
  'CSA': 'Centro Sportivo Alagoano',
  'CRB': 'Clube de Regatas Brasil',
  'SAMPAIO CORRÊA': 'Sampaio Corrêa Futebol Clube',
  'ITUANO': 'Ituano Futebol Clube',
  'MIRASSOL': 'Mirassol Futebol Clube',
  'NOVORIZONTINO': 'Grêmio Novorizontino',
  'BOTAFOGO-SP': 'Botafogo Futebol Clube (Ribeirão Preto)',
  'PORTUGUESA': 'Associação Portuguesa de Desportos',
  'BRASILIENSE': 'Brasiliense Futebol Clube',
  'GAMA': 'Sociedade Esportiva do Gama',
  'CONFIANÇA': 'Associação Desportiva Confiança',
  'SERGIPE': 'Club Sportivo Sergipe',
  'LONDRINA': 'Londrina Esporte Clube',
  'MARINGÁ': 'Maringá Futebol Clube',
  'OPERÁRIO-PR': 'Operário Ferroviário Esporte Clube',
  'SÃO BERNARDO': 'São Bernardo Futebol Clube',
  'ÁGUA SANTA': 'Esporte Clube Água Santa',
  'FERROVIÁRIA': 'Associação Ferroviária de Esportes',
  'XV DE PIRACICABA': 'Esporte Clube XV de Novembro (Piracicaba)',
  'INTER DE LIMEIRA': 'Associação Atlética Internacional (Limeira)',
  'ATHLETIC CLUB': 'Athletic Club (Minas Gerais)',
};

function getLogoCache(): Record<string, string | null> {
  try {
    const cached = localStorage.getItem(CACHE_KEY);
    return cached ? JSON.parse(cached) : {};
  } catch {
    return {};
  }
}

function setLogoCache(cache: Record<string, string | null>) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
  } catch { /* ignore */ }
}

// In-flight requests to avoid duplicates
const pendingRequests: Record<string, Promise<string | null | undefined>> = {};

// Clubes em que a busca por texto poderia trazer outra página: usa o título exato.
const WIKI_TITLES: Record<string, string> = {
  'PLÁCIDO DE CASTRO': 'Plácido de Castro Futebol Clube',
  'SPORTING-AL': 'Sporting Futebol Clube',
  'FAST': 'Nacional Fast Clube',
  'PORTUGUESA-AP': 'Portuguesa de Desporto do Amapá',
  'RIO NORTE': 'Rio Norte Futebol Clube',
  'FEIRA FORTE': 'Feira Forte Club',
  'FLUMINENSE DE FEIRA': 'Fluminense de Feira Futebol Clube',
  'SSA': 'SSA Futebol Clube',
  'ICASA': 'Associação Desportiva Recreativa Cultural Icasa',
  'ITAPIPOCA': 'Itapipoca Esporte Clube',
  'CANAÃ-DF': 'Canaã Esporte Clube',
  'TAGUATINGA': 'Taguatinga Esporte Clube',
  'ESTRELA DO NORTE': 'Estrela do Norte Futebol Clube',
  'LINHARES FC': 'Linhares Futebol Clube',
  'AGRO': 'Agro Esporte Clube',
  'GOIANÉSIA': 'Goianésia Esporte Clube',
  'RIO VERDE-GO': 'Esporte Clube Rio Verde',
  'ARAIOSES': 'Araioses Futebol Clube',
  'LAGO VERDE': 'Lago Verde Esporte Clube',
  'CACERENSE': 'Cacerense Esporte Clube',
  'SINOP': 'Sinop Futebol Clube',
  'CRA': 'Clube de Regatas Aquidauana',
  'COMERCIAL-MS': 'Esporte Clube Comercial (Mato Grosso do Sul)',
  'MISTO-MS': 'Misto Esporte Clube',
  'DEMOCRATA-SL': 'Democrata Futebol Clube',
  'MINAS DO SUL': 'Minas do Sul Esporte Clube',
  'IZABELENSE': 'Atlético Clube Izabelense',
  'URUMAJÓ': 'Urumajó Futebol Clube',
  'ATLÉTICO SANTA RITA': 'Atlético Clube Santa Rita',
  'CRUZEIRO-PB': 'Cruzeiro Esporte Clube (Paraíba)',
  'PARANAVAÍ': 'Atlético Clube Paranavaí',
  'ÍBIS': 'Íbis Sport Club',
  'PETROLINA': 'Petrolina Social Futebol Clube',
  'FLAMENGO-PI': 'Esporte Clube Flamengo',
  'AMERICANO': 'Americano Futebol Clube',
  'SAMPAIO CORRÊA-RJ': 'Sampaio Corrêa Futebol e Esporte',
  'ROLIM DE MOURA': 'Rolim de Moura Esporte Clube',
  'VILHENA': 'Vilhena Esporte Clube',
  'PASSO FUNDO': 'Esporte Clube Passo Fundo',
  'MARUINENSE': 'Centro Sportivo Maruinense',
  'FREIPAULISTANO': 'Associação Desportiva Freipaulistano',
  'JUVENTUS-SP': 'Clube Atlético Juventus',
  'BATALHÃO': 'Batalhão Futebol Clube',
  'ALECRIM': 'Alecrim Futebol Clube',
  'PALMEIRA-RN': 'Palmeira Futebol Clube',
  'ADESG': 'Associação Desportiva Senador Guiomard',
  'ALTOS': 'Associação Atlética de Altos',
  'ASA': 'Agremiação Sportiva Arapiraquense',
  'ATLÉTICO-PB': 'Atlético Cajazeirense de Desportos',
  'BATAGUASSU': 'Associação Atlética Bataguassu',
  'BRASIL-RS': 'Grêmio Esportivo Brasil',
  'CAXIAS': 'Sociedade Esportiva e Recreativa Caxias do Sul',
  'CORITIBA': 'Coritiba Foot Ball Club',
  'CORURIPE': 'Associação Atlética Coruripe',
  'DESPORTIVA': 'Desportiva Ferroviária',
  'FERROVIÁRIO': 'Ferroviário Atlético Clube (Ceará)',
  'FORTE FC': 'Forte Futebol Clube',
  'FOZ DO IGUAÇU': 'Foz do Iguaçu Futebol Clube',
  'GAS-RR': 'Grêmio Atlético Sampaio',
  'GUARANY DE BAGÉ': 'Guarany Futebol Clube (Bagé)',
  'INDEPENDÊNCIA-AC': 'Independência Futebol Clube',
  'NOVA MUTUM': 'Nova Mutum Esporte Clube',
  'OEIRENSE': 'Oeiras Atlético Clube',
  'PORTO-BA': 'Porto Sport Club',
  'PORTUGUESA-RJ': 'Associação Atlética Portuguesa (Rio de Janeiro)',
  'POTIGUAR-RN': 'Associação Cultural e Desportiva Potiguar',
  'REAL NOROESTE': 'Real Noroeste Capixaba Futebol Clube',
  'RIO BRANCO-AC': 'Rio Branco Football Club',
  'RIO BRANCO-ES': 'Rio Branco Atlético Clube',
  'RONDONIENSE': 'Rondoniense Social Clube',
  'SANTA CRUZ DE NATAL': 'Santa Cruz Futebol Clube (Rio Grande do Norte)',
  'SÃO JOSÉ-AP': 'Sociedade Esportiva e Recreativa São José',
  'SÃO RAIMUNDO-PA': 'São Raimundo Esporte Clube',
  'SÃO RAIMUNDO-RR': 'São Raimundo Esporte Clube (Roraima)',
  'SERRA BRANCA': 'Serra Branca Esporte Clube',
  'URT': 'União Recreativa dos Trabalhadores',
};

// Escudos que a Wikipédia não tem: os arquivos ficam em public/escudos.
export const LOCAL_CRESTS: Record<string, string> = {
  'CRUZEIRO-AL': '/escudos/al-cruzeiro.png',
  'PORTUGUESA-AP': '/escudos/ap-portuguesa.png',
  'RIO NORTE': '/escudos/ap-rio-norte.png',
  'FORTE FC': '/escudos/es-forte.png',
  'MINAS DO SUL': '/escudos/mg-minas-do-sul.png',
  'COMERCIAL-MS': '/escudos/ms-comercial.png',
  'SPORT SINOP': '/escudos/mt-sport-sinop.png',
  'SÃO RAIMUNDO-PA': '/escudos/pa-sao-raimundo.png',
  'URUMAJÓ': '/escudos/pa-urumajo.png',
  'SOUSA-PB': '/escudos/pb-sousa.png',
  'DECISÃO': '/escudos/pe-decisao.png',
  'TERESINA': '/escudos/pi-teresina.png',
  'LAGUNA': '/escudos/rn-laguna.svg',
  'REAL-RR': '/escudos/rr-real.png',
  'GUARANY': '/escudos/se-guarany.png',
  'BELA VISTA': '/escudos/to-bela-vista.png',
  'GUARAÍ': '/escudos/to-guarai.png',
};

// undefined = a consulta falhou; não guardar, para tentar de novo depois.
async function fetchWikiLogo(teamName: string): Promise<string | null | undefined> {
  const searchTerm = WIKI_OVERRIDES[teamName] || teamName;
  const searchQuery = WIKI_OVERRIDES[teamName] ? searchTerm : `${searchTerm} futebol clube`;
  
  const title = WIKI_TITLES[teamName];
  const lookup = title
    ? `titles=${encodeURIComponent(title)}&redirects=1`
    : `generator=search&gsrsearch=${encodeURIComponent(searchQuery)}&gsrlimit=1`;

  try {
    const url = `https://pt.wikipedia.org/w/api.php?action=query&${lookup}&prop=pageimages&format=json&pithumbsize=100&origin=*`;
    const res = await fetch(url);
    if (!res.ok) return undefined;
    const data = await res.json();
    const pages = data?.query?.pages;
    if (!pages) return null;
    const firstPage = Object.values(pages)[0] as any;
    return firstPage?.thumbnail?.source || null;
  } catch {
    return undefined;
  }
}

export function getTeamLogoUrl(teamName: string): string | null {
  if (LOCAL_CRESTS[teamName]) return LOCAL_CRESTS[teamName];
  const cache = getLogoCache();
  return cache[teamName] !== undefined ? cache[teamName] : null;
}

export function useTeamLogo(teamName: string, overrideUrl?: string | null) {
  // Escudo enviado pelo usuário vence; depois o arquivo local; só então a Wikipédia.
  const fixedUrl = overrideUrl || LOCAL_CRESTS[teamName];
  const [logoUrl, setLogoUrl] = useState<string | null>(() =>
    fixedUrl || getTeamLogoUrl(teamName)
  );
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (fixedUrl) {
      setLogoUrl(fixedUrl);
      setLoading(false);
      return;
    }

    const cache = getLogoCache();
    if (cache[teamName] !== undefined) {
      setLogoUrl(cache[teamName]);
      return;
    }

    // Fetch from Wikipedia
    if (!pendingRequests[teamName]) {
      pendingRequests[teamName] = fetchWikiLogo(teamName).then(url => {
        const c = getLogoCache();
        if (url !== undefined) {
          c[teamName] = url;
          setLogoCache(c);
        }
        delete pendingRequests[teamName];
        return url;
      });
    }

    setLoading(true);
    pendingRequests[teamName].then(url => {
      setLogoUrl(url ?? null);
      setLoading(false);
    });
  }, [teamName, fixedUrl]);

  return { logoUrl, loading };
}

// Batch prefetch logos for visible teams
export function prefetchLogos(teamNames: string[]) {
  const cache = getLogoCache();
  const toFetch = teamNames.filter(n => !LOCAL_CRESTS[n] && cache[n] === undefined);
  
  // Stagger requests to avoid rate limiting
  toFetch.forEach((name, i) => {
    if (!pendingRequests[name]) {
      setTimeout(() => {
        if (!pendingRequests[name]) {
          pendingRequests[name] = fetchWikiLogo(name).then(url => {
            const c = getLogoCache();
            if (url !== undefined) {
              c[name] = url;
              setLogoCache(c);
            }
            delete pendingRequests[name];
            return url;
          });
        }
      }, i * 100); // 100ms stagger
    }
  });
}
