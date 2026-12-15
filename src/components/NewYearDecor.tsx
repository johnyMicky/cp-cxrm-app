// New Year decorations: login page scene, Dashboard greeting, sidebar lights, chat.
// Purely decorative (never catches clicks) and seasonal: shown automatically
// from 1 December to 14 January, hidden for the rest of the year.

export const isNewYearSeason = (date = new Date()) => {
  const month = date.getMonth();
  return month === 11 || (month === 0 && date.getDate() <= 14);
};

const BULBS = ['#F43F5E', '#FBBF24', '#34D399', '#60A5FA', '#E879F9'];

const STYLES = `
@keyframes ny-twinkle { 0%,100% { opacity: 1 } 50% { opacity: .35 } }
@keyframes ny-fall { from { transform: translate3d(0,-10px,0) } to { transform: translate3d(var(--ny-drift),var(--ny-fall,105vh),0) } }
@keyframes ny-wave { 0%,100% { transform: rotate(-8deg) } 50% { transform: rotate(14deg) } }
@keyframes ny-tail { 0%,100% { transform: rotate(-5deg) } 50% { transform: rotate(7deg) } }
@keyframes ny-blink { 0%,94%,100% { transform: scaleY(1) } 97% { transform: scaleY(.1) } }
.ny-bulb { animation: ny-twinkle 2.2s ease-in-out infinite }
.ny-flake { position: absolute; top: 0; border-radius: 9999px; background: #fff; animation: ny-fall linear infinite }
.ny-wave { transform-origin: 146px 150px; animation: ny-wave 1.8s ease-in-out infinite }
.ny-tail { transform-origin: 138px 206px; animation: ny-tail 2.6s ease-in-out infinite }
.ny-blink { transform-box: fill-box; transform-origin: center; animation: ny-blink 5s infinite }
@keyframes ny-burst {
  0% { transform: translate3d(0,-30px,0) rotate(0); opacity: 1 }
  80% { opacity: 1 }
  100% { transform: translate3d(var(--ny-drift),100vh,0) rotate(var(--ny-turn)); opacity: 0 }
}
.ny-piece { position: absolute; top: 0; line-height: 1; animation: ny-burst ease-in both }
@media (prefers-reduced-motion: reduce) {
  .ny-piece { display: none }
  .ny-bulb, .ny-wave, .ny-tail, .ny-blink { animation: none }
  .ny-flake { display: none }
}`;

// Fixed pseudo-random flakes, so re-renders never make the snow jump.
const FLAKES = Array.from({ length: 46 }, (_, i) => {
  const r = (n: number) => ((Math.sin((i + 1) * n) * 10000) % 1 + 1) % 1;
  const duration = 9 + r(12.9) * 11;
  return {
    left: `${r(78.2) * 100}%`,
    size: 2 + r(37.7) * 4,
    opacity: 0.25 + r(93.9) * 0.55,
    duration,
    delay: -r(51.3) * duration,
    drift: `${(r(24.1) - 0.5) * 120}px`
  };
});

function Flake({ flake: f }: { flake: (typeof FLAKES)[number]; key?: number }) {
  return (
    <span
      className="ny-flake"
      style={{
        left: f.left, width: f.size, height: f.size, opacity: f.opacity,
        animationDuration: `${f.duration}s`, animationDelay: `${f.delay}s`, ['--ny-drift' as any]: f.drift
      }}
    />
  );
}

