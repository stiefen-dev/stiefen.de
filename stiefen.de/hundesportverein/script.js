const menuBtn = document.getElementById('menuBtn');
const mainNav = document.getElementById('mainNav');
const yearEl = document.getElementById('year');
const mobileMenuQuery = window.matchMedia('(max-width: 700px)');

yearEl.textContent = new Date().getFullYear();

function setMenuOpen(open) {
  mainNav.classList.toggle('open', open);
  menuBtn.setAttribute('aria-expanded', String(open));
  document.body.classList.toggle('menu-open', open && mobileMenuQuery.matches);
}

menuBtn.addEventListener('click', () => {
  setMenuOpen(!mainNav.classList.contains('open'));
});

mainNav.querySelectorAll('a').forEach((link) => {
  link.addEventListener('click', () => setMenuOpen(false));
});

window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    setMenuOpen(false);
  }
});

window.addEventListener('resize', () => {
  if (!mobileMenuQuery.matches) {
    setMenuOpen(false);
  }
});

const observer = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
      }
    });
  },
  { threshold: 0.12 }
);

document.querySelectorAll('.reveal').forEach((el) => observer.observe(el));
