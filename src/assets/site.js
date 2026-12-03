const pageLoad = document.getElementById('page-load');

if (pageLoad) {
  let elapsed;
  let ordinal;

  function renderPageLoad() {
    if (elapsed === undefined) return;
    pageLoad.textContent = ordinal
      ? ` · ${ordinal} Page load in ${elapsed} ms`
      : ` · Loaded in ${elapsed} ms`;
    pageLoad.hidden = false;
  }

  function recordLoadTime() {
    elapsed = Math.round(performance.now());
    renderPageLoad();
  }

  async function countPageView() {
    try {
      const response = await fetch(pageLoad.dataset.url, {
        method: 'POST',
        credentials: 'omit',
        keepalive: true
      });
      if (!response.ok) return;
      const { count } = await response.json();
      if (!Number.isSafeInteger(count) || count < 1) return;
      const category = new Intl.PluralRules('en', { type: 'ordinal' }).select(count);
      const suffix = { one: 'st', two: 'nd', few: 'rd', other: 'th' }[category];
      ordinal = `${count.toLocaleString('en-US')}${suffix}`;
      renderPageLoad();
    } catch {
      // Still show the load time if the counter is unavailable. Don't retry a POST.
    }
  }

  if (document.readyState === 'complete') recordLoadTime();
  else window.addEventListener('load', recordLoadTime, { once: true });

  if (pageLoad.dataset.url) {
    if (document.prerendering) {
      document.addEventListener('prerenderingchange', countPageView, { once: true });
    } else {
      countPageView();
    }
  }
}

const input = document.getElementById('page-search');
const panel = document.getElementById('search-results');

let pagefind = null;
let pagefindFailed = false;
let timer = 0;
let token = 0;

async function loadPagefind() {
  if (pagefind || pagefindFailed) return pagefind;
  try {
    pagefind = await import('/pagefind/pagefind.js');
    await pagefind.options({ excerptLength: 18 });
  } catch {
    pagefindFailed = true;
  }
  return pagefind;
}

function closePanel() {
  panel.hidden = true;
  panel.replaceChildren();
  input.setAttribute('aria-expanded', 'false');
}

function showMessage(text) {
  const message = document.createElement('p');
  message.className = 'search-empty';
  message.textContent = text;
  panel.replaceChildren(message);
  panel.hidden = false;
  input.setAttribute('aria-expanded', 'true');
}

function renderResult(data) {
  const link = document.createElement('a');
  link.setAttribute('role', 'option');
  link.href = (data.sub_results && data.sub_results[0] && data.sub_results[0].url) || data.url;

  const title = document.createElement('strong');
  title.textContent = (data.meta && data.meta.title) || data.url;

  const excerpt = document.createElement('span');
  // Pagefind returns excerpts with only <mark> tags, HTML-escaped otherwise.
  excerpt.innerHTML = data.excerpt;

  link.append(title, excerpt);
  return link;
}

async function runSearch() {
  const query = input.value.trim();
  const current = ++token;
  if (!query) return closePanel();

  const engine = await loadPagefind();
  if (current !== token) return;
  if (!engine) return showMessage('Search index is not available. Run a full build.');

  const search = await engine.search(query);
  if (current !== token) return;
  if (!search.results.length) return showMessage('No results.');

  const results = await Promise.all(search.results.slice(0, 6).map(result => result.data()));
  if (current !== token) return;
  panel.replaceChildren(...results.map(renderResult));
  panel.hidden = false;
  input.setAttribute('aria-expanded', 'true');
}

if (input && panel) {
  input.addEventListener('focus', loadPagefind, { once: true });

  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(runSearch, 120);
  });

  input.addEventListener('keydown', event => {
    if (event.key === 'ArrowDown') {
      const first = panel.querySelector('a');
      if (first) {
        event.preventDefault();
        first.focus();
      }
    } else if (event.key === 'Enter') {
      const first = panel.querySelector('a');
      if (first) location.href = first.href;
    } else if (event.key === 'Escape') {
      input.value = '';
      closePanel();
      input.blur();
    }
  });

  panel.addEventListener('keydown', event => {
    const links = [...panel.querySelectorAll('a')];
    const index = links.indexOf(document.activeElement);
    if (event.key === 'ArrowDown' && index < links.length - 1) {
      event.preventDefault();
      links[index + 1].focus();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      (index > 0 ? links[index - 1] : input).focus();
    } else if (event.key === 'Escape') {
      input.focus();
      closePanel();
    }
  });

  document.addEventListener('click', event => {
    if (!event.target.closest('.search')) closePanel();
  });

  document.addEventListener('keydown', event => {
    if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return;
    const active = document.activeElement;
    if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.isContentEditable)) return;
    event.preventDefault();
    input.focus();
  });
}