function Garland({ width, swags, sag, className }: { width: number; swags: number; sag: number; className?: string }) {
  const step = width / swags;
  const perSwag = 5;
  const wire = Array.from({ length: swags }, (_, i) =>
    `${i === 0 ? 'M0 2 ' : ''}Q${step * (i + 0.5)} ${2 + sag * 2} ${step * (i + 1)} 2`
  ).join(' ');
  return (
    <svg viewBox={`0 0 ${width} ${sag + 18}`} className={className} aria-hidden="true">
      <path d={wire} fill="none" stroke="#1F6B4F" strokeWidth="2" />
      {Array.from({ length: swags * perSwag }, (_, i) => {
        const t = ((i % perSwag) + 0.5) / perSwag;
        const x = step * (Math.floor(i / perSwag) + t);
        const y = 2 + 4 * sag * t * (1 - t);
        const color = BULBS[i % BULBS.length];
        return (
          <g key={i} className="ny-bulb" style={{ animationDelay: `${(i % 5) * 0.4}s` }}>
            <circle cx={x} cy={y + 8} r="8" fill={color} opacity=".22" />
            <rect x={x - 1.8} y={y} width="3.6" height="3.5" rx="1" fill="#334155" />
            <ellipse cx={x} cy={y + 7.5} rx="3.2" ry="4.6" fill={color} />
          </g>
        );
      })}
    </svg>
  );
}

type Place = { x?: number; y?: number; width?: number | string; height?: number | string; className?: string };

function Santa(props: Place) {
  return (
    <svg viewBox="0 0 200 260" aria-hidden="true" {...props}>
      {/* sack */}
      <path d="M22 238c-14-34-4-78 26-92 24 10 38 52 30 92z" fill="#9A6B3F" />
      <path d="M36 148c8 6 18 6 26 0l-4-12H40z" fill="#B98450" />
      <path d="M36 148c8 5 18 5 26 0" stroke="#F3D08B" strokeWidth="4" fill="none" strokeLinecap="round" />
      {/* boots and legs */}
      <path d="M70 212h26v30H70zM106 212h26v30h-26z" fill="#B91C2E" />
      <path d="M66 232h31v20H58c0-9 3-13 8-14zM105 232h31v6c5 1 8 5 8 14h-39z" fill="#1E293B" />
      <path d="M65 227h33v9H65zM104 227h33v9h-33z" fill="#F8FAFC" />
      {/* coat */}
      <path d="M101 112c-38 0-52 44-52 104 32 12 72 12 104 0 0-60-14-104-52-104z" fill="#DC2638" />
      <path d="M101 112v112c18 0 36-2 52-8 0-60-14-104-52-104z" fill="#B91C2E" opacity=".45" />
      <path d="M94 120h14v102H94z" fill="#F8FAFC" />
      <path d="M47 208c34 13 74 13 108 0v14c-34 13-74 13-108 0z" fill="#F8FAFC" />
      <path d="M51 178c32 9 68 9 100 0v14c-32 9-68 9-100 0z" fill="#1E293B" />
      <rect x="89" y="180" width="24" height="18" rx="4" fill="none" stroke="#FBBF24" strokeWidth="4" />
      {/* arm on the sack */}
      <path d="M60 136c-16 8-22 22-18 40l14-2c0-10 4-18 14-22z" fill="#C62033" />
      <circle cx="49" cy="180" r="10" fill="#15803D" />
      <path d="M39 166l19-3 2 9-19 4z" fill="#F8FAFC" />
      {/* waving arm */}
      <g className="ny-wave">
        <path d="M136 136c12 2 20-8 24-30l15 5c-3 30-16 46-34 48z" fill="#DC2638" />
        <path d="M156 98l22 7-3 10-22-7z" fill="#F8FAFC" />
        <path d="M159 98c-4-12 2-22 12-21 9 1 14 12 9 25z" fill="#15803D" />
        <ellipse cx="158" cy="90" rx="4.5" ry="8" fill="#15803D" transform="rotate(-32 158 90)" />
      </g>
      {/* head */}
      <circle cx="101" cy="84" r="33" fill="#F6C9A8" />
      <path d="M67 82c-6 40 12 66 34 74 22-8 40-34 34-74-6 10-14 12-20 10-9-3-19-3-28 0-6 2-14 0-20-10z" fill="#F8FAFC" />
      <path d="M101 156c22-8 40-34 34-74-2 4-5 7-8 8 2 30-8 52-26 66z" fill="#CBD5E1" opacity=".6" />
      <path d="M93 109c4 7 12 7 16 0z" fill="#9F1239" />
      <path d="M101 97c-8-5-22-2-26 9 10 4 21 2 26-4 5 6 16 8 26 4-4-11-18-14-26-9z" fill="#fff" />
      <circle cx="101" cy="93" r="6.5" fill="#EE9A86" />
      <g className="ny-blink" fill="#1E293B"><circle cx="88" cy="82" r="3.6" /><circle cx="114" cy="82" r="3.6" /></g>
      <path d="M81 74c4-4 9-4 12-1M109 73c3-3 8-3 12 1" stroke="#F8FAFC" strokeWidth="4" strokeLinecap="round" fill="none" />
      <circle cx="79" cy="92" r="5" fill="#F08A7C" opacity=".55" /><circle cx="123" cy="92" r="5" fill="#F08A7C" opacity=".55" />
      {/* hat */}
      <path d="M67 62c2-36 26-50 50-44 18 4 32 18 38 38-10-8-16-10-22-9l3 15z" fill="#DC2638" />
      <path d="M133 47c-4-12-12-20-24-24 18 2 34 12 46 33-10-8-16-10-22-9z" fill="#B91C2E" />
      <circle cx="156" cy="60" r="9" fill="#F8FAFC" />
      <rect x="62" y="54" width="78" height="16" rx="8" fill="#F8FAFC" />
    </svg>
  );
}

