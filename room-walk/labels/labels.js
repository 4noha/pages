// 物の名札(v67): 物に近づいて画面の中央へ入れると、その物の作者の X アカウントを出す。
//   物の位置と文字は assets/labels/labels.json(部屋の座標 [x, y, z] m)。near_m より近く、視線が aim_deg 以内に入ったときだけ出す。
//   文字は美咲フォント(assets/fonts/misaki_gothic.ttf、8x8 ドット。ライセンスは assets/fonts/misaki_LICENSE.txt)。ドットが崩れないよう、大きさは 8px の整数倍にする。
//   手前に物があって隠れているかは見ていない(距離と向きだけ)。
import * as THREE from 'three';
const X_ICON = '<svg viewBox="0 0 24 24" width="24" height="24" aria-label="X"><rect width="24" height="24" rx="5" fill="#000"/><path fill="#fff" transform="translate(4.2 4.2) scale(0.65)" d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>';
const CSS = `
.objtag { position: fixed; left: 0; top: 0; z-index: 4; pointer-events: none; text-decoration: none; cursor: pointer; display: flex; align-items: center; gap: 8px; padding: 6px 10px 6px 10px; background: rgba(12,12,12,.82); border: 2px solid #fff; color: #fff;
  font: 24px/24px 'Misaki', monospace; letter-spacing: 0; white-space: nowrap; -webkit-font-smoothing: none; font-smooth: never; text-rendering: optimizeSpeed; opacity: 0; transition: opacity .18s; will-change: transform, opacity; }
.objtag.on { opacity: 1; pointer-events: auto; }
.objtag svg { display: block; border: 1px solid #777; border-radius: 6px; }
.objtag::after { content: ''; position: absolute; left: 50%; top: 100%; width: 2px; height: 20px; margin-left: -1px; background: #fff; }`;
export async function setupLabels(version) {
  const cfg = await fetch(new URL(`../assets/labels/labels.json?v=${version}`, import.meta.url), { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error('labels.json ' + r.status); return r.json(); });
  const face = new FontFace('Misaki', `url(${new URL('../assets/fonts/misaki_gothic.ttf', import.meta.url).href})`); document.fonts.add(await face.load());
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  const items = cfg.labels.map((l) => { const el = document.createElement(l.url ? 'a' : 'div'); el.className = 'objtag'; if (l.url) { el.href = l.url; el.target = '_blank'; el.rel = 'noopener'; } el.dataset.id = l.id;
    const a = document.createElement('span'); a.textContent = l.prefix || ''; const b = document.createElement('span'); b.textContent = l.x;
    if (l.prefix) el.append(a); el.insertAdjacentHTML('beforeend', X_ICON); el.append(b); document.body.appendChild(el);
    return { ...l, el, p: new THREE.Vector3(l.pos[0], l.pos[2], -l.pos[1]), q: new THREE.Vector3(l.pos[0], l.pos[2] + (l.tag_up_m || 0), -l.pos[1]), on: false }; });   // v97: tag_up_m = 名札を出す高さだけ上へずらす(視線の基準点 pos はそのまま)
  const v = new THREE.Vector3(), f = new THREE.Vector3(), cosAim = Math.cos(cfg.aim_deg * Math.PI / 180);
  // v68: 名札が出ている間に押すと、その X のページを新しいタブで開く。タッチは名札そのもの(a 要素)を押す。マウスは視点を動かしている間(ポインタを画面に固定中)に画面を押すと main.js が open() を呼ぶ
  return { items, flags: {}, current() { return items.find((it) => it.on && it.url) || null; }, open() { const it = this.current(); if (!it) return false; window.open(it.url, '_blank', 'noopener'); return true; }, update(camera, active) {
    camera.updateMatrixWorld(); camera.getWorldDirection(f);
    let best = null, bc = -2;                                                       // v93: 条件に合う物が 2 つ以上あるときは、視線にいちばん近い 1 つだけ出す(隣り合ったカードで名札が重ならないように)
    for (const it of items) { v.copy(it.p).sub(camera.position); const d = v.length(), c = v.dot(f) / d; if (active && (!it.when || this.flags[it.when]) && d < (it.near_m || cfg.near_m) && d > 0.05 && c > (it.aim_deg ? Math.cos(it.aim_deg * Math.PI / 180) : cosAim) && c > bc) { bc = c; best = it; } }
    for (const it of items) {
      const on = it === best;
      if (on) { v.copy(it.q).project(camera); const sx = Math.round((v.x + 1) / 2 * innerWidth), sy = Math.round((1 - v.y) / 2 * innerHeight);
        it.el.style.transform = `translate(${sx}px, ${sy - (it.lift_px || 40)}px) translate(-50%, -100%)`; }
      if (on !== it.on) { it.on = on; it.el.classList.toggle('on', on); }
    } } };
}
