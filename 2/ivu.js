(() => {
  const progress = document.querySelector('.progress');

  const updateProgress = () => {
    if (!progress) return;
    const available = document.documentElement.scrollHeight - innerHeight;
    const percent = available > 0 ? Math.min(100, Math.max(0, scrollY / available * 100)) : 0;
    progress.style.width = `${percent}%`;
  };

  const fallbackCopy = (value) => {
    const field = document.createElement('textarea');
    field.value = value;
    field.setAttribute('readonly', '');
    field.style.position = 'fixed';
    field.style.opacity = '0';
    document.body.append(field);
    field.select();
    document.execCommand('copy');
    field.remove();
  };

  addEventListener('scroll', updateProgress, { passive: true });
  addEventListener('resize', updateProgress, { passive: true });
  updateProgress();

  document.querySelectorAll('[data-year]').forEach((node) => {
    node.textContent = new Date().getFullYear();
  });

  const rotatingTitle = document.querySelector('[data-rotating-title]');
  if (rotatingTitle) {
    const phrases = rotatingTitle.dataset.rotatingTitle.split('|').filter(Boolean);
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    let phraseIndex = 0;

    const formatPhrase = (phrase) => phrase
      .split('/')
      .slice(0, 2)
      .map((line) => `<span class="rotating-line">${line}</span>`)
      .join('');

    const showNextPhrase = () => {
      phraseIndex = (phraseIndex + 1) % phrases.length;
      const update = () => { rotatingTitle.innerHTML = formatPhrase(phrases[phraseIndex]); };

      if (reducedMotion.matches) {
        update();
        return;
      }

      const outgoing = rotatingTitle.animate([
        { opacity: 1, transform: 'translateY(0)', filter: 'blur(0)' },
        { opacity: 0, transform: 'translateY(-18px)', filter: 'blur(7px)' }
      ], { duration: 300, easing: 'cubic-bezier(.7, 0, 1, 1)', fill: 'forwards' });

      outgoing.finished.then(() => {
        update();
        rotatingTitle.animate([
          { opacity: 0, transform: 'translateY(18px)', filter: 'blur(7px)' },
          { opacity: 1, transform: 'translateY(0)', filter: 'blur(0)' }
        ], { duration: 460, easing: 'cubic-bezier(.16, 1, .3, 1)', fill: 'forwards' });
      }).catch(update);
    };

    setInterval(showNextPhrase, 3200);
  }

  document.addEventListener('click', async (event) => {
    const button = event.target.closest('[data-copy]');
    if (!button) return;

    const value = button.dataset.copy || '';
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(value);
      else fallbackCopy(value);
      const previous = button.textContent;
      button.textContent = 'Скопировано';
      setTimeout(() => { button.textContent = previous; }, 1600);
    } catch {
      fallbackCopy(value);
    }
  });
})();
