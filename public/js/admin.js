'use strict';

const analyticsData = document.querySelector('#analytics-data');
if (analyticsData && window.Chart) {
  let charts = {};
  try { charts = JSON.parse(analyticsData.dataset.charts || '{}'); } catch { charts = {}; }
  const colors = ['#0F5DA8', '#1B75BC', '#69B9FF', '#55A868', '#F0AD4E', '#C44E52'];
  document.querySelectorAll('canvas[data-analytics-chart]').forEach((canvas) => {
    const key = canvas.dataset.analyticsChart;
    const source = charts[key];
    if (!source) return;
    const type = canvas.dataset.chartType || 'line';
    const datasets = source.datasets.map((dataset, index) => ({
      ...dataset,
      borderColor: colors[index % colors.length],
      backgroundColor: type === 'doughnut' ? colors : `${colors[index % colors.length]}33`,
      borderWidth: 2,
      fill: type === 'line',
      tension: 0.3,
    }));
    new window.Chart(canvas, {
      type,
      data: { labels: source.labels, datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { intersect: false, mode: 'index' },
        scales: type === 'doughnut' ? {} : { y: { beginAtZero: true } },
        plugins: {
          legend: { display: type === 'doughnut', position: 'bottom' },
          tooltip: {
            callbacks: {
              label(context) {
                const value = Number(context.raw || 0);
                if (key === 'aiCost') return `${context.dataset.label}: $${value.toFixed(6)}`;
                if (key === 'averageResponseTime') return `${context.dataset.label}: ${Math.round(value)} ms`;
                return `${context.dataset.label}: ${value.toLocaleString()}`;
              },
            },
          },
        },
      },
    });
  });
}
