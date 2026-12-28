# ORYTH performance diagnostics

Opt-in, local-only diagnostics. No metrics are uploaded. Rendering quality, frame scheduling, and saved user data are unchanged.

## Enable
Open the web preview with `?orythPerf=1` appended to its URL.

## Read results
Open the browser developer console and inspect:
```js
window.__ORYTH_PERF__.metrics
```
- `pages`: navigation start to the next animation frame after the page commit.
- `planet`: roughly two-second samples of average JavaScript frame time, observed FPS, WebGL draw calls, and triangles.
- `storage`: duration of local persistence saves.

Clear samples with `window.__ORYTH_PERF__.clear()`. Samples stay in memory and disappear on reload.

This is not a substitute for Android GPU profiling. Use Android Studio Profiler or Perfetto for device-level CPU, GPU, and memory traces.