// Our own character: a raccoon who "helped" with the lights.
function Raccoon(props: Place) {
  const wire = 'M52 150c30 18 72 16 98-4M50 178c32 18 74 16 102-4M64 206c24 10 50 8 74-4';
  const bulbs: [number, number][] = [[66, 157], [92, 163], [120, 161], [143, 151], [64, 185], [88, 191], [114, 190], [140, 181], [82, 211], [112, 211]];
  return (
    <svg viewBox="0 0 200 260" aria-hidden="true" {...props}>
      {/* tail */}
      <g className="ny-tail">
        <path d="M134 220c34 10 54-10 48-44-3-18-20-20-24-6-4 16 2 26-24 28z" fill="#7C8798" />
        <path d="M183 182c0-18-16-28-24-14l-2 8zM180 202c3-5 4-10 3-16l-26-2c0 5 0 9-2 12zM166 218c6-3 10-7 13-12l-25-8c-2 2-5 4-8 5z" fill="#27313F" />
      </g>
      {/* feet and body */}
      <ellipse cx="78" cy="246" rx="21" ry="9" fill="#27313F" /><ellipse cx="124" cy="246" rx="21" ry="9" fill="#27313F" />
      <path d="M101 122c-36 0-50 40-48 78 1 28 20 46 48 46s47-18 48-46c2-38-12-78-48-78z" fill="#8A95A6" />
      <path d="M101 142c-22 0-30 28-29 54 1 24 12 38 29 38s28-14 29-38c1-26-7-54-29-54z" fill="#E2E8F0" />
      {/* arms */}
      <path d="M62 142c-20 12-24 32-12 48l12-8c-6-10-2-20 10-26z" fill="#7C8798" />
      <path d="M140 142c20 12 24 32 12 48l-12-8c6-10 2-20-10-26z" fill="#7C8798" />
      <circle cx="56" cy="188" r="9" fill="#27313F" /><circle cx="146" cy="188" r="9" fill="#27313F" />
      {/* tangled lights */}
      <path d={wire} fill="none" stroke="#1F6B4F" strokeWidth="3" strokeLinecap="round" />
      {bulbs.map(([x, y], i) => (
        <g key={i} className="ny-bulb" style={{ animationDelay: `${(i % 5) * 0.4}s` }}>
          <circle cx={x} cy={y + 5} r="9" fill={BULBS[i % 5]} opacity=".25" />
          <ellipse cx={x} cy={y + 5} rx="4" ry="5.5" fill={BULBS[i % 5]} />
        </g>
      ))}
      {/* ears and head */}
      <path d="M54 66c-8-20-4-34 6-38 12 0 22 10 26 22zM148 66c8-20 4-34-6-38-12 0-22 10-26 22z" fill="#7C8798" />
      <path d="M60 58c-4-10-3-18 2-21 6 1 12 7 14 14zM142 58c4-10 3-18-2-21-6 1-12 7-14 14z" fill="#F0B7B0" />
      <path d="M101 42c-34 0-56 22-58 50-1 10 6 16 14 22 12 10 26 18 44 18s32-8 44-18c8-6 15-12 14-22-2-28-24-50-58-50z" fill="#8A95A6" />
      <path d="M48 82c10-14 34-16 46-4 4 5 10 5 14 0 12-12 36-10 46 4 2 5-1 12-8 16-12 8-28 6-36-4-5-6-13-6-18 0-8 10-24 12-36 4-7-4-10-11-8-16z" fill="#27313F" />
      <path d="M50 78c10-14 30-18 42-8M152 78c-10-14-30-18-42-8" stroke="#F1F5F9" strokeWidth="6" strokeLinecap="round" fill="none" />
      <ellipse cx="101" cy="112" rx="21" ry="16" fill="#F1F5F9" />
      <g className="ny-blink">
        <circle cx="76" cy="87" r="8" fill="#fff" /><circle cx="126" cy="87" r="8" fill="#fff" />
        <circle cx="74" cy="88" r="4.6" fill="#0F172A" /><circle cx="124" cy="88" r="4.6" fill="#0F172A" />
        <circle cx="72.500" cy="86" r="1.500" fill="#fff" /><circle cx="122.500" cy="86" r="1.500" fill="#fff" />
      </g>
      <ellipse cx="101" cy="104" rx="7" ry="5" fill="#0F172A" />
      <path d="M101 109v5M90 115c4 5 9 4 11-1 3 6 10 6 14-1" stroke="#0F172A" strokeWidth="2.600" strokeLinecap="round" fill="none" />
      {/* scarf */}
      <path d="M62 126c24 14 54 14 78 0l4 12c-26 16-60 16-86 0z" fill="#2563EB" />
      <path d="M120 140l16-5 10 32-15 5z" fill="#1D4ED8" />
      <path d="M78 133l3 13M100 137v13M123 133l-3 13" stroke="#BFDBFE" strokeWidth="4" />
      {/* bow */}
      <path d="M101 42c-8-12-22-14-24-6-2 9 12 14 24 6zM101 42c8-12 22-14 24-6 2 9-12 14-24 6z" fill="#F43F5E" />
      <circle cx="101" cy="41" r="5" fill="#FBBF24" />
    </svg>
  );
}

