export function mount(el, cfg = {}) {
  const label = cfg.label ?? 'Clicks';
  let count = 0;
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = `${label}: ${count}`;
  button.addEventListener('click', () => {
    count += 1;
    button.textContent = `${label}: ${count}`;
  });
  el.append(button);
}
