export function trackEvent(
  eventType: 'page_view' | 'section_view' | 'project_click' | 'certificate_preview' | 'social_click',
  targetId = '',
  path = window.location.pathname
) {
  try {
    void fetch('/api/analytics', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'PortfolioClient',
      },
      body: JSON.stringify({ eventType, targetId, path }),
      keepalive: true,
    }).catch(() => {
      // Never break UX for analytics
    });
  } catch {
    // Ignore
  }
}