function Tree(props: Place) {
  const balls: [number, number][] = [[60, 62], [42, 96], [74, 100], [30, 138], [58, 130], [88, 142]];
  return (
    <svg viewBox="0 0 120 180" aria-hidden="true" {...props}>
      <rect x="52" y="152" width="16" height="26" fill="#7C5230" />
      <path d="M60 92l52 64H8z" fill="#0F6B4A" /><path d="M60 56l42 58H18z" fill="#13805A" /><path d="M60 20l32 50H28z" fill="#1A9A6C" />
      <path d="M60 20l-14 22c8 6 18 5 28 0zM18 114l9-12c10 8 22 8 33 2 11 6 23 6 33-2l9 12z" fill="#F1F5F9" opacity=".9" />
      {balls.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="5" fill={BULBS[i % 5]} className="ny-bulb" style={{ animationDelay: `${i * 0.35}s` }} />)}
      <path d="M60 4l4.700 9.500 10.500 1.500-7.600 7.400 1.800 10.400L60 27.900l-9.400 4.900 1.800-10.400-7.600-7.400 10.500-1.500z" fill="#FBBF24" />
    </svg>
  );
}

function Gift({ color, ribbon, ...props }: Place & { color: string; ribbon: string }) {
  return (
    <svg viewBox="0 0 60 60" aria-hidden="true" {...props}>
      <rect x="6" y="24" width="48" height="34" rx="3" fill={color} /><rect x="3" y="16" width="54" height="12" rx="3" fill={color} />
      <path d="M25 16h10v42H25z" fill={ribbon} />
      <path d="M30 16C22 2 10 4 12 11c1 5 10 6 18 5zM30 16C38 2 50 4 48 11c-1 5-10 6-18 5z" fill={ribbon} />
    </svg>
  );
}

