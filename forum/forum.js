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

// All discussion content is plain text. Never parse user-provided HTML.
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
function textBlock(body) {
  const p = el('p', null, 'prose')
  const text = body || '这条内容包含图片或其他附件，请在 GitHub 查看原文。'
  for (const part of text.split(/(https?:\/\/[^\s<>"。；，、（）]+)/giu)) {
    if (/^https?:\/\//i.test(part)) p.append(link(part,part))
    else p.append(part)
  }
  return p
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
  for (const c of categories) {
    if (c.slug === 'announcements') continue
    const a = link(area(c.slug), github + '/new?category=' + encodeURIComponent(c.slug))
    a.append(el('small',c.name + ' ↗'))
    $('#choices').append(a)
  }
  if (dialog.showModal) $('#new').onclick = event => {
    event.preventDefault()
    dialog.showModal()
  }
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
    else if (category && category!=='announcements') empty.append(link('去 GitHub 发第一帖 ↗',github+'/new?category='+encodeURIComponent(category)))
    else empty.append(link('查看 GitHub 讨论区 ↗',github))
    rows.append(empty)
  }
}
function comment(item) {
  const block = el('section', null, 'comment')
  const by = el('div')
  by.append(el('strong',item.author + (item.isAnswer ? ' · 已采纳' : '')), link(day(item.createdAt)+' ↗',item.url))
  block.append(by,textBlock(item.body))
  for (const reply of item.replies || []) block.append(comment(reply))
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
  root.append(el('h1',t.title),metadata(t),textBlock(t.body),link('在 GitHub 查看原文 ↗',url))
  const heading = el('div',null,'heading')
  heading.append(el('h2',t.responses.length+' 条评论'))
  if (t.locked) heading.append(el('span','讨论已锁定'))
  else heading.append(link('去 GitHub 评论 ↗',url+'#issue-comment-box','primary'))
  root.append(heading,...t.comments.map(comment))
  if (t.responses.length>3 && !t.locked) root.append(link('去 GitHub 评论 ↗',url+'#issue-comment-box','reply-link'))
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
