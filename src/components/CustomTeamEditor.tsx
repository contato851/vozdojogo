import { useState, useRef } from 'react';
import { X } from 'lucide-react';
import { CustomTeam, CustomTeamPlayer } from '@/hooks/useCustomTeams';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/context/AuthContext';

interface Props {
  team?: CustomTeam;
  onSave: (team: Omit<CustomTeam, 'id'> & { id?: string }) => Promise<any>;
  onCancel: () => void;
}

const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];

// Redesenha o logo em PNG de até 512 px: só passa o que é imagem de verdade,
// sem os dados escondidos da foto (local, aparelho).
async function redraw(file: File): Promise<Blob | null> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 512 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  } catch {
    return null;
  }
}

export default function CustomTeamEditor({ team, onSave, onCancel }: Props) {
  const { user } = useAuth();
  const [name, setName] = useState(team?.name || '');
  const [abbreviation, setAbbreviation] = useState(team?.abbreviation || '');
  const [color, setColor] = useState(team?.color || '#003399');
  const [accent, setAccent] = useState(team?.accent || '#ffffff');
  const [logoUrl, setLogoUrl] = useState(team?.logo_url || '');
  const [players, setPlayers] = useState<CustomTeamPlayer[]>(
    team?.players?.length ? team.players : [{ number: '', name: '' }]
  );
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [logoError, setLogoError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    setLogoError(null);
    if (!LOGO_TYPES.includes(file.type) || file.size > 2 * 1024 * 1024) {
      setLogoError('Use uma imagem PNG, JPG, WEBP ou GIF de até 2 MB.');
      e.target.value = '';
      return;
    }
    setUploading(true);
    const image = await redraw(file);
    if (!image) {
      setLogoError('Esse arquivo não é uma imagem válida.');
      setUploading(false);
      return;
    }
    const path = `${user.id}/${crypto.randomUUID()}.png`;
    const { error } = await supabase.storage.from('team-logos').upload(path, image, { contentType: 'image/png' });
    if (!error) {
      const { data } = supabase.storage.from('team-logos').getPublicUrl(path);
      setLogoUrl(data.publicUrl);
    } else {
      setLogoError('Não foi possível enviar o logo.');
    }
    setUploading(false);
  };

  const addPlayer = () => setPlayers([...players, { number: '', name: '' }]);

  const removePlayer = (idx: number) => {
    setPlayers(players.filter((_, i) => i !== idx));
  };

  const updatePlayer = (idx: number, field: 'number' | 'name', val: string) => {
    setPlayers(players.map((p, i) => i === idx ? { ...p, [field]: val } : p));
  };

  const handleSave = async () => {
    if (!name.trim()) return;
    setSaving(true);
    const validPlayers = players.filter(p => p.name.trim());
    await onSave({
      id: team?.id,
      name: name.trim().toUpperCase(),
      abbreviation: abbreviation.trim().toUpperCase() || name.trim().substring(0, 3).toUpperCase(),
      color,
      accent,
      logo_url: logoUrl.trim() || null,
      players: validPlayers,
    });
    setSaving(false);
  };

  const inputStyle: React.CSSProperties = {
    background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 'var(--radius)',
    padding: '8px 12px', color: 'var(--text)', fontSize: 13,
    fontFamily: 'var(--font-body)', width: '100%',
  };

  return (
    <div style={{ padding: '16px 20px', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ fontSize: 16, fontFamily: 'var(--font-head)', color: 'var(--green)', letterSpacing: 1, fontWeight: 600 }}>
        {team ? 'Editar Time' : 'Novo Time'}
      </div>

      {/* Name & Abbreviation */}
      <div style={{ display: 'flex', gap: 10 }}>
        <div style={{ flex: 2 }}>
          <label style={labelStyle}>Nome do Time</label>
          <input value={name} onChange={e => setName(e.target.value)} aria-label="Nome do time" placeholder="Ex: AMIGOS FC" style={inputStyle} />
        </div>
        <div style={{ flex: 1 }}>
          <label style={labelStyle}>Sigla</label>
          <input value={abbreviation} onChange={e => setAbbreviation(e.target.value.slice(0, 4))}
            aria-label="Sigla" placeholder="AFC" style={inputStyle} maxLength={4} />
        </div>
      </div>

      {/* Colors */}
      <div style={{ display: 'flex', gap: 10 }}>
        <div style={{ flex: 1 }}>
          <label style={labelStyle}>Cor Principal</label>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <input type="color" aria-label="Cor principal" value={color} onChange={e => setColor(e.target.value)}
              style={{ width: 36, height: 36, border: 'none', background: 'none', cursor: 'pointer', padding: 0 }} />
            <span style={{ fontSize: 12, color: 'var(--text2)', fontFamily: 'var(--font-body)' }}>{color}</span>
          </div>
        </div>
        <div style={{ flex: 1 }}>
          <label style={labelStyle}>Cor Secundária</label>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <input type="color" aria-label="Cor secundária" value={accent} onChange={e => setAccent(e.target.value)}
              style={{ width: 36, height: 36, border: 'none', background: 'none', cursor: 'pointer', padding: 0 }} />
            <span style={{ fontSize: 12, color: 'var(--text2)', fontFamily: 'var(--font-body)' }}>{accent}</span>
          </div>
        </div>
      </div>

      {/* Logo Upload */}
      <div>
        <label style={labelStyle}>Logo do Time (opcional)</label>
        {logoError && <div style={{ color: 'var(--red)', fontSize: 12, marginBottom: 6 }}>{logoError}</div>}
        <input ref={fileInputRef} type="file" accept={LOGO_TYPES.join(',')} onChange={handleLogoUpload}
          style={{ display: 'none' }} />
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {logoUrl && (
            <img src={logoUrl} alt="Logo" onError={e => (e.currentTarget.style.display = 'none')}
              style={{ width: 44, height: 44, objectFit: 'contain', borderRadius: 'var(--radius)', border: '1px solid var(--border)' }} />
          )}
          <button onClick={() => fileInputRef.current?.click()} disabled={uploading} style={{
            background: 'var(--bg3)', border: '1px solid var(--border)', borderRadius: 'var(--radius)',
            color: 'var(--text2)', fontSize: 12, fontWeight: 600, padding: '8px 16px',
            cursor: uploading ? 'wait' : 'pointer', fontFamily: 'var(--font-body)'
          }}>
            {uploading ? 'Enviando...' : logoUrl ? 'Trocar Logo' : 'Carregar Logo'}
          </button>
          {logoUrl && (
            <button onClick={() => setLogoUrl('')} style={{
              background: 'none', border: 'none', color: 'var(--red)', fontSize: 12,
              cursor: 'pointer', opacity: 0.7
            }}>Remover</button>
          )}
        </div>
      </div>

      {/* Players */}
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <label style={{ ...labelStyle, marginBottom: 0 }}>Elenco</label>
          <button onClick={addPlayer} style={{
            background: 'var(--green-dim)', border: '1px solid var(--green)', borderRadius: 'var(--radius)',
            color: 'var(--green)', fontSize: 12, fontWeight: 600, padding: '4px 12px',
            cursor: 'pointer', fontFamily: 'var(--font-body)'
          }}>+ Jogador</button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 200, overflowY: 'auto' }}>
          {players.map((p, i) => (
            <div key={i} style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <input value={p.number} onChange={e => updatePlayer(i, 'number', e.target.value)}
                aria-label={`Número do jogador ${i + 1}`} placeholder="Nº" style={{ ...inputStyle, width: 50, flex: 'none', textAlign: 'center' }} maxLength={3} />
              <input value={p.name} onChange={e => updatePlayer(i, 'name', e.target.value)}
                aria-label={`Nome do jogador ${i + 1}`} placeholder="Nome do jogador" style={{ ...inputStyle, flex: 1 }} />
              <button aria-label={`Remover jogador ${i + 1}`} onClick={() => removePlayer(i)} style={{
                background: 'none', border: 'none', color: 'var(--red)',
                cursor: 'pointer', padding: '2px 6px', opacity: 0.6,
                display: 'flex', alignItems: 'center'
              }}><X size={15} /></button>
            </div>
          ))}
        </div>
      </div>

      {/* Actions */}
      <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
        <button onClick={onCancel} style={{
          flex: 1, padding: '10px', borderRadius: 'var(--radius)', border: '1px solid var(--border)',
          background: 'var(--bg3)', color: 'var(--text2)', fontSize: 13, fontWeight: 600,
          cursor: 'pointer', fontFamily: 'var(--font-body)'
        }}>Cancelar</button>
        <button onClick={handleSave} disabled={saving || !name.trim()} style={{
          flex: 1, padding: '10px', borderRadius: 'var(--radius)', border: 'none',
          background: saving || !name.trim() ? 'var(--bg3)' : 'var(--green)',
          color: saving || !name.trim() ? 'var(--text3)' : 'var(--green-text)', fontSize: 13, fontWeight: 700,
          cursor: saving || !name.trim() ? 'not-allowed' : 'pointer', fontFamily: 'var(--font-body)',
          letterSpacing: 0.5
        }}>
          {saving ? 'Salvando...' : team ? 'Salvar Alterações' : 'Criar Time'}
        </button>
      </div>
    </div>
  );
}

const labelStyle: React.CSSProperties = {
  fontSize: 12, fontWeight: 600, letterSpacing: 1, color: 'var(--text3)',
  fontFamily: 'var(--font-body)', textTransform: 'uppercase', display: 'block', marginBottom: 4,
};
