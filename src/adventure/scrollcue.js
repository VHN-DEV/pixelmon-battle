// "There is more below": a fading strip with a small arrow over the bottom edge of anything that scrolls (a long choice list, a
// menu page on a short phone screen), gone once the end is in view. Lists used to be sliced by their box with nothing to say so
// (the blind visual review, 2026-12-06). The strip sits beside the list in its parent, so it never disturbs the list's own layout.
let styled = false;
/** Gives a scrolling element its "more below" and "more above" strips (made once, kept on the element) and updates them now, a
 *  quarter second later and on every scroll. Needs a parent: the strips sit beside the element, placed over its edges. */
export function scrollCue(scroller) {
  if (!scroller?.parentNode) return;
  if (!styled) {
    styled = true;
    const style = document.createElement('style');
    style.textContent = `.hl-more.up { align-items: flex-start; padding: 3px 0 0; height: 28px; background: linear-gradient(rgba(11,13,22,.96) 28%, rgba(11,13,22,0)); border-radius: 12px 12px 0 0; } .hl-more { position: absolute; height: 36px; display: flex; align-items: flex-end; justify-content: center; padding-bottom: 3px; box-sizing: border-box; font: 900 13px/1 Nunito, system-ui, sans-serif; color: #d6f531; pointer-events: none; z-index: 4; background: linear-gradient(rgba(11,13,22,0), rgba(11,13,22,.96) 72%); border-radius: 0 0 12px 12px; }`;
    document.head.append(style);
  }
  let cue = scroller.__cue,
    cueUp = scroller.__cueUp;
  const update = () => {
    const live = scroller.isConnected && !scroller.hidden && scroller.clientHeight > 0,
      more = live && scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight > 8,
      above = live && scroller.scrollTop > 8;
    cue.style.display = more ? '' : 'none';
    cueUp.style.display = above ? '' : 'none';
    if (more) {
      cue.style.left = scroller.offsetLeft + 'px';
      cue.style.top = scroller.offsetTop + scroller.offsetHeight - 36 + 'px';
      cue.style.width = scroller.offsetWidth + 'px';
    }
    if (above) {
      cueUp.style.left = scroller.offsetLeft + 'px';
      cueUp.style.top = scroller.offsetTop + 'px';
      cueUp.style.width = scroller.offsetWidth + 'px';
    } // (and "more above": rows scrolled up under a header fade out, they are not sliced by it)
  };
  if (!cue || !cue.isConnected) {
    cue = scroller.__cue = document.createElement('div');
    cue.className = 'hl-more';
    cue.textContent = '▼';
    cue.style.display = 'none';
    scroller.parentNode.append(cue);
    cueUp = scroller.__cueUp = document.createElement('div');
    cueUp.className = 'hl-more up';
    cueUp.textContent = '▲';
    cueUp.style.display = 'none';
    scroller.parentNode.append(cueUp);
    scroller.addEventListener('scroll', update, { passive: true });
    scroller.__cueUpd = update;
  }
  // (on a later call the update made above is not used: the first call's, kept as __cueUpd, does the work)
  requestAnimationFrame(scroller.__cueUpd);
  setTimeout(scroller.__cueUpd, 250);
}
