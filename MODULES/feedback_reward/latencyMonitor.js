window.LatencyMonitor = class LatencyMonitor {
  constructor() {
    this.samples = [];
  }

  start(label = "tap_to_feedback") {
    const t0 = performance.now();
    return () => {
      const durationMs = Number((performance.now() - t0).toFixed(2));
      const entry = { label, durationMs, passed100ms: durationMs < 100 };
      this.samples.push(entry);
      console.info("[QA4 Latency]", entry);
      return entry;
    };
  }

  summary() {
    if (!this.samples.length) {
      return { count: 0, avgMs: 0, maxMs: 0, passRate: "0%" };
    }
    const values = this.samples.map((s) => s.durationMs);
    const avgMs = Number((values.reduce((a, b) => a + b, 0) / values.length).toFixed(2));
    const maxMs = Math.max(...values);
    const passed = this.samples.filter((s) => s.passed100ms).length;
    return {
      count: values.length,
      avgMs,
      maxMs,
      passRate: `${((passed / values.length) * 100).toFixed(1)}%`
    };
  }
};