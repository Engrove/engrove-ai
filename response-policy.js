// Used for static files and for negotiated articles.
export const policy={
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
  "Content-Security-Policy": "default-src 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'; frame-src 'none'; img-src 'self' data: https://*.clarity.ms https://*.google-analytics.com https://*.googletagmanager.com; style-src 'self'; script-src 'self' https://www.googletagmanager.com https://*.clarity.ms; connect-src 'self' https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com https://*.clarity.ms; form-action 'none'",
  "Cache-Control": "public, max-age=0, must-revalidate",
  "Content-Signal": "search=yes, ai-input=yes"
}
