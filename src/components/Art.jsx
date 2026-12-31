import { msg } from '../locale.js'
export function Mark() {
  return (
    <svg
      viewBox="0 0 46 38"
      width="40"
      height="36"
      className="mark"
      aria-hidden="true"
      fill="none"
      strokeLinecap="round"
      strokeWidth="7"
    >
      <path stroke="var(--orange)" d="M5 31C21 31 23 7 41 7" />
      <path stroke="var(--paper)" strokeWidth="13" d="M5 7C21 7 23 31 41 31" />
      <path stroke="var(--accent)" d="M5 7C21 7 23 31 41 31" />
    </svg>
  )
}

export function TicketArt({ closeup = false }) {
  const edge =
    'M9 0H180Q189 0 189 9V34a11 11 0 0 0 0 22V81Q189 90 180 90H9Q0 90 0 81V56a11 11 0 0 0 0-22V9Q0 0 9 0'
  const star = 'M0-10Q1-1 10 0Q1 1 0 10Q-1 1-10 0Q-1-1 0-10'
  return (
    <svg viewBox={closeup ? '60 0 260 158' : '0 0 380 158'} className="art" aria-hidden="true">
      <defs>
        <linearGradient id="ink" x2=".9" y2="1">
          <stop stopColor="#5489ff" />
          <stop offset=".65" stopColor="#2458ea" />
          <stop offset="1" stopColor="#234ac7" />
        </linearGradient>
        <clipPath id="cut">
          <path d={edge} />
        </clipPath>
        <pattern id="fine" patternUnits="userSpaceOnUse" width="4" height="4">
          <circle fill="#fff" cx="1" cy="1" r=".65" />
        </pattern>
      </defs>
      <g fill="none" strokeWidth="1.5">
        <path
          d="M6 105C71 122 115 13 200 50S309 121 374 53"
          stroke="var(--accent)"
          opacity=".58"
          strokeDasharray="5 5"
        />
        <path
          d="M38 64C109 47 114 165 207 121S312 34 355 102"
          stroke="var(--orange)"
          opacity=".85"
          strokeDasharray="5 5"
        />
      </g>
      <path transform="translate(72,42) scale(1.08)" d={star} fill="var(--accent)" />
      <path transform="translate(307,112) scale(1.2)" d={star} fill="var(--orange)" />
      <path transform="translate(330,93) scale(.55)" d={star} fill="var(--accent)" />
      <path transform="translate(56,118) scale(.68)" d={star} fill="var(--orange)" />
      <g transform="translate(100,34) rotate(-11 94 45)">
        <path className="ticket-shadow" d={edge} fill="#153991" transform="translate(-1 4)" />
        <path d={edge} fill="url(#ink)" />
        <g clipPath="url(#cut)">
          <path d="M-10-5h90L-5 100" fill="url(#fine)" opacity=".42" />
          {Array.from({ length: 16 }, (_, i) => (
            <path
              d={`M${30 + 4 * i} 103 Q${118 + 3 * i} ${92 - i * 2} ${98 + i * 4} -12`}
              key={i}
              fill="none"
              stroke="white"
              strokeWidth=".8"
              opacity=".25"
            />
          ))}
          <path d="M142 0H190V90H142" fill="#dfeaff" />
          <path d="M142 0V90" stroke="var(--accent)" strokeDasharray="4 3" strokeWidth="2.8" />
          <path
            d="M6 29V10Q6 6 10 6H135V84H10Q6 84 6 80V61"
            stroke="#cfdbff"
            strokeWidth="1.1"
            fill="none"
          />
        </g>
        <g fill="white" fontFamily="var(--mono)">
          <text x="25" y="25" fontSize="8" letterSpacing="2.4">
            {msg('TAALMEL')}
          </text>
          <text
            x="23"
            y="54"
            fontFamily="var(--heading)"
            fontWeight="800"
            fontSize="20"
            letterSpacing="-.7"
          >
            {msg('ADMIT ONE')}
          </text>
          <text x="25" y="72" fontSize="8.8" letterSpacing="1.6">
            {msg(closeup ? 'SEAT 01' : 'NO. 0001')}
          </text>
          <path d={star} transform="translate(118,21) scale(.65)" />
        </g>
        {Array.from({ length: 25 }, (_, i) => (
          <path
            key={i}
            d={`M152 ${12 + i * 2.72}h19`}
            stroke="#142b65"
            strokeWidth={[1, 1.9, 0.65, 2.2, 0.7][i % 5]}
          />
        ))}
      </g>
    </svg>
  )
}
export function Buyer({ id }) {
  return <span className={'buyer ' + id}>{id}</span>
}
