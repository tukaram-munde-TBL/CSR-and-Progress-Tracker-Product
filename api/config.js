/**
 * /api/config — Root Vercel Serverless Function for /gantt/ pages.
 * Serves public Supabase config (URL + publishable/anon key) from env vars.
 */
module.exports = function handler(req, res) {
    if (req.method !== 'GET') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    const url = process.env.SUPABASE_URL || process.env.REACT_APP_SUPABASE_URL;
    const anonKey = process.env.SUPABASE_ANON_KEY || process.env.REACT_APP_SUPABASE_ANON_KEY;

    if (!url || !anonKey) {
        console.error('[config] Missing SUPABASE_URL or SUPABASE_ANON_KEY environment variable.');
        return res.status(500).json({ error: 'Server configuration error. Contact the administrator.' });
    }

    res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=3600');
    return res.status(200).json({ url, anonKey });
}
