import { TopBar } from './TopBar.js';
import { StageViewport } from './StageViewport.js';
import { InspectorRail } from './InspectorRail.js';
import { TimelineDock } from './TimelineDock.js';
import { ExportDialog } from './ExportDialog.js';
import { coerceToDanceDoc, markDirty } from '../state/doc.js';

export class AppShell {
  constructor(store) {
    this.store = store;
    this.topbar = new TopBar(store, this);
    this.stage = new StageViewport(store);
    this.inspector = new InspectorRail(store);
    this.timeline = new TimelineDock(store);
    this.exportDialog = new ExportDialog(store);
  }
  mount(root) {
    root.innerHTML = '';
    const el = document.createElement('div');
    el.className = 'app';
    el.append(this.topbar.el, this.mainEl = document.createElement('div'), this.timeline.el, this.exportDialog.el);
    this.mainEl.className = 'main';
    this.mainEl.append(this.stage.el, this.inspector.el);
    root.append(el);
    this.stage.mount();
    this.bind();
    this.store.sub(() => this.render());
    this.render();
  }
  bind() {
    window.addEventListener('keydown', (e) => {
      if (e.target.closest('input,textarea,select')) return;
      if (e.code === 'Space') { e.preventDefault(); this.store.patch(s => ({...s, ui:{...s.ui, playing:!s.ui.playing}})); }
      if (e.key.toLowerCase() === 'k') { e.preventDefault(); this.timeline.addKeyframe(); }
      if (e.key.toLowerCase() === 'p') { e.preventDefault(); this.inspector.addPin(this.store.get()); }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        const doc = e.shiftKey ? this.store.history.redo() : this.store.history.undo();
        this.store.patch(s => ({...s, doc}));
      }
    });
    document.addEventListener('dragover', e => e.preventDefault());
    document.addEventListener('drop', async e => {
      e.preventDefault();
      const file = e.dataTransfer?.files?.[0]; if (!file) return;
      try {
        const doc = coerceToDanceDoc(JSON.parse(await file.text()));
        this.store.history.commit(doc);
        this.store.patch(s => ({...s, doc, ui:{...s.ui, frame:0, playing:false}}));
      } catch (err) { console.error(err); alert(String(err.message || err)); }
    });
  }
  render() {
    const state = this.store.get();
    this.topbar.render(state);
    this.inspector.render(state);
    this.timeline.render(state);
    this.stage.render(state);
  }
}
