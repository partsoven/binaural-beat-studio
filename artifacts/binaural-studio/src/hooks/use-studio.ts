import { useCallback, useEffect, useRef, useState } from 'react';
import { engine, errMsg, type Layer, type ToneReadout } from '@/lib/engine';
import { applyLock, makeLayer, MAX_LAYERS, newId, type LayerType, type Lock } from '@/lib/layers';
import { speakerLayers } from '../../../../packages/presets';
import { player } from '@/lib/player';
import { useQuick } from '@/lib/quick-storage';
import { fromB64, readAck, readSaves, toB64, writeAck, writeSaves, type SavedDesign } from '@/lib/storage';
import { useEngineStatus } from '@/hooks/use-engine-status';

interface H { layers: Layer[]; past: Layer[][]; future: Layer[][] }
type Pending = 'play' | 'test' | null;
const initialLayers: Layer[] = [makeLayer('binaural')];

export function useStudio() {
  const { status, error: initError, retry } = useEngineStatus();
  const [h, setH] = useState<H>({ layers: initialLayers, past: [], future: [] });
  const hRef = useRef(h);
  const lastKey = useRef<string | null>(null);
  const lastT = useRef(0);
  const textSrc = useRef<'ui' | 'text'>('ui');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [text, setText] = useState('');
  const [textError, setTextError] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [testing, setTesting] = useState(false);
  const [normalize, setNormalize] = useState(true);
  const [volume, setVolume] = useState(30);
  const [glide, setGlide] = useState(300);
  const [readouts, setReadouts] = useState<ToneReadout[]>([]);
  const [ear, setEar] = useState<'left' | 'right' | null>(null);
  const [engineError, setEngineError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState(initialLayers[0].id);
  const [lock, setLock] = useState<Lock>('none');
  const [acked, setAcked] = useState(readAck);
  const [gate, setGate] = useState<Pending>(null);
  const [saves, setSaves] = useState<SavedDesign[]>(readSaves);
  // Speaker mode plays binaural layers as monaural; the design itself is unchanged.
  const speaker = useQuick().listening === 'speaker';

  const layers = h.layers;
  const selected = layers.find((l) => l.id === selectedId) ?? layers[0];

  const commit = useCallback((fn: (ls: Layer[]) => Layer[], key?: string) => {
    const cur = hRef.current;
    const next = fn(cur.layers);
    if (next === cur.layers) return;
    const now = performance.now();
    const co = !!key && key === lastKey.current && now - lastT.current < 800;
    lastKey.current = key ?? null;
    lastT.current = now;
    const nh = { layers: next, past: co ? cur.past : [...cur.past, cur.layers].slice(-100), future: [] };
    hRef.current = nh;
    setH(nh);
  }, []);

  const undo = useCallback(() => {
    const cur = hRef.current;
    if (!cur.past.length) return;
    lastKey.current = null;
    const nh = { layers: cur.past[cur.past.length - 1], past: cur.past.slice(0, -1), future: [cur.layers, ...cur.future] };
    hRef.current = nh; setH(nh);
  }, []);
  const redo = useCallback(() => {
    const cur = hRef.current;
    if (!cur.future.length) return;
    lastKey.current = null;
    const nh = { layers: cur.future[0], past: [...cur.past, cur.layers].slice(-100), future: cur.future.slice(1) };
    hRef.current = nh; setH(nh);
  }, []);

  const loadLayers = useCallback((ls: Layer[]) => {
    if (!ls.length) throw new Error('No layers found.');
    if (ls.length > MAX_LAYERS) throw new Error(`Maximum of ${MAX_LAYERS} layers.`);
    const prev = hRef.current.layers;
    const mapped = ls.map((l, i) => ({ ...l, id: prev[i]?.id ?? newId() }));
    commit(() => mapped);
    setSelectedId(mapped[0].id);
  }, [commit]);

  // engine callbacks
  useEffect(() => {
    engine.onReadouts = setReadouts;
    engine.onEar = setEar;
    engine.onError = (m) => setEngineError(m);
    return () => {
      engine.onReadouts = null; engine.onEar = null; engine.onError = null;
      try { engine.stop(); engine.endHeadphoneTest(); } catch { /* shutting down */ }
    };
  }, []);

  // share link on load (paused)
  useEffect(() => {
    if (status !== 'ready') return;
    const m = window.location.hash.match(/[#&]d=([^&]+)/);
    // Also accept /lab?t=..., holding plain or encoded tone text.
    const t = window.location.search.match(/[?&]t=([^&]+)/);
    if (!m && !t) return;
    try {
      let text: string;
      if (m) text = fromB64(m[1]);
      else {
        text = decodeURIComponent(t![1]);
        if (!text.includes('/')) text = fromB64(text);
      }
      loadLayers(engine.parse(text));
      setNotice('Shared design loaded. Paused until you press Play.');
    } catch (e) {
      setEngineError(`Could not read shared link: ${errMsg(e)}`);
    }
  }, [status, loadLayers]);

  // layers -> text
  useEffect(() => {
    if (status !== 'ready') return;
    if (textSrc.current === 'text') { textSrc.current = 'ui'; return; }
    try { setText(engine.format(h.layers)); setTextError(null); } catch (e) { setTextError(errMsg(e)); }
  }, [h.layers, status]);

  // text -> layers (debounced 150ms)
  const onText = useCallback((t: string) => {
    setText(t);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      try {
        const ls = engine.parse(t);
        if (!ls.length) throw new Error('No layers found.');
        if (ls.length > MAX_LAYERS) throw new Error(`Maximum of ${MAX_LAYERS} layers.`);
        const prev = hRef.current.layers;
        const mapped = ls.map((l, i) => ({ ...l, id: prev[i]?.id ?? newId() }));
        setTextError(null);
        if (JSON.stringify(mapped) === JSON.stringify(prev)) return;
        textSrc.current = 'text';
        commit(() => mapped, 'text');
      } catch (e) { setTextError(errMsg(e)); }
    }, 150);
  }, [commit]);

  // live updates
  useEffect(() => {
    if (!playing) return;
    try { engine.update(speaker ? speakerLayers(layers) : layers, { normalize, volume, glide }); } catch (e) { setEngineError(errMsg(e)); }
  }, [playing, layers, speaker, normalize, volume, glide]);

  const doPlay = useCallback(async () => {
    try {
      setEngineError(null);
      try { (navigator as unknown as { audioSession?: { type: string } }).audioSession!.type = 'playback'; } catch { /* unsupported */ }
      if (testing) { engine.endHeadphoneTest(); setTesting(false); setEar(null); }
      player.pause();
      const design = hRef.current.layers;
      await engine.play(speaker ? speakerLayers(design) : design, { normalize, volume, glide });
      setPlaying(true);
    } catch (e) { setEngineError(errMsg(e)); }
  }, [normalize, volume, glide, testing, speaker]);
  const stop = useCallback(() => { engine.stop(); setPlaying(false); setReadouts([]); }, []);
  const doTest = useCallback(async () => {
    try {
      setEngineError(null);
      try { (navigator as unknown as { audioSession?: { type: string } }).audioSession!.type = 'playback'; } catch { /* unsupported */ }
      if (playing) stop();
      player.pause();
      await engine.headphoneTest();
      setTesting(true);
    } catch (e) { setEngineError(errMsg(e)); }
  }, [playing, stop]);
  const endTest = useCallback(() => { engine.endHeadphoneTest(); setTesting(false); setEar(null); }, []);
  // A preset started from the mini player silences Beat Lab.
  useEffect(() => player.onWillPlay(() => { stop(); endTest(); }), [stop, endTest]);

  const gated = (p: Exclude<Pending, null>) => {
    if (!acked) { setGate(p); return; }
    void (p === 'play' ? doPlay() : doTest());
  };
  const requestPlay = () => gated('play');
  const requestTest = () => gated('test');
  const acceptGate = () => {
    writeAck(); setAcked(true);
    const p = gate; setGate(null);
    if (p === 'play') void doPlay(); else if (p === 'test') void doTest();
  };
  const cancelGate = () => setGate(null);

  const updateLayer = useCallback((id: string, patch: Partial<Layer>, key?: string) => {
    commit((ls) => ls.map((l) => (l.id === id ? applyLock(l, patch, id === selectedId ? lock : 'none') : l)),
      key ?? `${id}:${Object.keys(patch).join()}`);
  }, [commit, selectedId, lock]);

  const addLayer = (t: LayerType) => {
    if (hRef.current.layers.length >= MAX_LAYERS) return;
    const l = makeLayer(t);
    commit((ls) => [...ls, l]);
    setSelectedId(l.id);
  };
  const removeLayer = (id: string) => commit((ls) => (ls.length > 1 ? ls.filter((l) => l.id !== id) : ls));
  const moveLayer = (from: number, to: number) => commit((ls) => {
    if (to < 0 || to >= ls.length || from === to) return ls;
    const c = [...ls]; const [x] = c.splice(from, 1); c.splice(to, 0, x); return c;
  });

  const saveDesign = (name: string) => {
    try {
      const entry = { id: newId(), name: name.trim() || 'Untitled', text: engine.format(hRef.current.layers), savedAt: Date.now() };
      const next = [entry, ...saves];
      if (!writeSaves(next)) throw new Error('Browser storage is unavailable.');
      setSaves(next); setNotice(`Saved "${entry.name}".`);
    } catch (e) { setEngineError(errMsg(e)); }
  };
  const loadSave = (s: SavedDesign) => {
    try { loadLayers(engine.parse(s.text)); setNotice(`Loaded "${s.name}".`); } catch (e) { setEngineError(errMsg(e)); }
  };
  const removeSave = (id: string) => {
    const next = saves.filter((s) => s.id !== id);
    writeSaves(next); setSaves(next);
  };
  const shareUrl = () => {
    const t = engine.format(hRef.current.layers);
    return `${window.location.origin}${window.location.pathname}#d=${toB64(t)}`;
  };

  return {
    status, initError, retry, layers, selected, setSelectedId, lock, setLock,
    canUndo: h.past.length > 0, canRedo: h.future.length > 0, undo, redo,
    text, onText, textError, playing, testing, ear, normalize, setNormalize, volume, setVolume, glide, setGlide,
    readouts, engineError, setEngineError, notice, setNotice,
    requestPlay, stop, requestTest, endTest, gate, acceptGate, cancelGate,
    updateLayer, addLayer, removeLayer, moveLayer, saves, saveDesign, loadSave, removeSave, shareUrl,
  };
}
