// A browser with no usable GPU draws in software, far too slowly for the 3D or the
// cloth: it gets the flat version. ?3d=force skips that check, to test the 3D path on such a machine. Too slow
// to answer counts as no GPU. A browser the worker can't test in is asked here instead,
// which is quick wherever there is no software fallback to start up.
export const gpu = new Promise((resolve) => {
  const direct = () => {
    try {
      resolve(!!document.createElement('canvas').getContext('webgl2'));
    } catch {
      resolve(false);
    }
  };
  let worker;
  try {
    worker = new Worker(new URL('./gpu.worker.js', import.meta.url), { type: 'module' });
  } catch {
    return direct();
  }
  const timer = setTimeout(() => done(false), 2000);
  const done = (answer) => {
    clearTimeout(timer);
    worker.terminate();
    if (answer === null) direct();
    else resolve(answer);
  };
  worker.onmessage = (e) => done(e.data);
  worker.onerror = () => done(null);
  worker.postMessage(new URLSearchParams(location.search).get('3d') === 'force');
});
