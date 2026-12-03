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

const techShields = {
  c: { label: 'C', color: 'A8B9CC', logo: 'c' },
  expo: { label: 'Expo', color: '1C2024', logo: 'expo' },
  go: { label: 'Go', color: '00ADD8', logo: 'go' },
  javascript: { label: 'JavaScript', color: 'F7DF1E', logo: 'javascript', logoColor: 'black' },
  opencore: { label: 'OpenCore', color: '555555' },
  opencl: { label: 'OpenCL', color: 'CC3333', logo: 'khronosgroup' },
  python: { label: 'Python', color: '3776AB', logo: 'python' },
  rust: { label: 'Rust', color: '000000', logo: 'rust' },
  typescript: { label: 'TypeScript', color: '3178C6', logo: 'typescript' }
};

function shieldUrl(tech) {
  const badge = `https://img.shields.io/badge/${encodeURIComponent(tech.label)}-${tech.color}`;
  const params = new URLSearchParams({ style: 'flat-square' });
  if (tech.logo) {
    params.set('logo', tech.logo);
    params.set('logoColor', tech.logoColor || 'white');
  }
  return `${badge}?${params}`;
}

function loadTechShields() {
  for (const project of document.querySelectorAll('#project-list > li')) {
    const link = project.querySelector('a');
    const text = link && link.nextSibling;
    if (!text || text.nodeType !== Node.TEXT_NODE) continue;

    const match = text.nodeValue.match(/^\s*\(([^)]+)\)/);
    if (!match) continue;

    const techs = match[1].split(',').map(name => techShields[name.trim().toLowerCase()]);
    if (techs.some(tech => !tech)) continue;

    const group = document.createElement('span');
    group.className = 'tech-list';
    const open = document.createTextNode('(');
    const close = document.createTextNode(')');
    const separators = [open, close];
    group.append(open);

    const placeholders = techs.map((tech, index) => {
      const placeholder = document.createElement('span');
      placeholder.textContent = tech.label;
      group.append(placeholder);
      if (index < techs.length - 1) {
        const comma = document.createTextNode(', ');
        separators.push(comma);
        group.append(comma);
      }
      return placeholder;
    });

    group.append(close);
    text.nodeValue = text.nodeValue.slice(match[0].length);
    link.after(document.createTextNode(' '), group);

    let pending = techs.length;
    let loaded = 0;
    const settle = () => {
      pending--;
      if (pending > 0 || loaded === 0) return;
      for (const separator of separators) separator.remove();
    };

    techs.forEach((tech, index) => {
      const image = new Image();
      image.alt = tech.label;
      image.className = 'tech-badge';
      image.decoding = 'async';
      image.addEventListener('load', () => {
        placeholders[index].replaceWith(image);
        loaded++;
        settle();
      }, { once: true });
      image.addEventListener('error', settle, { once: true });
      image.src = shieldUrl(tech);
    });
  }
}

if ('requestIdleCallback' in window) requestIdleCallback(loadTechShields, { timeout: 2000 });
else setTimeout(loadTechShields, 1);
