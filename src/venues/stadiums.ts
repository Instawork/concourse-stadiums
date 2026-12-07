export const stadiumEdition = {
  slug: 'stadiums',
  name: 'Stadiums',
  number: '01',
  guide: '/field-guide/index.html',
  pdf: '/field-guide/stadium-field-guide.pdf',
} as const

// An illustrative football match, not a live venue feed or performance claim.
export const calls = [
  {
    id: 'crew-call', name: 'Crew call', clock: 'T−4 h',
    headline: 'Set call times by gate.',
    body: 'Match stewards to the posts they’re trained for. Give each person a meeting point and the name of the zone lead checking them in.',
    handoff: 'The duty manager hands the roster to the zone leads.',
    mapLabel: 'Staff check-in', zone: 'Crew check-in',
  },
  {
    id: 'gates-open', name: 'Gates open', clock: 'T−90 min',
    headline: 'Cover the first rush.',
    body: 'Match check-ins to the plan while there’s still time to move a floater. Keep accessible entrances staffed as queues build outside the turnstiles.',
    handoff: 'Entry leads confirm coverage with guest services.',
    mapLabel: 'Entry gates', zone: 'Gate coverage',
  },
  {
    id: 'half-time', name: 'Half-time', clock: 'T+45 min',
    headline: 'Follow the crowd.',
    body: 'The rush moves from the bowl to the kiosks. Stagger breaks and send relief to the busy stands without leaving an aisle unattended.',
    handoff: 'Concession leads call in relief before releasing breaks.',
    mapLabel: 'Concessions', zone: 'Relief coverage',
  },
  {
    id: 'last-out', name: 'Last out', clock: 'Post-match',
    headline: 'Close the shift properly.',
    body: 'Clear the bowl in sections, hand each zone to the reset crew and reconcile actual hours. Give tomorrow’s opener the notes that matter.',
    handoff: 'Facilities signs off each zone with the duty manager.',
    mapLabel: 'Stands & exits', zone: 'Zone handback',
  },
] as const

export type CallId = typeof calls[number]['id']

export const crews = [
  {
    id: 'entry', name: 'Entry & guest services', pass: 'Guest services',
    zone: 'Gates & aisles', code: 'GS', series: '01',
    text: 'Give each steward a gate, a lead and a relief plan. Keep accessible entrances covered through breaks.',
  },
  {
    id: 'concessions', name: 'Food & beverage', pass: 'Concessions',
    zone: 'Kiosks & clubs', code: 'FB', series: '02',
    text: 'Staff each stand around the half-time queue. Match people to trained roles, stagger meal breaks and name a relief runner before kickoff.',
  },
  {
    id: 'facilities', name: 'Facilities & changeover', pass: 'Facilities',
    zone: 'Bowl & concourse', code: 'FC', series: '03',
    text: 'Sequence cleaning, maintenance and reset crews behind the last departing fan. Record the handback and flag anything the next shift needs to know.',
  },
] as const

export type Crew = typeof crews[number]
