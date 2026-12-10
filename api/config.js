function normalizeUrl(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  try {
    return new URL(s).origin;
  } catch (_) {
    return s.replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
  }
}

module.exports = function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({
    url: normalizeUrl(process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL),
    anonKey: (process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '').trim(),
    projectKey: (process.env.NNB_PROJECT_KEY || 'nnb-house').trim()
  });
};
