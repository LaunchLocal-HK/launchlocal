import Script from "next/script";

export function Assistant() {
  return (
    <details className="mt-12 border-t pt-5">
      <summary>Campaign assistant · Bring your own key</summary>
      <p>
        Your chat goes to the model provider you select. This session is
        separate from the demo.
      </p>
      <div id="agent-app" />
      <Script type="module" id="launchlocal-runtime">{`
      import {boot} from '/runtime/index.js'
      boot('#agent-app', {originUrl: location.origin+'/', sandboxWorkerUrl: location.origin+'/runtime/sandbox-worker.js'})
        .catch(() => document.querySelector('#agent-app').textContent='Assistant unavailable.')
    `}</Script>
    </details>
  );
}
