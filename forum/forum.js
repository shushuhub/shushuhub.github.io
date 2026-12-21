'use strict'
const github = 'https://github.com/shushuhub/shushuhub.github.io/discussions'
const labels = new Map([
  ['q-a','求职问答'], ['general','经验交流'], ['show-and-tell','项目展示'],
  ['ideas','点子与组队'], ['polls','社区投票'], ['announcements','社区公告']
])
const $ = selector => document.querySelector(selector)
const search = $('#search')
const sort = $('#sort')
const dialog = $('dialog')
const params = new URLSearchParams(location.search)
const date = new Intl.DateTimeFormat('zh-CN', {year:'numeric',month:'short',day:'numeric'})
const day = value => date.format(new Date(value))
const normal = value => value.normalize('NFKC').toLowerCase()
const area = slug => labels.get(slug) || slug
let topics = []
let limit = 20

// Keep titles, authors and excerpts as plain text.
function el(tag, text, cls) {
  const node = document.createElement(tag)
  if (text) node.textContent = text
  if (cls) node.className = cls
  return node
}
function link(text, href, cls) {
  const a = el('a', text, cls)
  a.href = href
  return a
}
function route(changes = {}) {
  const next = new URLSearchParams(params)
  for (const [key,value] of Object.entries(changes)) {
    if (value) next.set(key,value)
    else next.delete(key)
  }
  return './' + (next.size ? '?' + next : '')
}
// Raw HTML stays disabled. Only markdown-it output is parsed, never author HTML.
const md = window.markdownit?.({html:false, linkify:true, breaks:true})
function textBlock(markdown) {
  const block = el('div', null, 'prose')
  if (!md) {
    block.textContent = markdown
    return block
  }
  const template = document.createElement('template')
  template.innerHTML = md.render(markdown)
  for (const a of template.content.querySelectorAll('a')) {
    a.rel = 'nofollow ugc noopener noreferrer'
    a.target = '_blank'
  }
  for (const img of template.content.querySelectorAll('img')) {
    if (!/^https:\/\//i.test(img.getAttribute('src'))) {
      img.replaceWith(img.alt || '图片请在 GitHub 查看')
      continue
    }
    img.referrerPolicy = 'no-referrer'
    img.loading = 'lazy'
  }
  for (const li of template.content.querySelectorAll('li')) {
    const text = li.firstChild
    if (text?.nodeType === Node.TEXT_NODE)
      text.data = text.data.replace(/^\[([xX ])\] /, (_,mark)=>mark===' ' ? '☐ ' : '☑ ')
  }
  block.append(template.content)
  return block
}
function metadata(t) {
  const line = el('div', null, 'meta')
  line.append(el('span',area(t.category),'category'), el('span',t.author), el('span',day(t.createdAt)))
  if (t.isAnswered) line.append(el('span','已解答'))
  if (t.closed) line.append(el('span','已关闭'))
  if (t.locked) line.append(el('span','已锁定'))
  return line
}
function renderCategories(categories) {
  const items = [['','全部话题'], ...categories.map(c=>[c.slug,area(c.slug)])]
  $('#categories').replaceChildren()
  for (const [slug,name] of items) {
    const a = link(name,route({category:slug,topic:null}))
    if (slug === (params.get('category') || '')) a.setAttribute('aria-current','true')
    a.append(el('small',String(topics.filter(t=>!slug || t.category===slug).length)))
    $('#categories').append(a)
  }
}
function composer(categories) {
  const group = $('#group')
  for (const c of categories) {
    if (c.slug !== 'announcements') group.add(new Option(area(c.slug)+' · '+c.name, c.slug))
  }
  $('#new').onclick = event => {
    event.preventDefault()
    edit()
  }
}

