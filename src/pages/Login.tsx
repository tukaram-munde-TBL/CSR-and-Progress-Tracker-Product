import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { resolveUserCompanyContext } from '../lib/tenantAccess';

const Login: React.FC = () => {
    const [email, setEmail] = React.useState('');
    const [password, setPassword] = React.useState('');
    const [loading, setLoading] = React.useState(false);
    const [error, setError] = React.useState('');
    const navigate = useNavigate();

    const resolveCompanyDestination = async (
        userId: string,
        roleStr: string,
        profileHint?: { client_id?: string | null; assigned_projects?: string[] | null }
    ) => {
        const ctx = await resolveUserCompanyContext(supabase, userId, profileHint);
        if (!ctx.companyId) {
            return roleStr.toLowerCase().includes('viewer') ? '/waiting-assignment' : '/company/first-run';
        }
        if (ctx.isGanttOnly) {
            localStorage.setItem('selectedClientId', ctx.companyId);
            return '__GANTT_CLIENT__';
        }
        if (ctx.hasCsrAccess && !ctx.hasGanttAccess) {
            return '/client/company/dashboard';
        }
        return '/client/gateway';
    };

    // Check if user is already logged in
    useEffect(() => {
        const checkSession = async () => {
            const { data: { session } } = await supabase.auth.getSession();
            if (session?.user) {
                // User is logged in, check their profile and redirect
                let { data: profile } = await supabase
                    .from('profiles')
                    .select('role, client_id, assigned_projects')
                    .eq('id', session.user.id)
                    .maybeSingle();

                if (!profile) {
                    console.warn('[Login] Profile not found in session check, attempting role discovery...');
                    const { data: ngoLink } = await supabase.from('ngo_users').select('ngo_id').eq('user_id', session.user.id).maybeSingle();
                    if (ngoLink) {
                        profile = { role: 'NGO User', client_id: null, assigned_projects: [] };
                        await supabase.from('profiles').insert([{ id: session.user.id, role: 'NGO User', email: session.user.email }]);
                    } else {
                        const { data: companyLink } = await supabase.from('company_users').select('company_id').eq('user_id', session.user.id).maybeSingle();
                        if (companyLink) {
                            profile = { role: 'Company User', client_id: companyLink.company_id, assigned_projects: [] };
                            await supabase.from('profiles').insert([{ id: session.user.id, role: 'Company User', email: session.user.email }]);
                        }
                    }
                }

                if (profile) {
                    if (profile.role?.toLowerCase().includes('admin')) {
                        // Admin users see Gateway first
                        navigate('/client/gateway', { replace: true });
                        return;
                    } else if (profile.role === 'Company User' || profile.role?.toLowerCase().includes('company') || profile.role?.toLowerCase().includes('viewer')) {
                        const dest = await resolveCompanyDestination(session.user.id, profile.role || '', {
                            client_id: profile.client_id,
                            assigned_projects: profile.assigned_projects
                        });
                        if (dest === '__GANTT_CLIENT__') {
                            window.location.replace('/gantt/pages/client.html');
                        } else {
                            navigate(dest, { replace: true });
                        }
                    } else if (profile.role === 'NGO User' || profile.role?.toLowerCase().includes('ngo')) {
                        const { data: ngoLink } = await supabase
                            .from('ngo_users')
                            .select('ngo_id')
                            .eq('user_id', session.user.id)
                            .maybeSingle();

                        if (ngoLink?.ngo_id) {
                            navigate(`/ngo/ngo/dashboard`, { replace: true });
                        } else {
                            // NGO needs to complete linkage/setup
                            navigate('/ngo/accept-invite', { replace: true });
                        }
                    }
                } else {
                    // No profile found. Do not auto-assign. 
                    // The user should complete signup via the correct link.
                    console.error('[Login] Profile missing for user:', session.user.id);
                    setError('Your user profile is missing. Please contact support or use your invitation link.');
                }
            }
        };
        checkSession();
    }, [navigate]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError('');

        try {
            const { data: authData, error: authError } = await supabase.auth.signInWithPassword({ email, password });
            if (authError || !authData.user) {
                throw authError || new Error('Login failed. Please check your credentials.');
            }

            let profile: { role: string; client_id?: string | null; assigned_projects?: string[] | null } | null = null;
            let { data: profileData, error: profileError } = await supabase
                .from('profiles')
                .select('role, client_id, assigned_projects')
                .eq('id', authData.user.id)
                .maybeSingle();

            // If profile doesn't exist, try to discover the role from existing links
            if (profileError || !profileData) {
                console.warn('[Login] Profile not found, attempting role discovery...');

                // 1. Check NGO links
                const { data: ngoLink } = await supabase
                    .from('ngo_users')
                    .select('ngo_id')
                    .eq('user_id', authData.user.id)
                    .maybeSingle();

                if (ngoLink) {
                    const newProfile = { id: authData.user.id, role: 'NGO User', email: email };
                    // Fix missing profile to prevent infinite redirects in App.tsx
                    await supabase.from('profiles').insert([newProfile]);
                    profile = { role: 'NGO User' } as any;
                } else {
                    // 2. Check Company links
                    const { data: companyLink } = await supabase
                        .from('company_users')
                        .select('company_id')
                        .eq('user_id', authData.user.id)
                        .maybeSingle();

                    if (companyLink) {
                        const newProfile = { id: authData.user.id, role: 'Company User', email: email };
                        // Fix missing profile to prevent infinite redirects in App.tsx
                        await supabase.from('profiles').insert([newProfile]);
                        profile = { role: 'Company User' } as any;
                    }
                }

                if (!profile) {
                    throw new Error('User profile not found. If you are a new user, please complete your signup via the invitation link sent to your email.');
                }
            } else {
                profile = profileData;
            }

            // Ensure profile exists
            if (!profile) {
                throw new Error('Profile could not be created or retrieved');
            }

            // Normalize role - Admin
            if (profile.role?.toLowerCase().includes('admin')) {
                // Admin users go to gateway
                navigate('/client/gateway');
                return;
            } else if (profile.role === 'Company User' || profile.role?.toLowerCase().includes('company') || profile.role?.toLowerCase().includes('viewer')) {
                const dest = await resolveCompanyDestination(authData.user.id, profile.role || '', {
                    client_id: profile.client_id,
                    assigned_projects: profile.assigned_projects
                });
                if (dest === '__GANTT_CLIENT__') {
                    window.location.replace('/gantt/pages/client.html');
                } else {
                    navigate(dest);
                }
            } else if (profile.role === 'NGO User' || profile.role?.toLowerCase().includes('ngo')) {
                const { data: ngoLink, error: linkError } = await supabase
                    .from('ngo_users')
                    .select('ngo_id')
                    .eq('user_id', authData.user.id)
                    .maybeSingle();
                if (linkError || !ngoLink) throw new Error('NGO user is not linked to an organization.');
                navigate(`/ngo/ngo/dashboard`);
            } else {
                setError('Invalid role. Only Admin, Company, and NGO roles are supported.');
            }

        } catch (err: any) {
            setError(err.message || 'An unexpected error occurred.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <>
            <style>{`
                :root {
                    --radius: 1rem;
                    --primary: #219653;
                    --danger: #e53e3e;
                    --muted: #4a5568;
                    --border: #e2e8f0;
                    --text: #1a202c;
                }
                .login-page-container {
                    min-height: 100vh; position: relative;
                    background: linear-gradient(120deg, #e8f5e9 0%, #e3f2fd 100%);
                    padding: 2em; overflow: hidden; display: flex;
                    align-items: center; justify-content: center; box-sizing: border-box;
                }
                .login-content-wrapper {
                    display: grid; grid-template-columns: 1fr 1fr; gap: 4rem;
                    align-items: center; width: 100%; max-width: 1000px; margin: 0 auto;
                    position: relative; z-index: 3; background: rgba(255, 255, 255, 0.6);
                    padding: 3rem; border-radius: 24px; box-shadow: 0 8px 32px rgba(0,0,0,0.1);
                    backdrop-filter: blur(10px); border: 1px solid rgba(255, 255, 255, 0.2);
                }
                .feature-highlight h1 { font-size: 2.5rem; font-weight: 900; letter-spacing: -1.5px; margin-bottom: 1rem; }
                .feature-highlight p { font-size: 1.1rem; color: var(--muted); line-height: 1.6; }
                .login-card h2 { text-align: center; margin-bottom: 2rem; font-size: 1.8rem; }
                .form-group { margin-bottom: 1.25rem; }
                .form-group label { display: block; font-weight: 600; margin-bottom: 0.5rem; color: var(--muted); font-size: 0.9rem; }
                .form-group input { width: 100%; padding: 0.75rem 1rem; border: 1px solid var(--border); border-radius: var(--radius); background-color: #fff; font-size: 1rem; color: var(--text); transition: border-color 0.2s, box-shadow 0.2s; box-sizing: border-box; }
                .form-group input:focus { outline: none; border-color: var(--primary); box-shadow: 0 0 0 3px rgba(33, 150, 83, 0.1); }
                .btn {
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    border-radius: var(--radius);
                    border: 1px solid transparent;
                    font-weight: 600;
                    cursor: pointer;
                    transition: all 0.2s ease-in-out;
                }
                .btn:hover {
                    opacity: 0.9;
                    transform: scale(1.05);
                    transition: transform 0.3s ease;
                    box-shadow: 0 4px 8px rgba(0, 0, 0, 0.2);
                }
                .btn-primary {
                    background-color: var(--primary);
                    color: #fff;
                }
                .btn-primary:hover {
                    opacity: 0.9;
                    transform: scale(1.05);
                    transition: transform 0.3s ease;
                    box-shadow: 0 4px 8px rgba(0, 0, 0, 0.2);
                }
                @media (max-width: 900px) {
                    .login-content-wrapper { grid-template-columns: 1fr; padding: 2rem; }
                    .feature-highlight { display: none; }
                }
            `}</style>
            <div className="login-page-container">
                <div className="login-content-wrapper">
                    <div className="feature-highlight">
                        <h1>Welcome to TBL <span style={{ color: '#3a2727' }}>Impact Anchor</span> <span style={{ fontSize: '0.5em', background: '#ff6200', color: 'white', padding: '2px 6px', borderRadius: '12px', verticalAlign: 'middle', marginLeft: '8px', fontWeight: 'bold', letterSpacing: '0.5px' }}>BETA</span></h1>
                        <p>Empowering corporations and NGOs to create a lasting social impact. Track your projects, manage budgets, and measure your success, all in one platform.</p>
                    </div>
                    <div className="login-card">
                        <h2 style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
                            <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" /><polyline points="10 17 15 12 10 7" /><line x1="15" y1="12" x2="3" y2="12" /></svg>
                            Secure Login
                        </h2>
                        <form onSubmit={handleSubmit} autoComplete="off">
                            <div className="form-group">
                                <label>Email Address</label>
                                <input type="email" value={email} onChange={e => setEmail(e.target.value)} required placeholder="you@company.com" />
                            </div>
                            <div className="form-group">
                                <label>Password</label>
                                <input type="password" value={password} onChange={e => setPassword(e.target.value)} required placeholder="••••••••" />
                            </div>
                            <button className="btn btn-primary" type="submit" disabled={loading} style={{ width: '100%', padding: '0.75em', fontSize: '1.1rem' }}>
                                {loading ? 'Logging in...' : 'Login'}
                            </button>
                            {error && <div className="form-feedback" style={{ marginTop: '1rem', color: 'var(--danger)', textAlign: 'center' }}>{error}</div>}
                        </form>
                        <div style={{ marginTop: '1rem', textAlign: 'center' }}>
                            <p style={{ color: 'var(--muted)', fontSize: '0.9rem', marginBottom: '0.5rem' }}>
                                Don't have an account?{' '}
                                <button
                                    type="button"
                                    onClick={() => navigate('/contact-us')}
                                    style={{
                                        background: 'none',
                                        border: 'none',
                                        color: 'var(--primary)',
                                        cursor: 'pointer',
                                        textDecoration: 'underline',
                                        fontWeight: 600
                                    }}
                                >
                                    Subscribe & Create Account
                                </button>
                            </p>
                        </div>
                        <button className="btn" onClick={() => navigate('/')} style={{ width: '100%', background: 'transparent', color: 'var(--muted)', boxShadow: 'none', marginTop: '1rem' }}>← Go to Homepage</button>
                    </div>
                </div>
            </div>
        </>
    );
};

export default Login;

