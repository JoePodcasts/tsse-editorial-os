// Actual Ask functions with the repository's lightweight text-node testing pattern.
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
function el(tag, className = '', text = '') {
  return {tag, className, textContent: text, children: [], isConnected: true,
    append(...nodes) { this.children.push(...nodes); for (const n of nodes) n.parent = this; },
    setAttribute(k, v) { this[k] = v; }, focus() {}, remove() { this.isConnected = false; }};
}
const flatten = n => [n, ...(n.children || []).flatMap(flatten)];
const text = n => flatten(n).map(x => x.textContent).join('\n');
const main = el('main');
let fetchResult;
const requests = [];
const context = vm.createContext({el, main,
  link: (t, href, cls) => Object.assign(el('a', cls, t), {href}),
  document: {getElementById: id => flatten(main).find(n => n.id === id)},
  api: async () => ({mode: 'live'}), location: {pathname: '/ask'}, render() {},
  fetch: async (url, options) => { requests.push(JSON.parse(options.body)); return fetchResult; }
});
vm.runInContext(readFileSync(new URL('../../web/guide.js', import.meta.url), 'utf8'), context);
const source = {id: 'real', excerpt: 'Exact original words.\n\n' + 'Long source text '.repeat(300),
  episode: 164, title: 'Episode title', speaker: 'Mahesh Ram', attribution: 'explicit',
  url: '/episodes/example/transcript?passage=real', episode_url: 'https://podcast.sure.ventures/episodes/example'};
const reply = {mode: 'live', status: 'interpretation_available', message: '',
  answer: {text: 'Unsupported AI prose.', content_kind: 'ai_interpretation', sources: [source]},
  recommendations: [], suggestions: [], search: '/?q=example', state: {topic: 'family', passage_ids: ['real']}};
const checks = [];
function check(name, fn) { fn(); checks.push(name); }

check('Exact evidence precedes labelled interpretation', () => {
  const rendered = context.guideReply({question: 'Question', answer: reply});
  const nodes = flatten(rendered);
  assert.equal(nodes.find(n => n.tag === 'blockquote').textContent, source.excerpt);
  assert(nodes.findIndex(n => n.tag === 'blockquote') < nodes.findIndex(n => n.textContent === reply.answer.text));
  assert.match(text(rendered), /AI interpretation\nNot independently verified against the source\./);
  assert(!text(rendered).includes('Supporting transcript evidence'));
  assert(nodes.find(n => n.tag === 'details').open);
});
check('Canonical source and episode links open safely in new tabs', () => {
  const nodes = flatten(context.guideEvidence([source]));
  for (const href of [source.url, source.episode_url]) {
    const anchor = nodes.find(n => n.href === href);
    assert.equal(anchor.target, '_blank'); assert.equal(anchor.rel, 'noopener noreferrer');
  }
});
check('Explicit, inherited and missing speaker metadata remain distinct', () => {
  assert.match(text(context.guideEvidence([source])), /Explicit in the transcript/);
  assert.match(text(context.guideEvidence([{...source, attribution: 'inherited'}])), /Inferred from transcript structure/);
  const unknown = text(context.guideEvidence([{...source, speaker: null, attribution: 'unknown'}]));
  assert.match(unknown, /Speaker attribution: Unknown/); assert(!unknown.includes('Mahesh Ram'));
});
check('Legacy and incomplete source metadata remains honest and navigable', () => {
  for (const [metadata, expected] of [
    [{}, 'Transcript source'],
    [{episode: null, title: null, excerpt: null}, 'Transcript source'],
    [{episode: 164}, 'Ep. 164'],
    [{title: 'Available title'}, 'Available title'],
    [{episode: 0, title: 'Introduction', excerpt: '  '}, 'Ep. 0 · Introduction']
  ]) {
    const legacy = {id: 'real', url: source.url, ...metadata};
    const rendered = context.guideEvidence([legacy]);
    const nodes = flatten(rendered);
    assert.equal(nodes.find(n => n.tag === 'summary').textContent, expected);
    assert(!/undefined|null/.test(text(rendered)));
    assert.equal(nodes.filter(n => n.tag === 'blockquote').length, 0);
    assert.match(text(rendered), /Excerpt unavailable in this response\./);
    assert(!text(rendered).includes('verified'));
    const link = nodes.find(n => n.tag === 'a');
    assert.equal(link.href, source.url); assert.equal(link.target, '_blank');
    assert.equal(link.rel, 'noopener noreferrer');
  }
  assert.equal(flatten(context.guideEvidence([{}])).filter(n => n.tag === 'a').length, 0);
});
check('Recommendation excerpts precede interpretation; blank descriptions are related matches', () => {
  const item = {episode: 164, title: 'Title', guests: [], url: source.episode_url, sources: [source], description: 'AI description'};
  const render = description => context.guideReply({question: 'Question', answer: {...reply, answer: null, recommendations: [{...item, description}]}});
  assert(text(render(item.description)).indexOf(source.excerpt) < text(render(item.description)).indexOf('AI description'));
  assert.match(text(render(item.description)), /AI interpretation/);
  assert.match(text(render('')), /Related archive passages/);
  assert(!text(render('')).includes('AI interpretation'));
});
check('Long passages retain all wording and use wrapping, not hidden clipping', () => {
  assert.equal(flatten(context.guideEvidence([source])).find(n => n.tag === 'blockquote').textContent, source.excerpt);
  const css = readFileSync(new URL('../../web/style.css', import.meta.url), 'utf8');
  assert.match(css, /\.guide-excerpt\s*\{[^}]*white-space: pre-wrap;[^}]*overflow-wrap: anywhere;/);
  const nodes = flatten(context.guideEvidence([source, {...source, id: 'second'}]));
  assert.equal(nodes.filter(n => n.tag === 'details').filter(n => n.open).length, 1);
});

