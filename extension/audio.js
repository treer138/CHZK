// Only restore a previously audible source. Never control ad playback.
(() => {
  const mid = '#midAdPlayerWrapper,#midAdVideoContainer,.chzzk_player.type_vod .webplayer-internal-core-ad-ui';
  const excluded = mid + ',#preAdPlayerWrapper,#preAdVideoContainer,#prePlayer,#midPlayer';
  const source = 'video.webplayer-internal-video';
  const audible = new WeakMap(), pending = new Map();
  const isSource = v => v.matches(source) && !v.closest(excluded);
  function playingAd(v){
    const box = v.closest(mid);
    return box && !v.paused && !v.ended && !box.closest('[hidden],[aria-hidden=true]') &&
      getComputedStyle(box).display !== 'none';
  }
  function remember(v){
    if(!isSource(v) || pending.has(v) || v.paused)return;
    if(!v.muted && v.volume>0)audible.set(v,location.pathname);
    else audible.delete(v);
  }
  function start(ad){
    if(!playingAd(ad))return;
    const root = ad.closest('.chzzk_player,.u_rmcplayer,.pzp-pc,.pzp-mobile,[data-role="player"]') || document;
    const sources = [...root.querySelectorAll(source)].filter(isSource);
    if(sources.length!==1)return;
    const v = sources[0], path = location.pathname;
    if(pending.has(v) || audible.get(v)!==path)return;
    const state = {root,path};
    pending.set(v,state);
    // A skipped ad can disappear without firing ended or pause.
    function check(){
      if(pending.get(v)!==state)return;
      if(!v.isConnected || !root.contains(v) || !isSource(v) || path!==location.pathname){
        pending.delete(v);
        audible.delete(v);
        return;
      }
      if([...root.querySelectorAll('video,audio')].some(playingAd)){
        state.settling=false;
      }else if(state.settling){
        pending.delete(v);
        audible.delete(v);
        if(v.muted && v.volume>0)v.muted=false;
        remember(v);
        return;
      }else state.settling=true;
      setTimeout(check,180);
    }
    check();
  }
  for(const event of ['play','playing','volumechange']){
    document.addEventListener(event,({target:v})=>{
      if(!(v instanceof HTMLMediaElement))return;
      if(v.closest(mid))return start(v);
      if(v.muted && audible.has(v) && !pending.has(v)){
        for(const ad of document.querySelectorAll('video,audio'))start(ad);
      }
      remember(v);
    },true);
  }
  document.addEventListener('loadstart',({target:v})=>{
    pending.delete(v);
    audible.delete(v);
  },true);
  document.querySelectorAll(source).forEach(remember);
})();
