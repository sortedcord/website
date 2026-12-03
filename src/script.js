const input = document.getElementById('page-search');
let marks = [];

function clearMarks() {
  for (const mark of marks) mark.replaceWith(mark.textContent);
  marks = [];
  document.body.normalize();
}

document.addEventListener('keydown', event => {
  if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return;
  const active = document.activeElement;
  if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.isContentEditable)) return;
  event.preventDefault();
  input.focus();
});

input.addEventListener('input', () => {
  clearMarks();
  const query = input.value.trim().toLowerCase();
  if (!query) return;

  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      if (node.parentElement.closest('script, style, input')) return NodeFilter.FILTER_REJECT;
      return node.nodeValue.toLowerCase().includes(query)
        ? NodeFilter.FILTER_ACCEPT
        : NodeFilter.FILTER_REJECT;
    }
  });

  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);

  for (const node of nodes) {
    const text = node.nodeValue;
    const lower = text.toLowerCase();
    const fragment = document.createDocumentFragment();
    let offset = 0;

    while (true) {
      const index = lower.indexOf(query, offset);
      if (index === -1) break;
      fragment.append(text.slice(offset, index));
      const mark = document.createElement('mark');
      mark.textContent = text.slice(index, index + query.length);
      fragment.append(mark);
      marks.push(mark);
      offset = index + query.length;
    }

    fragment.append(text.slice(offset));
    node.replaceWith(fragment);
  }
});

const loadTime = document.getElementById('load-time');

function showLoadTime() {
  const ms = Math.round(performance.now());
  loadTime.textContent = ` · Loaded in ${ms} ms`;
}

if (document.readyState === 'complete') showLoadTime();
else window.addEventListener('load', showLoadTime, { once: true });

const filterBar = document.getElementById('project-filters');
const projectList = document.getElementById('project-list');

if (filterBar && projectList) {
  const projects = [...projectList.querySelectorAll('li[data-tags]')];
  const tagLabels = {
    ai: 'AI',
    c: 'C',
    go: 'Go',
    javascript: 'JavaScript',
    python: 'Python',
    rust: 'Rust',
    typescript: 'TypeScript'
  };
  const tagGroups = {
    a2a: 'ai',
    agents: 'ai',
    mcp: 'ai',
    hackathon: 'ai',
    opencl: 'systems',
    wayland: 'linux',
    'browser-extension': 'web',
    byte: 'web',
    'developer-tools': 'infrastructure',
    proxy: 'infrastructure',
    'self-hosted': 'infrastructure',
    desktop: 'apps',
    mobile: 'apps',
    android: 'apps',
    tauri: 'apps',
    qt: 'apps',
    audio: 'media',
    privacy: 'security',
    hackintosh: 'hardware',
    opencore: 'hardware'
  };
  const categoriesFor = project => [
    ...new Set(project.dataset.tags.split(',').map(tag => tagGroups[tag.trim()] || tag.trim()))
  ];
  const tags = [...new Set(projects.flatMap(categoriesFor))].sort();
  const selected = new Set();
  const tagButtons = new Map();

  function applyFilters() {
    for (const project of projects) {
      const projectTags = categoriesFor(project);
      const show = selected.size === 0
        ? project.dataset.featured === 'true'
        : projectTags.some(tag => selected.has(tag));
      project.hidden = !show;
    }
  }

  function syncButtons() {
    for (const [tag, button] of tagButtons) {
      button.setAttribute('aria-pressed', String(selected.has(tag)));
    }
  }

  for (const tag of tags) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = tagLabels[tag] || tag;
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('click', () => {
      const wasSelected = selected.has(tag);
      selected.clear();
      if (!wasSelected) selected.add(tag);
      syncButtons();
      applyFilters();
    });
    tagButtons.set(tag, button);
    filterBar.append(button);
  }

  filterBar.hidden = false;
}
