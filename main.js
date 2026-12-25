// Edit the homepage in content.js.
(() => {
  'use strict'
  const profile = window.profile
  const find = selector => document.querySelector(selector)
  const text = value => String(value || '').trim()
  const name = text(profile.name).replace(/\s+/gu, ' ')
  const papers = profile.papers.filter(p => text(p.title))
  const courses = profile.courses.filter(c => text(c.title))

  function resource(value) {
    const path = text(value)
    if (/^https:\/\//i.test(path)) {
      try { return new URL(path).href } catch { return '' }
    }
    return /^[^/\\:\u0000-\u001f]+\.pdf$/i.test(path) ? encodeURIComponent(path) : ''
  }

  function fill(selector, value) {
    const el = find(selector)
    el.textContent = text(value)
    el.hidden = !el.textContent
  }

  // Shared academic link helpers
  function academicAddress(value) {
    const input = String(value || '').trim()
    if (!input || /[\s\\\u0000-\u001f\u007f]/u.test(input)) return ''
    const qualified = /^https?:\/\/[^/]/i.test(input)
    if (!qualified && (/^[a-z][a-z\d+.-]*:/i.test(input) || /^[/?#]/.test(input))) return ''
    try {
      const url = new URL(qualified ? input : 'https://' + input)
      if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return ''
      if (!url.hostname.includes('.') || url.hostname.startsWith('.') || url.hostname.includes('..')) return ''
      return url.href
    } catch { return '' }
  }

  function academicItems(profile) {
    if (Array.isArray(profile.academicLinks)) return profile.academicLinks
    if (!profile.school && !profile.schoolUrl) return []
    return [{ name: profile.school || '', url: profile.schoolUrl || '', role: '', placement: 'auto' }]
  }

  function academicLayout(profile) {
    const bio = String(profile.bio || '').trim()
    const rows = academicItems(profile).map(entry => ({
      name: String(entry.name || '').trim(),
      href: academicAddress(entry.url),
      role: String((entry.role === 'custom' ? entry.customRole : entry.role) || '').trim(),
      placement: entry.placement,
      start: -1
    }))
    // Reserve longer names first. Repeated names use successive occurrences in the bio.
    const placed = []
    const candidates = rows.filter(row => row.name && row.href && row.placement !== 'list')
    for (const row of candidates.sort((a, b) => b.name.length - a.name.length)) {
      let i = bio.indexOf(row.name)
      while (i !== -1) {
        const end = i + row.name.length
        const overlaps = placed.some(other => i < other.start + other.name.length && end > other.start)
        const withinWord = (/[a-z0-9]$/i.test(bio.slice(0, i)) && /^[a-z0-9]/i.test(row.name)) ||
          (/[a-z0-9]$/i.test(row.name) && /^[a-z0-9]/i.test(bio.slice(end)))
        if (!overlaps && !withinWord) {
          row.start = i
          placed.push(row)
          break
        }
        i = bio.indexOf(row.name, i + 1)
      }
    }
    return rows
  }
  // Read plain URLs and [display text](URL), preserving punctuation around citations.
  function paperLinks(source) {
    const links = []
    const start = /\[((?:\\.|[^\[\]\\\r\n])+)\]\(|https?:\/\/|\b(?:www\.|(?:arxiv|doi)\.org\/)/gi
    let match
    while ((match = start.exec(source))) {
      const named = !!match[1]
      const from = named ? start.lastIndex : match.index
      let end = start.lastIndex
      let depth = 0
      for (; end < source.length; end++) {
        const char = source[end]
        if (/[\s<>"\\]/.test(char) || (!named && /[，。！？、；：…（）【】《》“”‘’\[\]]/.test(char))) break
        if (char === '(') depth++
        if (char === ')') {
          if (!depth) break
          depth--
        }
      }
      if (named && source[end] !== ')') continue
      let address = source.slice(from, end)
      if (!named) address = address.replace(/[.,;:!?'*]+$/, '')
      const href = academicAddress(address)
      if (!href) continue
      const label = named ? match[1].replace(/\\([\[\]\\])/g, '$1') : ''
      const until = named ? end + 1 : from + address.length
      links.push({start: match.index, end: until, href, label})
      start.lastIndex = until
    }
    return links
  }
  // End shared academic link helpers

  function showProblem(paragraph, source) {
    let cursor = 0
    for (const item of paperLinks(source)) {
      const link = document.createElement('a')
      link.href = item.href
      link.target = '_blank'
      link.rel = 'noopener noreferrer'
      link.textContent = item.label || source.slice(item.start, item.end)
      paragraph.append(source.slice(cursor, item.start), link)
      cursor = item.end
    }
    paragraph.append(source.slice(cursor))
  }

  function showBio() {
    const bio = text(profile.bio)
    fill('.bio', bio)
    const rows = academicLayout(profile).filter(row => row.name && row.href)
    const linkFor = row => {
      const link = document.createElement('a')
      link.href = row.href
      link.textContent = row.name
      link.target = '_blank'
      link.rel = 'noopener noreferrer'
      return link
    }
    const parts = []
    let offset = 0
    for (const row of rows.filter(row => row.start >= 0).sort((a, b) => a.start - b.start)) {
      parts.push(bio.slice(offset, row.start), linkFor(row))
      offset = row.start + row.name.length
    }
    if (parts.length) find('.bio').replaceChildren(...parts, bio.slice(offset))
    const list = find('#academic-links')
    for (const row of rows) {
      if (row.start >= 0 && row.placement !== 'both') continue
      const line = document.createElement('li')
      if (row.role) {
        const label = document.createElement('span')
        label.textContent = row.role
        line.append(label)
      }
      line.append(linkFor(row))
      list.append(line)
    }
    list.hidden = !list.children.length
  }

  function section(id, shown) {
    find('#' + id).hidden = !shown
    find('nav a[href="#' + id + '"]').hidden = !shown
  }

  document.title = name ? name + ' | Mathematics' : 'Mathematics'
  if (text(profile.bio)) find('meta[name="description"]').content = profile.bio
  find('.brand').setAttribute('aria-label', name ? name + ' home' : 'Home')
  fill('.brand span', name)
  fill('h1', name)
  // Size the heading using its actual width, including CJK and mixed-script names.
  const pictures = find('.campus-photos')
  const photoNames = Array.isArray(profile.photos) ? profile.photos : []
  let count = 0
  for (const img of pictures.querySelectorAll('img')) {
    const file = img.dataset.photo
    img.hidden = !photoNames.includes(file)
    if (!img.hidden) {
      if (!img.hasAttribute('src')) img.src = file
      count++
    }
  }
  pictures.hidden = !count
  pictures.classList.toggle('single',count===1)
  find('#about').classList.toggle('without-photos',!count)
  const heading = find('h1')
  function fitName() {
    heading.style.fontSize = ''
    const available = heading.getBoundingClientRect().width
    if (!available) return
    heading.style.width = 'max-content'
    const natural = heading.getBoundingClientRect().width
    const size = parseFloat(getComputedStyle(heading).fontSize)
    heading.style.width = ''
    if (natural > available) {
      const fit = Math.floor(size * (available - 2) / natural)
      heading.style.fontSize = 'max(2.25rem, ' + fit + 'px)'
    }
  }
  if (name) {
    fitName()
    window.addEventListener('resize', fitName)
  }
  showBio()
  fill('.eyebrow', profile.position)
  fill('footer span', profile.note)

  const email = text(profile.email)
  const cv = resource(profile.cv)
  section('contact', email)
  if (email) {
    const mailto = 'mailto:' + encodeURIComponent(email).replace(/%40/g, '@')
    find('#email').href = mailto
    find('#contact a').href = mailto
    fill('#contact span', email)
  } else find('#email').remove()
  if (cv) find('#cv').setAttribute('href', cv)
  else find('#cv').remove()
  find('.links').hidden = !cv && !email

  section('teaching', courses.length)
  for (const course of courses) {
    const row = document.createElement('div')
    row.className = 'course'
    for (const field of ['term', 'title', 'role']) {
      const child = document.createElement(field === 'title' ? 'h3' : 'span')
      child.textContent = text(course[field])
      row.append(child)
    }
    find('#teaching').append(row)
  }

  function citation(p, authors, index) {
    if (text(p.bibtex)) return text(p.bibtex)
    const key = (text(p.id) + text(p.year)).replace(/[^a-zA-Z0-9_-]/g, '') || 'paper' + (index + 1)
    const fields = [
      ['author', authors],
      ['title', text(p.title)],
      ['year', text(p.year)],
      ['note', text(p.type)]
    ].filter(([, value]) => value)
    return '@misc{' + key + ',\n' + fields.map(([k, value]) => {
      return '  ' + k + ' = {' + value + '}'
    }).join(',\n') + '\n}'
  }

  function toggle(button, panel, id) {
    panel.id = id
    button.setAttribute('aria-controls', id)
    button.onclick = () => {
      panel.hidden = !panel.hidden
      button.setAttribute('aria-expanded', String(!panel.hidden))
    }
  }

  section('memorial', text(profile.memorialTitle))
  const inEnglish = !!text(profile.memorialTitleEn)
  find('#memorial').classList.toggle('one-language', !inEnglish)
  find('#memorial [lang="en"]').hidden = !inEnglish
  function renderMemorial(english) {
    const suffix = english ? '-en' : ''
    fill('#memorial-title' + suffix, english ? profile.memorialTitleEn : profile.memorialTitle)
    const body = find('#memorial-note' + suffix)
    const note = text(english ? profile.memorialNoteEn : profile.memorialNote)
    for (const paragraph of note.split(/\n\s*\n/).filter(Boolean)) {
      const line = document.createElement('p')
      line.style.whiteSpace = 'pre-line'
      line.textContent = paragraph
      body.append(line)
    }
    for (const item of profile.memorialLinks || []) {
      const label = text(english ? item.titleEn : item.title)
      const source = text(english ? item.sourceEn : item.source)
      const address = text(item.url)
      if (!label || !/^https:\/\//i.test(address)) continue
      let url
      try { url = new URL(address) } catch { continue }
      if (url.protocol !== 'https:' || !url.hostname || url.username || url.password) continue
      const group = item.kind === '近期进展' ? '#updates' : '#reporting'
      const entry = document.createElement('li')
      const a = document.createElement('a')
      a.href = url.href
      a.target = '_blank'
      a.rel = 'noopener noreferrer'
      a.textContent = label
      entry.append(a)
      if (source || text(item.date)) {
        const meta = document.createElement('small')
        meta.textContent = source
        if (text(item.date)) {
          const date = document.createElement('time')
          date.dateTime = date.textContent = text(item.date)
          if (source) meta.append(' · ')
          meta.append(date)
        }
        entry.append(meta)
      }
      find(group + suffix + ' ul').append(entry)
    }
  }
  renderMemorial(false)
  if (inEnglish) renderMemorial(true)
  for (const group of document.querySelectorAll('#memorial .sources')) {
    group.hidden = !group.querySelector('li')
  }

  fill('#ai-intro', profile.aiIntro)
  const drafts = (profile.manuscripts || []).filter(item => text(item.title))
  find('#no-drafts').hidden = drafts.length > 0
  for (const [i, item] of drafts.entries()) {
    const row = find('#draft-row').content.firstElementChild.cloneNode(true)
    row.querySelector('.year').textContent = text(item.year)
    row.querySelector('h3').textContent = text(item.title)
    const status = ['Partially checked','Checked by author'].includes(item.status) ? item.status : 'Unverified'
    row.querySelector('.meta').textContent = 'AI-generated · ' + status
    const block = row.querySelector('.problem-description')
    const description = text(item.problemDescription)
    block.hidden = !description
    if (description) showProblem(block.querySelector('p'), description)
    const btn = row.querySelector('button')
    const body = row.querySelector('.draft-body')
    body.textContent = text(item.text)
    btn.hidden = !body.textContent
    toggle(btn, body, 'draft-' + i)
    btn.addEventListener('click', () => {
      btn.firstChild.textContent = body.hidden ? 'Read draft ' : 'Close draft '
    })
    const link = row.querySelector('.actions a')
    const url = resource(item.pdf)
    if (url) link.setAttribute('href', url)
    else link.remove()
    row.querySelector('.actions').hidden = !url && !body.textContent
    find('#drafts').append(row)
  }

  find('#no-papers').hidden = papers.length > 0
  const rows = papers.map((p, index) => {
    const row = find('#paper-row').content.firstElementChild.cloneNode(true)
    const authors = text(p.authors) || name
    row.querySelector('h3').textContent = text(p.title)
    row.querySelector('.year').textContent = text(p.year)
    row.querySelector('.meta').textContent = [authors, text(p.type)].filter(Boolean).join('  ·  ')
    const file = row.querySelector('.actions a')
    const url = resource(p.pdf)
    if (url) file.setAttribute('href', url)
    else file.remove()
    const [abstractButton, citeButton] = row.querySelectorAll('.actions button')
    const abstract = row.querySelector('.abstract')
    abstract.textContent = text(p.abstract)
    abstractButton.hidden = !abstract.textContent
    toggle(abstractButton, abstract, 'abstract-' + index)
    toggle(citeButton, row.querySelector('.cite'), 'citation-' + index)
    const pre = row.querySelector('pre')
    pre.textContent = citation(p, authors, index)
    const copy = row.querySelector('.cite button')
    copy.onclick = async () => {
      try {
        await navigator.clipboard.writeText(pre.textContent)
        copy.textContent = 'Copied'
      } catch {
        getSelection().selectAllChildren(pre)
        copy.textContent = 'Selected for manual copying'
      }
      setTimeout(() => { copy.textContent = 'Copy BibTeX' }, 2500)
    }
    find('#list').append(row)
    return row
  })

  const filters = find('.filter')
  const types = [['Published', 'Published'], ['Preprint', 'Preprints'], ['Expository note', 'Notes']]
    .filter(([type]) => papers.some(p => p.type === type))
  filters.hidden = types.length < 2
  for (const [type, label] of [['', 'All'], ...types]) {
    const button = document.createElement('button')
    button.textContent = label
    button.setAttribute('aria-pressed', String(!type))
    button.onclick = () => {
      for (const item of filters.children) item.setAttribute('aria-pressed', String(item === button))
      rows.forEach((row, i) => { row.hidden = !!type && papers[i].type !== type })
    }
    filters.append(button)
  }

  function highlight() {
    if (location.hash === '#papers') {
      history.replaceState(null, '', '#research')
      find('#research').scrollIntoView()
    }
    const hash = location.hash && location.hash !== '#top' ? location.hash : '#about'
    document.querySelectorAll('nav a').forEach(a => {
      a.classList.toggle('here', a.hash === hash)
      if (a.hash === hash) a.setAttribute('aria-current', 'location')
      else a.removeAttribute('aria-current')
    })
  }
  window.addEventListener('hashchange', highlight)
  highlight()
})()