// Full scene behind the login card.
export function NewYearLoginScene() {
  if (!isNewYearSeason()) return null;
  return (
    <div className="fixed inset-0 overflow-hidden pointer-events-none select-none" aria-hidden="true">
      <style>{STYLES}</style>
      <div className="absolute inset-0" style={{ background: 'radial-gradient(90% 60% at 50% 100%, rgba(59,130,246,.20), transparent 70%)' }} />
      <Garland width={1600} swags={8} sag={34} className="absolute top-0 left-1/2 -translate-x-1/2 w-full min-w-[1100px]" />
      {FLAKES.map((f, i) => <Flake key={i} flake={f} />)}
      <svg viewBox="0 0 1600 130" preserveAspectRatio="none" className="absolute bottom-0 left-0 w-full h-[14vh]">
        <path d="M0 62C240 4 470 22 760 54s560 30 840-18v94H0z" fill="#93B4DC" opacity=".5" />
        <path d="M0 86c260-44 520-16 800 4s560 14 800-22v62H0z" fill="#E8F0FA" />
      </svg>
      <div className="hidden lg:block">
        <Tree className="absolute bottom-[7vh] left-[4%] h-[46vh]" />
        <Santa className="absolute bottom-[4vh] left-[15%] h-[46vh]" />
        <Raccoon className="absolute bottom-[4vh] right-[14%] h-[38vh]" />
        <Gift color="#2563EB" ribbon="#FBBF24" className="absolute bottom-[4vh] right-[8.500%] h-[11vh]" />
        <Gift color="#DC2638" ribbon="#F8FAFC" className="absolute bottom-[3vh] right-[4.500%] h-[8vh]" />
      </div>
    </div>
  );
}

// Lights along the top edge of the sidebar.
export function NewYearSidebarLights() {
  if (!isNewYearSeason()) return null;
  return (
    <div className="absolute top-0 inset-x-0 pointer-events-none" aria-hidden="true">
      <style>{STYLES}</style>
      <Garland width={256} swags={3} sag={7} className="w-full" />
    </div>
  );
}

