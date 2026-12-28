# ORYTH performance diagnostics

Opt-in, local-only diagnostics. No metrics are uploaded. Rendering quality, frame scheduling, navigation behavior, and saved user data are unchanged.

## Enable
Open the web preview with `?orythPerf=1` appended to its URL.

## Read results
Open the browser developer console and inspect:

```js
window.__ORYTH_PERF__.metrics
```

- `pages`: navigation start to the next animation frame after the page commit.
- `planet`: approximately two-second samples of average JavaScript time spent in the render call, observed frame rate, WebGL draw calls, and triangles.
- `storage`: duration of local persistence saves.

Clear samples with `window.__ORYTH_PERF__.clear()`. Samples stay in memory and disappear on reload.

The planet timing is a main-thread measurement, not a GPU completion timer. These diagnostics are not a substitute for Android GPU profiling; use Android Studio Profiler or Perfetto for device-level CPU, GPU, and memory traces.
