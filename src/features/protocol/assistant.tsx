import Script from "next/script";

export function Assistant() {
  return (
    <details className="mt-12 border-t pt-5">
      <summary>Campaign assistant · Bring your own key</summary>
      <p>
        Your selected model provider receives your chat and sample tool results.
        Previews do not save, approve or publish drafts.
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
