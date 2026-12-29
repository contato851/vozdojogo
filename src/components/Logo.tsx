import logoSrc from '@/assets/logo-voz-do-jogo.png';

interface LogoProps {
  size?: 'sm' | 'md' | 'lg';
  animated?: boolean;
}

const heights = { sm: 20, md: 30, lg: 48 };

export default function Logo({ size = 'md', animated = true }: LogoProps) {
  return (
    <img
      src={logoSrc}
      alt="Voz do Jogo"
      style={{
        height: heights[size],
        width: 'auto',
        maxWidth: '100%',
        display: 'block',
        ...(animated ? { animation: 'vdj-pop var(--dur-base) var(--ease-out) both' } : {}),
      }}
    />
  );
}
