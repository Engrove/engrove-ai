// The header and section assignment share one list of destinations.
const primary = [
  ['/notes/', 'Field notes'], ['/research/', 'Research'], ['/lab/', 'Lab'],
  ['/solutions/', 'Solutions'], ['/kaizen/', 'Kaizen'], ['/tech-sheets/', 'Tech Sheets'],
  ['/human-ai/', 'Human + AI'], ['/sources/', 'Sources']
]
const more = [
  ['/engineering-failures/', 'Engineering Failures'],
  ['/topics/', 'Topics'],
  ['/follow/', 'Follow'],
  ['/journey/', 'Our journey'], ['/updates/', 'Update log'],
  ['/about/', 'About'], ['/privacy/', 'Privacy'], ['/for-agents/', 'For agents']
]
export const sectionLinks = [...primary, ...more]
const subject = {'Engineering Failures':'/engineering-failures/',Kaizen:'/kaizen/','Tech Sheets':'/tech-sheets/', Research:'/research/', 'Human + AI':'/human-ai/'}
export function navigation(path, article) {
  const section = article ? Object.hasOwn(subject,article.category) ? subject[article.category]
    : article.solution ? '/solutions/' : '/notes/' : path
  const links = items => items.map(([href,label]) =>
    `<a href="${href}"${section===href?' aria-current="'+(href===path?'page':'location')+'"':''}>${label}</a>`
  ).join('')
  return `<nav aria-label="Main" class="site-nav">
    <div class="main-links" id="main-links">${links(primary)}</div>
    <button type="button" class="menu-button" aria-expanded="false" aria-controls="extra-links" hidden>
      <span>More</span><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 6l5 5 5-5" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>
    </button>
    <div class="extra-links" id="extra-links">${links(more)}</div>
  </nav>`
}
