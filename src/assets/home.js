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

function observeProjectBadges() {
  if (!('IntersectionObserver' in window)) return; // Keep text on older browsers.
  const observer = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting || target.hidden) continue;
      observer.unobserve(target);
      for (const image of target.querySelectorAll('.tech-badge img')) {
        const slot = image.parentElement;
        image.onload = () => {
          image.alt = slot.textContent;
          slot.firstChild.remove();
          image.hidden = false;
        };
        image.decoding = 'async';
        image.fetchPriority = 'low';
        image.src = image.dataset.src;
      }
    }
  }, { rootMargin: '100px 0px' });
  projectList.querySelectorAll('li').forEach(project => observer.observe(project));
}

function scheduleBadges() {
  if ('requestIdleCallback' in window) requestIdleCallback(observeProjectBadges, { timeout: 1500 });
  else setTimeout(observeProjectBadges, 0);
}

function prefetchPages() {
  const urls = ['/blog/', '/width/'];
  if (HTMLScriptElement.supports?.('speculationrules')) {
    const rules = document.createElement('script');
    rules.type = 'speculationrules';
    rules.textContent = JSON.stringify({ prefetch: [{ urls, eagerness: 'immediate' }] });
    document.head.append(rules);
    return;
  }

  for (const url of urls) {
    const link = document.createElement('link');
    if (!link.relList.supports('prefetch')) break;
    link.rel = 'prefetch';
    link.href = url;
    document.head.append(link);
  }
}

function afterHomeLoad() {
  prefetchPages();
  scheduleBadges();
}

if (document.readyState === 'complete') afterHomeLoad();
else window.addEventListener('load', afterHomeLoad, { once: true });