check('Follow-up fallbacks show every available passage before source navigation', () => {
  const sources = [source, {...source, id: 'second', excerpt: 'A different original passage.',
    url: '/episodes/example/transcript?passage=second'}];
  for (const status of ['service_unavailable', 'explanation_rejected', 'archive_only']) {
    const rendered = context.guideReply({question: 'Tell me more', answer: {...reply,
      status, answer: null, recommendations: [{episode: 164, title: 'Title', guests: [],
        description: '', sources}]}});
    const nodes = flatten(rendered);
    const cards = nodes.filter(n => n.tag === 'details');
    assert.equal(cards.length, sources.length);
    assert(cards.every(n => n.open));
    assert.deepEqual(nodes.filter(n => n.tag === 'blockquote').map(n => n.textContent),
      sources.map(s => s.excerpt));
    assert.match(text(rendered), /Related archive passages/);
    assert(!text(rendered).includes('AI interpretation'));
    for (const s of sources) {
      const anchor = nodes.find(n => n.href === s.url);
      assert.equal(anchor.target, '_blank');
      assert.equal(anchor.rel, 'noopener noreferrer');
    }
  }
});

context.guideView();
const form = flatten(main).find(n => n.tag === 'form');
const field = flatten(form).find(n => n.tag === 'textarea');
const status = flatten(form).find(n => n.role === 'status');
field.form = form;
form.requestSubmit = () => form.onsubmit({preventDefault() {}});
field.value = 'First question';
fetchResult = {ok: true, json: async () => reply};
await form.requestSubmit();
check('Successful response retains source state and clears submitted input', () => {
  assert.equal(field.value, '');
  assert.equal(vm.runInContext('guideTurns.length', context), 1);
  assert.equal(status.textContent, 'Transcript passages and AI interpretation ready.');
});
field.value = 'Follow-up';
fetchResult = {ok: false, json: async () => ({error: 'Please shorten the question.', status: 'input_error'})};
await form.requestSubmit();
check('Recoverable error preserves input and previous conversation', () => {
  assert.equal(field.value, 'Follow-up');
  assert.equal(vm.runInContext('guideTurns.length', context), 1);
  assert.equal(requests.at(-1).state.topic, 'family');
  assert.equal(requests.at(-1).history[0].question, 'First question');
  assert.equal(status.textContent, 'Please shorten the question.');
});
const fallback = {...reply, status: 'explanation_rejected', answer: null,
  message: 'We found related transcript passages, but could not provide an interpretation.',
  recommendations: [{episode: 164, title: 'Title', guests: [], description: '', sources: [source]}]};
fetchResult = {ok: true, json: async () => fallback};
await form.requestSubmit();
check('Fallback preserves conversation and displays server message without success contradiction', () => {
  assert.equal(vm.runInContext('guideTurns.length', context), 2);
  assert.equal(status.textContent, 'Archive response ready.');
  assert.match(text(main), /We found related transcript passages/);
  assert.match(text(main), /Unsupported AI prose\./);
});
console.log(JSON.stringify({passed: checks.length, checks}, null, 2));
