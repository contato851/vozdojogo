import { useState } from 'react';
import { useApp } from '../context/AppContext';
import { useTeamLogo } from '../hooks/useTeamLogo';
import { useIsMobile } from '../hooks/useIsMobile';

function NoteTeamLogo({ teamName, color, accent, size = 38, logo }: { teamName: string; color: string; accent: string; size?: number; logo?: string | null }) {
  const { logoUrl, loading } = useTeamLogo(teamName, logo);
  const [err, setErr] = useState(false);

  if (logoUrl && !err) {
    return (
      <img src={logoUrl} alt={teamName} onError={() => setErr(true)}
        style={{ width: size, height: size, objectFit: 'contain', flexShrink: 0 }} />
    );
  }

  return (
    <div style={{
      width: size, height: size, borderRadius: '50%', display: 'flex',
      alignItems: 'center', justifyContent: 'center', background: color, flexShrink: 0
    }}>
      <span style={{ fontSize: size * 0.45, fontWeight: 700, fontFamily: 'var(--font-head)', color: accent }}>
        {loading ? '…' : (teamName || 'T').charAt(0)}
      </span>
    </div>
  );
}

export default function NotesScreen() {
  const { match, setMatch } = useApp();
  const isMobile = useIsMobile();
  const updateCuriosities = (tk: 'teamA' | 'teamB', value: string) => {
    setMatch(m => ({ ...m, [tk]: { ...m[tk], curiosities: value } }));
  };

  const updateGeneralNotes = (value: string) => {
    setMatch(m => ({ ...m, generalNotes: value }));
  };

  return (
    <div style={{ animation: 'vdj-enter var(--dur-base) var(--ease-out)' }}>
      <h1 className="sr-only">Notas</h1>
      <div style={{ textAlign: 'center', marginBottom: 14 }}>
        <span style={{ fontSize: 12, color: 'var(--text3)' }}>
          Anote curiosidades para consultar durante a transmissão ao vivo.
        </span>
      </div>

      <div style={{
        background: 'var(--bg2)', border: '1px solid var(--border)',
        borderRadius: 'var(--radius)', padding: 20, marginBottom: 14
      }}>
        <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 2 }}>Observações Gerais</h2>
        <div style={{ fontSize: 12, color: 'var(--text3)', marginBottom: 12 }}>Não ligadas a um time específico — pauta, patrocinador, árbitro, etc.</div>
        <textarea
          aria-label="Observações gerais"
          value={match.generalNotes || ''}
          onChange={e => updateGeneralNotes(e.target.value)}
          placeholder="• Árbitro estreante na competição&#10;• Pauta do patrocinador aos 15min&#10;• Clássico regional, rivalidade histórica"
          style={{
            background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 'var(--radius)',
            padding: 12, color: 'var(--text)', fontSize: 13, width: '100%', 
            fontFamily: 'var(--font-body)', lineHeight: 1.8, resize: 'vertical', minHeight: 100
          }}
        />
      </div>

      <div style={{ display: 'flex', flexDirection: isMobile ? 'column' : 'row', gap: 14 }}>
        {(['teamA', 'teamB'] as const).map(tk => {
          const t = match[tk];
          return (
            <div key={tk} style={{ flex: 1, minWidth: 0 }}>
              <div style={{
                background: 'var(--bg2)', border: '1px solid var(--border)',
                borderRadius: 'var(--radius)', padding: 20,
                borderTop: `3px solid ${t.color}`
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                  <NoteTeamLogo teamName={t.name} logo={t.logo} color={t.color} accent={t.accent} size={38} />
                  <div>
                    <h2 style={{ fontSize: 16, fontWeight: 700 }}>{t.name || 'TIME'}</h2>
                    <div style={{ fontSize: 12, color: 'var(--text3)' }}>Curiosidades e anotações</div>
                  </div>
                </div>
                <textarea
                  aria-label={`Anotações sobre ${t.name || (tk === 'teamA' ? 'o time A' : 'o time B')}`}
                  value={t.curiosities}
                  onChange={e => updateCuriosities(tk, e.target.value)}
                  placeholder="• Invicto há 5 jogos&#10;• Artilheiro: João com 8 gols&#10;• Não perde em casa desde março"
                  style={{
                    background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 'var(--radius)',
                    padding: 12, color: 'var(--text)', fontSize: 13, width: '100%', 
                    fontFamily: 'var(--font-body)', lineHeight: 1.8, resize: 'vertical', minHeight: 250
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