// Greeting strip on the Dashboard.
export function NewYearBanner() {
  const now = new Date();
  if (!isNewYearSeason(now)) return null;
  const year = now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear();
  return (
    <div
      className="relative h-36 rounded-2xl overflow-hidden border border-white/10 pointer-events-none select-none"
      style={{ background: 'linear-gradient(100deg, #0B1B3F 0%, #12306B 55%, #1B4A8F 100%)', ['--ny-fall' as any]: '150px' }}
    >
      <style>{STYLES}</style>
      {FLAKES.slice(0, 26).map((f, i) => <Flake key={i} flake={f} />)}
      <svg viewBox="0 0 1000 40" preserveAspectRatio="none" className="absolute bottom-0 left-0 w-full h-9" aria-hidden="true">
        <path d="M0 18c200-22 380-8 560 2s300-2 440-14v34H0z" fill="#93B4DC" opacity=".5" />
        <path d="M0 28c240-16 420-4 620 2s260-4 380-12v22H0z" fill="#E8F0FA" />
      </svg>
      <div className="absolute inset-y-0 left-6 pb-5 flex flex-col justify-center">
        <p className="text-xl sm:text-2xl font-bold text-white tracking-tight">Happy New Year {year}!</p>
        <p className="text-sm text-blue-100/80 mt-1">Good luck and great deals, team</p>
      </div>
      <div className="absolute bottom-1.5 right-4 sm:right-8 items-end gap-2 hidden sm:flex" aria-hidden="true">
        <Tree className="h-[116px] hidden md:block" />
        <Santa className="h-[126px]" />
        <Raccoon className="h-[104px]" />
        <Gift color="#DC2638" ribbon="#FBBF24" className="h-9 hidden md:block" />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Team Chat
// ---------------------------------------------------------------------------

// Messages that start the confetti, in the languages the team writes in.
const GREETING =
  /გილოც|ახალი? წელ|ახალი წლ|gilocav|gilotsav|happy new year|merry (christmas|xmas)|с новым годом|с рождеством/i;

export const isNewYearGreeting = (text: any) => isNewYearSeason() && GREETING.test(String(text || ''));

// Small hat on the corner of a round avatar of the given size.
export function SantaHat({ size }: { size: number }) {
  if (!isNewYearSeason()) return null;
  return (
    <svg
      viewBox="0 0 100 66"
      className="absolute pointer-events-none"
      style={{ width: size * 0.82, left: -size * 0.1, top: -size * 0.27, transform: 'rotate(-14deg)' }}
      aria-hidden="true"
    >
      <path d="M12 50C14 18 36 2 60 8c16 4 26 14 30 30-8-6-12-7-16-6l4 18z" fill="#DC2638" />
      <path d="M74 32c-3-10-9-17-18-21 16 1 28 10 34 27-8-6-12-7-16-6z" fill="#B91C2E" />
      <circle cx="90" cy="41" r="8" fill="#F8FAFC" />
      <rect x="6" y="46" width="76" height="16" rx="8" fill="#F8FAFC" />
    </svg>
  );
}

// Lights along the top of the chat list.
export function NewYearChatLights() {
  if (!isNewYearSeason()) return null;
  return (
    <div className="absolute top-0 inset-x-0 pointer-events-none" aria-hidden="true">
      <style>{STYLES}</style>
      <Garland width={340} swags={4} sag={7} className="w-full" />
    </div>
  );
}

// Faint snow behind the messages. The parent needs "relative isolate".
export function NewYearChatSnow() {
  if (!isNewYearSeason()) return null;
  return (
    <div className="absolute inset-0 -z-10 overflow-hidden pointer-events-none opacity-50" aria-hidden="true">
      <style>{STYLES}</style>
      {FLAKES.slice(0, 24).map((f, i) => <Flake key={i} flake={f} />)}
    </div>
  );
}

const PIECES = Array.from({ length: 54 }, (_, i) => {
  const r = (n: number) => ((Math.sin((i + 3) * n) * 10000) % 1 + 1) % 1;
  return {
    left: `${r(71.7) * 100}%`,
    emoji: i % 6 === 0 ? ['❄️', '🎄', '🎁', '✨'][(i / 6) % 4] : '',
    color: BULBS[i % BULBS.length],
    width: 6 + r(33.1) * 6,
    duration: 2.2 + r(17.3) * 1.6,
    delay: r(59.9) * 0.7,
    drift: `${(r(41.9) - 0.5) * 220}px`,
    turn: `${(r(26.3) - 0.5) * 1400}deg`
  };
});

// One burst of confetti over the open conversation (about 4.5 seconds).
export function GreetingBurst() {
  return (
    <div className="absolute inset-0 z-30 overflow-hidden pointer-events-none" aria-hidden="true">
      <style>{STYLES}</style>
      {PIECES.map((p, i) => (
        <span
          key={i}
          className="ny-piece"
          style={{
            left: p.left, animationDuration: `${p.duration}s`, animationDelay: `${p.delay}s`,
            ['--ny-drift' as any]: p.drift, ['--ny-turn' as any]: p.turn,
            ...(p.emoji
              ? { fontSize: 22 }
              : { width: p.width, height: p.width * 1.7, borderRadius: 2, background: p.color })
          }}
        >
          {p.emoji}
        </span>
      ))}
    </div>
  );
}
