// "There is more below": a fading strip with a small arrow over the bottom edge of anything that scrolls (a long choice list, a
// menu page on a short phone screen), gone once the end is in view. Lists used to be sliced by their box with nothing to say so
// (the blind visual review, 2026-12-06). The strip sits beside the list in its parent, so it never disturbs the list's own layout.
let styled = false;
export function scrollCue(el) {
  if (!el?.parentNode) return;
  if (!styled) {
    styled = true;
    const s = document.createElement('style');
    s.textContent = `.hl-more.up { align-items: flex-start; padding: 3px 0 0; height: 28px; background: linear-gradient(rgba(11,13,22,.96) 28%, rgba(11,13,22,0)); border-radius: 12px 12px 0 0; } .hl-more { position: absolute; height: 36px; display: flex; align-items: flex-end; justify-content: center; padding-bottom: 3px; box-sizing: border-box; font: 900 13px/1 Nunito, system-ui, sans-serif; color: #d6f531; pointer-events: none; z-index: 4; background: linear-gradient(rgba(11,13,22,0), rgba(11,13,22,.96) 72%); border-radius: 0 0 12px 12px; }`;
    document.head.append(s);
  }
  let cue = el.__cue,
    cueUp = el.__cueUp;
  const upd = () => {
    const live = el.isConnected && !el.hidden && el.clientHeight > 0,
      more = live && el.scrollHeight - el.scrollTop - el.clientHeight > 8,
      above = live && el.scrollTop > 8;
    cue.style.display = more ? '' : 'none';
    cueUp.style.display = above ? '' : 'none';
    if (more) {
      cue.style.left = el.offsetLeft + 'px';
      cue.style.top = el.offsetTop + el.offsetHeight - 36 + 'px';
      cue.style.width = el.offsetWidth + 'px';
    }
    if (above) {
      cueUp.style.left = el.offsetLeft + 'px';
      cueUp.style.top = el.offsetTop + 'px';
      cueUp.style.width = el.offsetWidth + 'px';
    } // (and "more above": rows scrolled up under a header fade out, they are not sliced by it)
  };
  if (!cue || !cue.isConnected) {
    cue = el.__cue = document.createElement('div');
    cue.className = 'hl-more';
    cue.textContent = '▼';
    cue.style.display = 'none';
    el.parentNode.append(cue);
    cueUp = el.__cueUp = document.createElement('div');
    cueUp.className = 'hl-more up';
    cueUp.textContent = '▲';
    cueUp.style.display = 'none';
    el.parentNode.append(cueUp);
    el.addEventListener('scroll', upd, { passive: true });
    el.__cueUpd = upd;
  }
  requestAnimationFrame(el.__cueUpd);
  setTimeout(el.__cueUpd, 250);
}