function edit(topic, reply) {
  const form = $('#writer')
  const group = $('#group')
  const subject = $('#subject')
  const message = $('#message')
  const hint = $('#hint')
  const key = 'shushu-draft:' + (reply?.url || topic?.number || 'new')
  const feedback = $('#feedback')
  const handoff = $('#handoff')
  let draft = {}
  try { draft = JSON.parse(sessionStorage.getItem(key)) || {} } catch {}
  $('#choose').textContent = reply ? '回复 '+reply.author : topic ? '写评论' : '发帖'
  $('#post-fields').hidden = !!topic
  $('#body-label').textContent = topic ? '评论' : '正文'
  subject.required = !topic
  subject.value = draft.title || ''
  message.value = draft.body || ''
  group.value = draft.group || params.get('category') || 'general'
  if (!group.value) group.value = 'general'
  if (!group.value) group.selectedIndex = 0
  const toggle = $('#preview-toggle')
  const preview = $('#preview')
  function showPreview(on) {
    toggle.setAttribute('aria-pressed', String(on))
    toggle.textContent = on ? '继续编辑' : '预览 Markdown'
    preview.hidden = !on
    message.hidden = on
    if (on) preview.replaceChildren(textBlock(message.value.trim() || '还没有内容，先写几句吧。'))
    else preview.replaceChildren()
  }
  showPreview(false)
  toggle.onclick = () => {
    showPreview(!message.hidden)
    if (!message.hidden) message.focus()
  }
  message.oninvalid = () => showPreview(false)
  function instructions() {
    handoff.hidden = true
    hint.textContent = topic
      ? (reply ? '在 GitHub 原评论下点 Reply，粘贴内容并发布。' : '在新标签页的评论框粘贴内容，再确认发布。')
      : '在 GitHub 核对标题和正文，未带入时请粘贴。' + (group.value==='polls' ? '请在 GitHub 补充投票选项。' : '')
    hint.textContent += '内容公开，请隐去个人信息。'
  }
  instructions()
  form.oninput = () => {
    instructions()
    subject.setCustomValidity('')
    message.setCustomValidity('')
    try {
      sessionStorage.setItem(key,JSON.stringify({title:subject.value,group:group.value,body:message.value}))
    } catch {}
  }
  $('#clear').onclick = () => {
    if ((message.value || subject.value) && !confirm('清空当前草稿？')) return
    showPreview(false)
    subject.value = message.value = ''
    form.oninput()
    try { sessionStorage.removeItem(key) } catch {}
    message.focus()
  }
  form.onsubmit = event => {
    event.preventDefault()
    const title = subject.value.trim()
    const body = message.value.trim()
    if (!topic && !title) subject.setCustomValidity('请填写标题')
    if (!body) message.setCustomValidity('请填写内容')
    if (!form.reportValidity()) return
    const url = new URL(reply?.url || (topic ? github+'/'+topic.number+'#issue-comment-box' : github+'/new'))
    if (!topic) {
      url.searchParams.set('category',group.value)
      url.searchParams.set('title',title)
      url.searchParams.set('body',body)
      if (url.href.length > 1800) url.searchParams.delete('body')
      if (url.href.length > 1800) url.searchParams.delete('title')
    }
    const payload = reply ? '回复 ['+reply.author+']('+reply.url+')\n\n'+body : body
    $('#continue').href = url.href
    handoff.hidden = false
    const manual = () => {
      showPreview(false)
      message.focus()
      message.select()
      feedback.textContent = '浏览器未允许复制。请手动复制选中的内容，再打开 GitHub。'
    }
    if (!navigator.clipboard?.writeText) return manual()
    feedback.textContent = '正在复制…'
    navigator.clipboard.writeText(payload).then(()=>{
      feedback.textContent = '内容已复制，尚未发布。请在 GitHub 确认。草稿保留在当前标签页。'
      window.open(url.href,'_blank','noopener,noreferrer')
    }, manual)
  }
  dialog.showModal()
  if (topic) message.focus()
  else subject.focus()
}
function entry(t, words) {
  const a = link('',route({topic:t.number}),'entry')
  const info = el('div')
  const match = t.parts.find(part=>words.some(w=>normal(part).includes(w))) || t.body
  const start = words.length ? Math.max(0,normal(match).indexOf(words.find(w=>normal(match).includes(w)) || '')-32) : 0
  const snippet = (match !== t.body ? '评论 · ' : '') + (start ? '…' : '') + match.slice(start,start+170)
  info.append(metadata(t), el('h2',t.title), el('p',snippet,'excerpt'))
  const count = el('span',String(t.responses.length),'bubble')
  count.setAttribute('aria-label', t.responses.length + ' 条评论')
  a.append(info,count)
  return a
}
function list() {
  const words = normal(search.value.trim()).split(/\s+/).filter(Boolean)
  const category = params.get('category')
  const results = topics.filter(t=>(!category || t.category===category) && words.every(w=>t.index.includes(w)))
  const field = sort.value === 'new' ? 'createdAt' : 'updatedAt'
  results.sort((a,b)=>(sort.value==='comments' && b.responses.length-a.responses.length) ||
    b[field].localeCompare(a[field]))
  $('#count').textContent = (category ? area(category) : '全部话题') + ' · ' + results.length + ' 篇'
  const rows = $('#topics')
  rows.replaceChildren(...results.slice(0,limit).map(t=>entry(t,words)))
  $('#more').hidden = results.length <= limit
  if (!results.length) {
    const empty = el('div', null, 'empty')
    empty.append(el('h2', words.length ? '没找到匹配的讨论' : '这个分区还没有帖子'))
    if (words.length) empty.append(link('清除搜索',route({q:null})))
    else if (category && category!=='announcements') {
      const first = el('button','发第一帖')
      first.onclick = () => edit()
      empty.append(first)
    }
    else empty.append(link('查看 GitHub 讨论区 ↗',github))
    rows.append(empty)
  }
}
function writeButton(t, reply) {
  const button = el('button',reply ? '回复' : '写评论',reply ? 'reply' : 'write')
  button.onclick = () => edit(t,reply)
  return button
}
function comment(item,t) {
  const block = el('section', null, 'comment')
  const by = el('div')
  by.append(el('strong',item.author + (item.isAnswer ? ' · 已采纳' : '')), link(day(item.createdAt)+' ↗',item.url))
  block.append(by,textBlock(item.markdown ?? item.body))
  if (!t.locked) block.append(writeButton(t,item))
  for (const reply of item.replies || []) block.append(comment(reply,t))
  return block
}
function detail(number) {
  const root = $('#detail')
  $('#board').hidden = true
  root.hidden = false
  const t = topics.find(t=>String(t.number)===number)
  root.append(link('← 返回论坛',route({topic:null})))
  if (!t) {
    root.append(el('h1','暂时找不到这篇帖子'),el('p','帖子可能还在同步，或已被移除。'))
    return
  }
  document.title = t.title + ' · 鼠鼠论坛'
  const url = github+'/'+t.number
  root.append(el('h1',t.title),metadata(t),textBlock(t.markdown ?? t.body),link('在 GitHub 查看原文 ↗',url))
  const heading = el('div',null,'heading')
  heading.append(el('h2',t.responses.length+' 条评论'))
  if (t.locked) heading.append(el('span','讨论已锁定'))
  else heading.append(writeButton(t))
  root.append(heading,...t.comments.map(c=>comment(c,t)))
  if (!t.locked) root.append(link('去 GitHub 评论 ↗',url+'#issue-comment-box','reply-link'))
}
async function start() {
  const response = await fetch('./topics.json',{cache:'no-cache'})
  if (!response.ok) throw new Error('Forum index unavailable')
  const data = await response.json()
  const order = [...labels.keys()]
  const categories = data.categories.sort((a,b)=>order.indexOf(a.slug)-order.indexOf(b.slug))
  for (const c of categories) if (!labels.has(c.slug)) labels.set(c.slug,c.name)
  topics = data.topics.map(t=>{
    const responses = t.comments.flatMap(c=>[c,...c.replies])
    const parts = [t.body,...responses.map(c=>c.body)]
    const index = normal([t.title,area(t.category),t.author,...parts,...responses.map(c=>c.author)].join('\n'))
    return {...t,responses,parts,index}
  })
  $('#synced').textContent = '上次同步 ' + new Date(data.synced).toLocaleString('zh-CN',{dateStyle:'short',timeStyle:'short'}) + ' · 发布后稍等片刻再刷新'
  if (params.has('topic')) return detail(params.get('topic'))
  if (!categories.some(c=>c.slug===params.get('category'))) params.delete('category')
  search.value = (params.get('q') || '').slice(0,180)
  if (['new','comments'].includes(params.get('sort'))) sort.value=params.get('sort')
  function filter() {
    if (search.value) params.set('q',search.value)
    else params.delete('q')
    if (sort.value==='active') params.delete('sort')
    else params.set('sort',sort.value)
    history.replaceState(null,'',route())
    limit=20
    renderCategories(categories)
    list()
  }
  search.oninput = filter
  sort.onchange = filter
  $('#more').onclick = ()=>{ limit+=20; list() }
  renderCategories(categories)
  composer(categories)
  list()
}
start().catch(()=>{
  $('#board').hidden = false
  $('#detail').hidden = true
  $('#toolbar').hidden = true
  $('#count').textContent='暂时无法加载站内讨论，请刷新重试，或直接前往 GitHub。'
  $('#topics').replaceChildren(link('打开 GitHub Discussions ↗',github))
})
