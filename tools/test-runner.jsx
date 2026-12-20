
import React from 'react';
import { renderToString } from 'react-dom/server';

// Mock browser globals
global.document = {
  getElementById: () => ({ appendChild: () => {}, querySelector: () => null }),
  querySelector: () => null,
  querySelectorAll: () => [],
  createElement: () => ({ href: '', click: () => {} }),
  visibilityState: 'visible',
  addEventListener: () => {},
  removeEventListener: () => {},
};
global.window = {
  document: global.document,
  addEventListener: () => {},
  removeEventListener: () => {},
  scrollTo: () => {},
  scrollY: 0,
  location: { hash: '#home' },
  history: { back: () => {}, replaceState: () => {} },
  requestAnimationFrame: (cb) => cb(),
  OfflineStore: null,
};
global.location = global.window.location;
global.history = global.window.history;
global.localStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
};

import { MathText } from '../src/math.jsx';
import { getCriteriaForTask, PART2_CRITERIA } from '../src/criteria.mjs';
import { labs, LAB_GROUPS } from '../src/lab-catalog.js';
import { OWN_LABS } from '../src/simulations.jsx';
import { NEW_LABS } from '../src/new-labs.jsx';
import questions from '../source-data/questions.json';
import recipes from '../source-data/recipes.json';

console.log('Testing render of critical components...');

// 1. Test Criteria for all tasks 21-26
for (let num = 21; num <= 26; num++) {
  const c = getCriteriaForTask(num);
  if (!c) throw new Error('Missing criteria for ' + num);
  console.log('Criteria ' + num + ': ' + c.title + ' (max ' + c.maxScore + ' pts)');
}

// 2. Test Labs (all 28 labs)
const allLabDefs = { ...OWN_LABS, ...NEW_LABS };
console.log('Testing ' + labs.length + ' labs render...');
for (const l of labs) {
  const def = allLabDefs[l.key];
  if (!def) throw new Error('Missing lab def: ' + l.key);
  const Round = def.Round;
  for (let r = 0; r < def.rounds.length; r++) {
    const html = renderToString(<Round round={r} solved={false} onTry={() => {}} feedback={null} active={true} />);
    if (!html || html.length < 50) throw new Error('Render failed for lab ' + l.key + ' round ' + r);
  }
}
console.log('ALL 28 labs and all their rounds rendered successfully to HTML!');

// 3. Test Recipes (Справочник)
console.log('Testing recipes count: ' + recipes.length);
for (const rec of recipes) {
  const h1 = renderToString(<MathText content={rec.when} />);
  for (const pt of rec.points) {
    const h2 = renderToString(<MathText content={pt} />);
  }
}
console.log('ALL recipes rendered successfully to HTML!');

// 4. Test Question text / twins / criteria for all 84 questions
console.log('Testing all 84 questions conditions, twins, and writeups...');
for (const q of questions) {
  // Main condition
  renderToString(<MathText content={q.content} />);
  // Twin condition
  if (q.walkthrough?.twin?.content) {
    renderToString(<MathText content={q.walkthrough.twin.content} />);
  }
  // Writeup
  if (q.walkthrough?.writeup) {
    renderToString(<MathText content={q.walkthrough.writeup} />);
  }
  if (q.walkthrough?.twin?.writeup) {
    renderToString(<MathText content={q.walkthrough.twin.writeup} />);
  }
  // Steps asks
  for (const step of q.walkthrough?.steps || []) {
    if (step.explanation) renderToString(<MathText content={step.explanation} />);
    if (step.ask?.prompt) renderToString(<MathText content={step.ask.prompt} />);
  }
}
console.log('ALL 84 questions conditions, twins, and steps rendered successfully to HTML!');
