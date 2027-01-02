;(() => {
  'use strict'
  const {ga, clarity, skip, noticeSeconds} = document.currentScript.dataset
  const domain = 'ai.engroveaudio.com'
  const production = location.origin === 'https://' + domain
  const hasGA = production && /^G-[A-Z0-9]{4,24}$/.test(ga || '')
  const hasClarity = production && /^[a-z0-9]{4,32}$/i.test(clarity || '')
  const key = 'engroveai.privacy.v1'
  const lifetime = 90 * 86400000
  const off = {ga:false, clarity:false}
  let activeGA = false, activeClarity = false, refreshing = false, timer

  // A failed attempt to withdraw must not reload the same stored approval.
  const pauseKey = key + '.paused'
  const pauseHash = '#analytics-paused'
  let paused = production && location.hash === pauseHash
  if (production) {
    try { paused ||= sessionStorage.getItem(pauseKey) === 'yes' } catch {}
  }
  const warning = document.createElement('p')
  warning.hidden = true
  warning.id = 'measurement-warning'
  warning.setAttribute('role','alert')
  warning.textContent = 'Analytics paused here. Your browser could not save the choice. Clear site data before relying on this change in other tabs or future visits.'
  ;(document.querySelector('main') || document.body).prepend(warning)
  function read() {
    if (!production || paused) return off
    try {
      if (sessionStorage.getItem(pauseKey) === 'yes') return off
      const p = JSON.parse(localStorage.getItem(key))
      if (p && Number.isSafeInteger(p.until) && p.until > Date.now() &&
          p.until <= Date.now() + lifetime && typeof p.ga === 'boolean' &&
          typeof p.clarity === 'boolean') return p
      if (p) localStorage.removeItem(key)
    } catch {}
    return off
  }

  function load(url) {
    const script = document.createElement('script')
    script.async = true
    script.referrerPolicy = 'no-referrer'
    script.src = url
    document.head.append(script)
  }

  // Isolate Google's consent messages from the default data layer.
  function tag() { window.engroveAILayer.push(arguments) }
  const denied = {ad_storage:'denied', ad_user_data:'denied',
    ad_personalization:'denied', analytics_storage:'denied'}
  function startGA() {
    activeGA = true
    window.engroveAILayer = []
    tag('consent', 'default', denied)
    tag('consent', 'update', {...denied, analytics_storage:'granted'})
    tag('js', new Date())
    tag('config', ga, {
      page_location:location.origin + location.pathname, page_referrer:'',
      cookie_domain:domain, cookie_prefix:'engroveai', cookie_path:'/',
      cookie_expires:2592000, cookie_update:false, cookie_flags:'SameSite=Lax;Secure',
      allow_google_signals:false, allow_ad_personalization_signals:false
    })
    load('https://www.googletagmanager.com/gtag/js?id=' + ga + '&l=engroveAILayer')
  }

  function startClarity() {
    activeClarity = true
    window.clarity = function () { (window.clarity.q ||= []).push(arguments) }
    window.clarity('consentv2', {ad_Storage:'denied', analytics_Storage:'denied'})
    load('https://www.clarity.ms/tag/' + clarity)
  }

  function clearGA() {
    // Only the two cookies for this site's GA prefix and measurement ID.
    for (const name of ['engroveai_ga', 'engroveai_ga_' + ga.slice(2)]) {
      document.cookie = name + '=; Path=/; Domain=' + domain + '; Max-Age=0; Secure; SameSite=Lax'
    }
  }

  const panel = document.createElement('dialog')
  panel.id = 'privacy-choices'
  panel.setAttribute('aria-labelledby', 'privacy-heading')
  panel.innerHTML = `
    <form>
      <h2 id="privacy-heading">Privacy choices</h2>
      <p>Both tools are optional. Choose both, neither or just one. You can change your choice here at any time. This browser remembers it for up to 90 days.</p>
      <label><input type="checkbox" name="ga" ${hasGA ? '' : 'disabled'}>
        <span><b>Google Analytics${hasGA ? '' : ' (unavailable)'}</b>
        Count page views with first-party cookies configured for 30 days.</span></label>
      <label><input type="checkbox" name="clarity" ${hasClarity ? '' : 'disabled'}>
        <span><b>Microsoft Clarity${hasClarity ? '' : ' (unavailable)'}</b>
        Study clicks and scrolling with heatmaps and session replay. The site requests text masking and denies analytics and ad storage.</span></label>
      <p>The site skips measurement on URLs with a query string or fragment. <a href="/privacy/">Privacy details</a></p>
      <p role="alert" hidden></p>
      <div>
        <button type="button" value="reject">Reject all</button>
        <button type="button" value="accept" ${hasGA && hasClarity ? '' : 'disabled'}>Accept all</button>
        <button type="submit">Save choices</button>
        <button type="button" value="close">Cancel</button>
      </div>
    </form>`
  document.body.append(panel)
  const form = panel.querySelector('form')
  const error = form.querySelector('[role=alert]')
  const boxes = form.elements
  function reflect(p) {
    boxes.ga.checked = hasGA && p.ga
    boxes.clarity.checked = hasClarity && p.clarity
  }
  const note = document.getElementById('measurement-note')
  let noticeTimer, visible = false, dismissed = false
  function dismiss() {
    clearTimeout(noticeTimer)
    dismissed = true
    if (note) note.hidden = true
  }
  function arm() {
    clearTimeout(noticeTimer)
    if (visible && !dismissed && !document.hidden && !panel.open &&
        !note.matches(':hover, :focus-within')) noticeTimer = setTimeout(dismiss, Number(noticeSeconds)*1000)
  }
  function describe(p, clean) {
    if (!note || dismissed) return
    note.hidden = !production || !clean || !(hasGA && hasClarity) || paused
    if (note.hidden) { clearTimeout(noticeTimer); return }
    const names = [p.ga && 'Google Analytics', p.clarity && 'Microsoft Clarity'].filter(Boolean)
    const summary = names.length
      ? names.join(' and ') + (names.length===1 ? ' is' : ' are') + ' on by default after your opt-in. Turn off in Privacy choices.'
      : p.until ? 'Optional analytics are off by your choice.'
      : 'Google Analytics counts views. Microsoft Clarity records interactions. Both need your permission.'
    note.querySelector('span').textContent = summary
    note.querySelector('[data-pair]').hidden = !!p.until
  }
  function showChoices() {
    clearTimeout(noticeTimer)
    error.hidden = true
    reflect(read())
    panel.showModal()
  }
  if (note && production && hasGA && hasClarity) {
    note.innerHTML = `<span></span><div data-pair><button type="button" value="reject">Reject all</button>
      <button type="button" value="accept">Accept all</button></div>
      <button type="button" value="choose">Privacy choices</button>
      <a href="/privacy/">Details</a>
      <button type="button" value="hide" aria-label="Close notice">×</button>`
    note.querySelector('[value=hide]').onclick = () => {
      dismiss()
      document.querySelector('footer [data-choices]')?.focus({preventScroll:true})
    }
    note.querySelector('[value=choose]').onclick = showChoices
    for (const action of ['accept','reject']) {
      note.querySelector('[value='+action+']').onclick = () => {
        reflect({ga:action==='accept', clarity:action==='accept'})
        save(action==='reject')
        if (!panel.open && !refreshing) note.querySelector('[value=choose]').focus({preventScroll:true})
      }
    }
    for (const type of ['mouseenter','mouseleave','focusin','focusout']) note.addEventListener(type,()=>queueMicrotask(arm))
    document.addEventListener('visibilitychange',arm)
    panel.addEventListener('close',arm)
    if (typeof IntersectionObserver !== 'undefined') {
      new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; arm() }).observe(note)
    }
  }
  function sync() {
    if (refreshing) return
    const p = read()
    warning.hidden = !paused
    clearTimeout(timer)
    if (p.until) timer = setTimeout(sync, Math.min(2147483647, Math.max(0, p.until - Date.now())))
    const clean = skip !== "yes" && !/[?#]/.test(location.href)
    describe(p,clean)
    const allowGA = hasGA && clean && p.ga
    const allowClarity = hasClarity && clean && p.clarity
    if (hasGA && !p.ga) {
      try {
        if (activeGA || /(?:^|;\s*)engroveai_ga[=_]/.test(document.cookie)) clearGA()
      } catch {}
    }
    if ((activeGA && !allowGA) || (activeClarity && !allowClarity)) {
      refreshing = true
      try {
        if (activeGA && !allowGA) {
          window['ga-disable-' + ga] = true
          tag('consent', 'update', denied)
        }
        if (activeClarity && !allowClarity) window.clarity('stop')
      } finally { location.reload() }
      return
    }
    if (allowGA && !activeGA) startGA()
    if (allowClarity && !activeClarity) startClarity()
  }
  function save(reject) {
    const p = {ga:!reject && hasGA && boxes.ga.checked,
      clarity:!reject && hasClarity && boxes.clarity.checked, until:Date.now() + lifetime}
    if (production) {
      try {
        localStorage.setItem(key, JSON.stringify(p))
        sessionStorage.removeItem(pauseKey)
        if (location.hash === pauseHash) history.replaceState(history.state,'',location.pathname+location.search)
        paused = false
      }
      catch {
        paused = true
        try {
          sessionStorage.setItem(pauseKey,'yes')
          if (sessionStorage.getItem(pauseKey)!=='yes') throw Error('Storage unavailable')
        } catch {
          history.replaceState(history.state,'',pauseHash)
        }
        try { localStorage.removeItem(key) } catch {}
        sync()
        if (!panel.open) showChoices()
        error.textContent = 'Could not save your choice. Clear site data in your browser to remove any previous permission.'
        error.hidden = false
        return
      }
    }
    panel.close()
    sync()
  }
  for (const trigger of document.querySelectorAll('[data-choices]')) {
    trigger.setAttribute('aria-haspopup', 'dialog')
    trigger.addEventListener('click', event => {
      event.preventDefault()
      showChoices()
    })
  }
  form.onsubmit = event => { event.preventDefault(); save(false) }
  form.querySelector('[value=reject]').onclick = () => save(true)
  form.querySelector('[value=accept]').onclick = () => {
    if (!hasGA || !hasClarity) return
    reflect({ga:true, clarity:true})
    save(false)
  }
  form.querySelector('[value=close]').onclick = () => panel.close()
  window.addEventListener('storage', e => {
    if (e.key === key || e.key === null) {
      if (panel.open) reflect(read())
      sync()
    }
  })
  for (const event of ['pageshow', 'popstate', 'hashchange']) window.addEventListener(event, sync)
  window.navigation?.addEventListener('currententrychange', sync)
  document.addEventListener('visibilitychange', () => { if (!document.hidden) sync() })
  sync()
})()
