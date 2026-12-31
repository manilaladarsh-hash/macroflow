const menu = document.querySelector('.menu');
const navigation = document.querySelector('#navigation');
function setMenu(open) {
  navigation.classList.toggle('open', open);
  menu.setAttribute('aria-expanded', String(open));
}
menu.addEventListener('click', () => setMenu(!navigation.classList.contains('open')));
document.addEventListener('click', event => {
  if (!menu.contains(event.target)) setMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && navigation.classList.contains('open')) {
    setMenu(false);
    menu.focus();
  }
});

const preview = document.querySelector('.demo img');
const steps = document.querySelectorAll('.steps details');
for (const step of steps) {
  step.addEventListener('toggle', () => {
    if (!step.open) return;
    for (const other of steps) if (other !== step) other.open = false;
    const image = step.querySelector('img');
    preview.setAttribute("src", image.getAttribute("src"));
    if (step.getBoundingClientRect().top < 0) step.scrollIntoView({ block: "start", behavior: "instant" });
  });
}
