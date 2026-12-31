const pad = (n: number) => String(n).padStart(2, '0')
const stamp = (date: Date) => date.getFullYear() + pad(date.getMonth() + 1) + pad(date.getDate()) + 'T' + pad(date.getHours()) + pad(date.getMinutes()) + '00'
const escape = (text: string) => text.replace(/[\\;,]/g, mark => '\\' + mark)

/** A calendar file for a planned visit. The phone's own calendar does the reminding, so the app needs no account or push permission. */
export function visitFile(visit: { id: string; day: string; time: string }, title: string, minutes: number, now = new Date()) {
  const start = new Date(visit.day + 'T' + visit.time + ':00')
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Set Relay//EN', 'BEGIN:VEVENT',
    'UID:' + visit.id + '@set-relay', 'DTSTAMP:' + stamp(now), 'DTSTART:' + stamp(start), 'DTEND:' + stamp(new Date(start.getTime() + minutes * 60000)),
    'SUMMARY:' + escape(title), 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + escape(title), 'TRIGGER:-PT1H', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR', '',
  ].join('\r\n')
}

export function saveVisitFile(...details: Parameters<typeof visitFile>) {
  const url = URL.createObjectURL(new Blob([visitFile(...details)], { type: 'text/calendar' }))
  const link = Object.assign(document.createElement('a'), { href: url, download: 'set-relay-visit.ics' })
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 10000)
}
