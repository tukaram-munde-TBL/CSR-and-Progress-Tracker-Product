const { createClient } = require('@supabase/supabase-js');

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX_REQUESTS = 20;
const adminRateBuckets = new Map();

function checkRateLimit(key) {
    const now = Date.now();
    const history = (adminRateBuckets.get(key) || []).filter((ts) => now - ts < RATE_WINDOW_MS);
    if (history.length >= RATE_MAX_REQUESTS) {
        adminRateBuckets.set(key, history);
        return false;
    }
    history.push(now);
    adminRateBuckets.set(key, history);
    return true;
}

async function checkPersistentRateLimit(supabaseAdmin, actorId) {
    const windowStartIso = new Date(Date.now() - RATE_WINDOW_MS).toISOString();
    try {
        const { count, error } = await supabaseAdmin
            .from('admin_audit_logs')
            .select('id', { count: 'exact', head: true })
            .eq('actor_id', actorId)
            .eq('action', 'admin_create_user')
            .gte('created_at', windowStartIso);

        if (!error && typeof count === 'number') {
            return count < RATE_MAX_REQUESTS;
        }
    } catch {
        // Fall back to in-memory limiter if admin_audit_logs table is not yet created
    }
    return checkRateLimit(actorId);
}

function validateStrongPassword(password) {
    if (password.length < 10) {
        return 'Password must be at least 10 characters.';
    }
    if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(password)) {
        return 'Password must include uppercase, lowercase, and a number or symbol.';
    }
    return null;
}

module.exports = async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST');
        return res.status(405).json({ error: 'Method not allowed' });
    }

    const supabaseUrl = process.env.SUPABASE_URL || process.env.REACT_APP_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !serviceRoleKey) {
        return res.status(500).json({
            error: 'Server is missing SUPABASE_SERVICE_ROLE_KEY. Add it in Vercel Environment Variables (and .env for local vercel dev).'
        });
    }

    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!token) {
        return res.status(401).json({ error: 'Missing Authorization token.' });
    }

    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
        auth: { autoRefreshToken: false, persistSession: false }
    });

    try {
        // 1. Verify caller is an authenticated platform admin
        const { data: userData, error: userErr } = await supabaseAdmin.auth.getUser(token);
        if (userErr || !userData?.user) {
            return res.status(401).json({ error: 'Invalid or expired session.' });
        }

        const { data: callerProfile, error: profErr } = await supabaseAdmin
            .from('profiles')
            .select('role')
            .eq('id', userData.user.id)
            .maybeSingle();

        const callerRole = String(callerProfile?.role || '').toLowerCase().trim();
        if (profErr || !['admin', 'global_admin', 'super_admin'].includes(callerRole)) {
            return res.status(403).json({ error: 'Only platform admins can create users.' });
        }

        const allowed = await checkPersistentRateLimit(supabaseAdmin, userData.user.id);
        if (!allowed) {
            return res.status(429).json({ error: 'Too many user creation requests. Please wait a few minutes and try again.' });
        }

        // 2. Validate payload
        const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
        const email = String(body.email || '').trim().toLowerCase();
        const password = String(body.password || '');
        const fullName = String(body.fullName || '').trim();
        const autoConfirm = body.autoConfirm !== false;
        const companyId = body.companyId ? String(body.companyId).trim() : null;

        if (!email || !email.includes('@')) {
            return res.status(400).json({ error: 'Valid email address is required.' });
        }
        const passwordError = validateStrongPassword(password);
        if (passwordError) {
            return res.status(400).json({ error: passwordError });
        }
        if (companyId && !UUID_REGEX.test(companyId)) {
            return res.status(400).json({ error: 'Invalid companyId format.' });
        }

        // 3. Create Supabase Auth user
        const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
            email,
            password,
            email_confirm: autoConfirm,
            user_metadata: fullName ? { full_name: fullName } : {}
        });

        if (createErr || !created?.user) {
            return res.status(400).json({ error: createErr?.message || 'Failed to create auth user.' });
        }

        const newUserId = created.user.id;

        // 4. Upsert profile row cleanly
        const profilePayload = {
            id: newUserId,
            email,
            role: 'client',
            full_name: fullName || null,
            client_id: companyId || null
        };
        const { error: upsertProfErr } = await supabaseAdmin
            .from('profiles')
            .upsert(profilePayload, { onConflict: 'id' });

        if (upsertProfErr) {
            console.error('[create-user] Profile upsert error:', upsertProfErr.message);
        }

        // 5. Link to company_users if a client was selected
        if (companyId) {
            const { error: linkErr } = await supabaseAdmin
                .from('company_users')
                .upsert({ user_id: newUserId, company_id: companyId }, { onConflict: 'user_id' });
            if (linkErr) {
                console.error('[create-user] company_users link error:', linkErr.message);
            }
        }

        try {
            await supabaseAdmin.from('admin_audit_logs').insert([{
                action: 'admin_create_user',
                actor_id: userData.user.id,
                actor_email: userData.user.email || null,
                actor_role: callerRole,
                target_user_id: newUserId,
                target_email: email,
                company_id: companyId || null
            }]);
        } catch {
            // Non-fatal if audit table is not yet created
        }

        console.info('[AUDIT] admin_create_user', JSON.stringify({
            actorId: userData.user.id,
            actorEmail: userData.user.email || null,
            actorRole: callerRole,
            targetUserId: newUserId,
            targetEmail: email,
            companyId: companyId || null,
            timestamp: new Date().toISOString()
        }));

        return res.status(200).json({
            user: {
                id: newUserId,
                email,
                full_name: fullName || null,
                client_id: companyId || null
            }
        });
    } catch (err) {
        return res.status(500).json({ error: err?.message || 'Unexpected error creating user.' });
    }
};
