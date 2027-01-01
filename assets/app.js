document.documentElement.classList.add('js-enabled');

const menuButton = document.querySelector('.menu-toggle');
const navigation = document.querySelector('#navigation');
function closeMenu() {
  if (!navigation || !menuButton) return;
  navigation.classList.remove('open');
  menuButton.setAttribute('aria-expanded', 'false');
  menuButton.setAttribute('aria-label', 'Open navigation');
}
menuButton?.addEventListener('click', () => {
  const expanded = menuButton.getAttribute('aria-expanded') !== 'true';
  menuButton.setAttribute('aria-expanded', String(expanded));
  menuButton.setAttribute('aria-label', expanded ? 'Close navigation' : 'Open navigation');
  navigation.classList.toggle('open', expanded);
});
navigation?.querySelectorAll('a').forEach(link => link.addEventListener('click', closeMenu));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') closeMenu();
});
document.addEventListener('click', event => {
  if (!event.target.closest('.nav-wrap')) closeMenu();
});

const grid = document.querySelector('.service-grid');
const allButton = document.querySelector('#all-services');
const filters = [...document.querySelectorAll('[data-filter]')];
let expandedServices = false;
let activeCategory = 'all';
function applyServiceFilter() {
  if (!grid) return;
  grid.classList.toggle('show-all', expandedServices || activeCategory !== 'all');
  grid.querySelectorAll('.service-card').forEach(card => {
    card.hidden = activeCategory !== 'all' && card.dataset.category !== activeCategory;
  });
  filters.forEach(button => {
    const selected = button.dataset.filter === activeCategory;
    button.classList.toggle('active', selected);
    button.setAttribute('aria-pressed', String(selected));
  });
  if (allButton) {
    allButton.hidden = activeCategory !== 'all';
    allButton.setAttribute('aria-expanded', String(expandedServices));
    allButton.innerHTML = `${expandedServices ? 'Show featured services' : 'View all 12 services'} <svg class="icon" aria-hidden="true"><use href="#i-plus"></use></svg>`;
  }
}
filters.forEach(button => button.addEventListener('click', () => {
  activeCategory = button.dataset.filter;
  applyServiceFilter();
}));
allButton?.addEventListener('click', () => {
  expandedServices = !expandedServices;
  applyServiceFilter();
  if (!expandedServices) document.querySelector('#services').scrollIntoView({behavior: 'smooth', block: 'start'});
});

const revealTargets = document.querySelectorAll('.reveal');
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('revealed');
        observer.unobserve(entry.target);
      }
    });
  }, {threshold: 0.08});
  revealTargets.forEach(target => observer.observe(target));
} else revealTargets.forEach(target => target.classList.add('revealed'));

const dialog = document.querySelector('#areas-dialog');
const areaSearch = document.querySelector('#area-search');
const areaResults = document.querySelector('#area-results');
const areaCount = document.querySelector('#area-count');
let neighborhoods = [];
let areaLoading;
let scrollBeforeDialog = 0;
function renderAreas() {
  const query = areaSearch.value.toLocaleLowerCase().trim();
  const matches = neighborhoods.filter(name => name.toLocaleLowerCase().includes(query));
  areaResults.replaceChildren();
  matches.forEach(name => {
    const item = document.createElement('span');
    item.className = 'area-result';
    item.textContent = name;
    areaResults.append(item);
  });
  if (!matches.length) {
    const message = document.createElement('p');
    message.className = 'area-empty';
    message.textContent = 'No listed neighborhood matches. Call (516) 970-4641 to confirm your address.';
    areaResults.append(message);
  }
  areaCount.textContent = `${matches.length} ${matches.length === 1 ? 'listed area' : 'listed areas'}`;
}
document.querySelector('#open-areas')?.addEventListener('click', async () => {
  dialog.showModal();
  scrollBeforeDialog = window.scrollY;
  document.body.style.overflow = 'hidden';
  areaSearch.focus();
  if (!areaLoading) {
    areaCount.textContent = 'Loading service areas…';
    areaLoading = fetch('/assets/areas.json').then(response => {
      if (!response.ok) throw new Error('Unable to load areas');
      return response.json();
    }).then(data => {
      neighborhoods = data;
    }).catch(() => {
      neighborhoods = ['Queens', 'Brooklyn', 'Manhattan', 'The Bronx', 'Staten Island', 'Nassau County', 'Suffolk County', 'Fresh Meadows'];
    });
  }
  await areaLoading;
  renderAreas();
});
document.querySelector('.close-dialog')?.addEventListener('click', () => dialog.close());
dialog?.addEventListener('click', event => {
  const bounds = dialog.getBoundingClientRect();
  if (event.target === dialog && (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom)) dialog.close();
});
dialog?.addEventListener('close', () => {
  document.body.style.overflow = '';
  window.scrollTo({top: scrollBeforeDialog, behavior: 'instant'});
});
areaSearch?.addEventListener('input', renderAreas);

const toast = document.querySelector('.toast');
let toastTimer;
function showToast(message) {
  if (!toast) return;
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.add('visible');
  toastTimer = setTimeout(() => toast.classList.remove('visible'), 6500);
}
