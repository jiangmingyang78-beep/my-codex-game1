export const panel = `
<main aria-label="Tidal exploration">
  <section class="forest-map" aria-label="Expedition map">
    <canvas aria-label="Tidal valley. Tap to travel or use arrow keys." tabindex="0"></canvas>
  </section>
  <header class="ridge">
    <a href="./" id="home">‹ Menu</a>
    <div><h1>Forest Edge</h1><small>TIDAL &nbsp; / &nbsp; 2.4</small></div>
    <time id="clock"></time>
    <button id="pause">Pause</button><button id="options">Journal</button>
  </header>
  <nav aria-label="Valley tools" id="tools">
    <button id="zoomIn" aria-label="Zoom in">+</button>
    <button id="zoomOut" aria-label="Zoom out">−</button>
    <button id="lens">Water</button>
    <button id="rain">Rain</button>
    <button id="fire">Fire</button>
    <button id="inspect">Inspect</button>
    <button id="watch">Wildlife</button>
  </nav>
  <footer>
    <div role="status" id="note">Preparing the valley…</div>
    <div class="trail"><span id="track"></span><span id="sign"></span></div>
    <div id="party">
      <button id="deer">Deer</button><button id="otter">Otter</button>
      <button id="eagle">Eagle</button><button id="auto">Roam</button>
    </div>
  </footer>
  <dialog id="journal" aria-labelledby="heading">
    <h2 id="heading">Valley journal</h2>
    <p id="ledger"></p>
    <p>Tap land to travel. Drag to look around. Use the arrow keys or WASD to walk. Select the otter twice to dive or the eagle twice to change altitude.</p>
    <p>Inspect explored ground to read the water and soil. Rain draws from the air. Fire consumes fuel. Watch how the valley changes.</p>
    <p>Each seed has its own save. Unpaused valleys advance one step per ten seconds away, up to 1,200 steps. Earlier Forest Edge saves remain on this device.</p>
    <label>Valley seed <input id="seed" type="number" min="0" max="4294967295" required></label>
    <button id="open">Visit</button>
    <button id="backup" hidden>Export earlier Forest Edge save</button>
    <p id="result" role="status"></p>
    <button id="save">Save</button><button id="close">Back to valley</button>
  </dialog>
</main>`
