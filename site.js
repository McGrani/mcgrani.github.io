// Clips: each .clip loads its video only when it scrolls into view, plays muted on a loop
// while it's on screen, and pauses when it leaves. A click pauses or resumes it.
// A clip whose file isn't in media/ yet: with the draft line on the page it shows "Clip coming";
// without it (the published page) the clip is left out, and so is an empty clip column.
// Browsers allow muted autoplay; with reduced motion on, clips wait for a click instead.
{
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const draft = !!document.getElementById('draft-note');
  const clips = document.querySelectorAll('.clip');

  const drop = fig => {
    const box = fig.parentElement;
    fig.remove();
    if (box && box.classList.contains('clips') && !box.querySelector('.clip, .still')) {
      const grid = box.parentElement;
      box.remove();
      if (grid && grid.classList.contains('case-grid')) grid.classList.add('no-clips');
    }
  };

  // On the published page, ask the server up front which files exist, so missing clips are
  // gone before anyone scrolls to them (a file opened straight from disk can't be asked; there
  // the clip drops out when it fails to load).
  if (!draft) {
    for (const fig of document.querySelectorAll('.clip, .still, .reel')) {
      fetch(fig.dataset.src, { method: 'HEAD' })
        .then(r => { if (!r.ok) drop(fig); })
        .catch(() => {});
    }
  }

  // Stills (a screenshot of a moment): a missing picture shows as a striped box in the draft,
  // and is left out on the published page.
  for (const img of document.querySelectorAll('.still img')) {
    img.addEventListener('error', () => { if (!draft) drop(img.closest('.still')); }, { once: true });
  }

  const play = fig => {
    const p = fig.querySelector('video').play();
    if (p) p.catch(() => {});
  };

  const load = fig => {
    const v = fig.querySelector('video');
    if (!fig.dataset.state) {
      fig.dataset.state = 'loading';
      v.addEventListener('loadeddata', () => {
        fig.dataset.state = 'paused';
        if (!reduce && fig.dataset.seen === '1' && !fig.dataset.held) play(fig);
      }, { once: true });
      v.addEventListener('error', () => { if (draft) fig.dataset.state = 'missing'; else drop(fig); }, { once: true });
      v.addEventListener('play', () => { if (fig.dataset.state !== 'missing') fig.dataset.state = 'ready'; });
      v.addEventListener('pause', () => { if (fig.dataset.state === 'ready') fig.dataset.state = 'paused'; });
      // preload="none" in the HTML keeps the page light; switch it on now that the clip is wanted.
      v.preload = 'auto';
      v.src = fig.dataset.src;
    }
    return v;
  };

  const watcher = new IntersectionObserver(entries => {
    for (const e of entries) {
      const fig = e.target;
      fig.dataset.seen = e.isIntersecting ? '1' : '0';
      if (e.isIntersecting) {
        load(fig);
        if (!reduce && fig.dataset.state === 'paused' && !fig.dataset.held) play(fig);
      } else {
        const v = fig.querySelector('video');
        if (!v.paused) v.pause();
      }
    }
  }, { threshold: 0.5 });

  for (const fig of clips) {
    watcher.observe(fig);
    fig.querySelector('.screen').addEventListener('click', () => {
      const v = load(fig);
      const state = fig.dataset.state;
      if (state === 'missing' || state === 'loading') return;
      if (v.paused) { delete fig.dataset.held; play(fig); }
      else { fig.dataset.held = '1'; v.pause(); }
    });
  }

  // The showreel: with sound and controls, so it only starts when asked. Until media/reel.mp4
  // exists, a small probe finds it missing and the slot shrinks to a one-line note.
  const reel = document.querySelector('.reel');
  if (reel) {
    const v = reel.querySelector('video');
    const probe = document.createElement('video');
    probe.muted = true;
    probe.preload = 'metadata';
    probe.addEventListener('error', () => { if (draft) reel.classList.add('absent'); else drop(reel); }, { once: true });
    probe.src = reel.dataset.src;
    v.addEventListener('error', () => {
      reel.classList.remove('playing');
      reel.classList.add('missing');
    });
    reel.querySelector('.play').addEventListener('click', () => {
      reel.classList.remove('missing');
      reel.classList.add('playing');
      v.src = reel.dataset.src;
      const p = v.play();
      if (p) p.catch(() => {});
    });
  }
}
