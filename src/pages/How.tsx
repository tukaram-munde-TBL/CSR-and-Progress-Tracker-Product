/* eslint-disable */
/* eslint-disable jsx-a11y/anchor-is-valid */
import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
// @ts-ignore
import logoImage from '../tbl_logo.png';

const How: React.FC = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const [isMobileMenuOpen, setIsMobileMenuOpen] = React.useState(false);

    return (
        <div className="how-page standalone-page">
            <header className="main-navigation-header" style={{ position: 'relative' }}>
                <div className="header-left">
                    <a
                        href="https://www.tblservices.in/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="logo"
                        style={{ display: 'flex', alignItems: 'center', textDecoration: 'none', position: 'relative' }}
                    >
                        <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                            <img src={logoImage} alt="TBL Impact Anchor" style={{ height: '45px', objectFit: 'contain' }} />
                            <span style={{
                                position: 'absolute',
                                top: '-2px',
                                right: '2px',
                                fontSize: '0.45rem',
                                color: '#000',
                                fontWeight: '900',
                                letterSpacing: '0.5px',
                                textTransform: 'uppercase',
                                pointerEvents: 'none'
                            }}>BETA</span>
                        </div>
                    </a>
                    <nav className="header-nav-tabs desktop-only">
                        <a onClick={() => navigate('/')} className={`nav-link ${location.pathname === '/' ? 'active' : ''}`} style={{ cursor: 'pointer' }}>Home</a>
                        <a onClick={() => navigate('/why')} className={`nav-link ${location.pathname === '/why' ? 'active' : ''}`} style={{ cursor: 'pointer' }}>Why</a>
                        <a onClick={() => navigate('/what')} className={`nav-link ${location.pathname === '/what' ? 'active' : ''}`} style={{ cursor: 'pointer' }}>What</a>
                        <a onClick={() => navigate('/how')} className={`nav-link ${location.pathname === '/how' ? 'active' : ''}`} style={{ cursor: 'pointer' }}>How</a>
                    </nav>
                </div>

                <div className="header-right desktop-only">
                    <button className="btn btn-contact-us" onClick={() => navigate('/contact-us')}>
                        CONTACT US
                    </button>
                    <button className="btn btn-login-compact" onClick={() => navigate('/login')}>
                        Login
                    </button>
                </div>

                <div className="header-actions-mobile mobile-only" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <button className="btn btn-primary" onClick={() => navigate('/login')} style={{ padding: '0.4rem 1.2rem', fontSize: '0.85rem', borderRadius: '6px' }}>
                        Login
                    </button>
                    <button 
                        className="mobile-menu-btn" 
                        onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                        aria-label="Toggle mobile menu"
                        style={{ display: 'flex' }}
                    >
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            {isMobileMenuOpen ? (
                                <>
                                    <line x1="18" y1="6" x2="6" y2="18"></line>
                                    <line x1="6" y1="6" x2="18" y2="18"></line>
                                </>
                            ) : (
                                <>
                                    <line x1="3" y1="12" x2="21" y2="12"></line>
                                    <line x1="3" y1="6" x2="21" y2="6"></line>
                                    <line x1="3" y1="18" x2="21" y2="18"></line>
                                </>
                            )}
                        </svg>
                    </button>
                </div>

                {isMobileMenuOpen && (
                    <div className="mobile-only" style={{ 
                        position: 'absolute', top: '72px', left: 0, width: '100%', 
                        background: '#ffffff', padding: '1rem', 
                        boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)', 
                        display: 'flex', flexDirection: 'column', gap: '0.5rem', zIndex: 1000 
                    }}>
                        <a onClick={() => { navigate('/'); setIsMobileMenuOpen(false); }} className={`mobile-action-btn ${location.pathname === '/' ? 'active' : ''}`} style={{ border: 'none', borderBottom: '1px solid var(--border-light)', borderRadius: 0 }}>Home</a>
                        <a onClick={() => { navigate('/why'); setIsMobileMenuOpen(false); }} className={`mobile-action-btn ${location.pathname === '/why' ? 'active' : ''}`} style={{ border: 'none', borderBottom: '1px solid var(--border-light)', borderRadius: 0 }}>Why</a>
                        <a onClick={() => { navigate('/what'); setIsMobileMenuOpen(false); }} className={`mobile-action-btn ${location.pathname === '/what' ? 'active' : ''}`} style={{ border: 'none', borderBottom: '1px solid var(--border-light)', borderRadius: 0 }}>What</a>
                        <a onClick={() => { navigate('/how'); setIsMobileMenuOpen(false); }} className={`mobile-action-btn ${location.pathname === '/how' ? 'active' : ''}`} style={{ border: 'none', borderBottom: '1px solid var(--border-light)', borderRadius: 0 }}>How</a>
                        
                        <div style={{ padding: '1rem 0 0', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                            <button className="btn btn-contact-us" onClick={() => { navigate('/contact-us'); setIsMobileMenuOpen(false); }} style={{ width: '100%', padding: '0.75rem', borderRadius: 'var(--radius-sm)' }}>
                                CONTACT US
                            </button>
                        </div>
                    </div>
                )}
            </header>

            <main>
                <section className="hero-section" style={{ background: 'linear-gradient(135deg, #fef2f2 0%, #ffffff 100%)', padding: '6rem 2rem' }}>
                    <div style={{ maxWidth: '1000px', margin: '0 auto', textAlign: 'center' }}>
                        <h1 style={{ fontSize: '3.5rem', fontWeight: 900, marginBottom: '1.5rem', color: '#111827' }}>Our Method: <span style={{ color: '#047857' }}>Triple Bottom Line</span> Impact</h1>
                        <p style={{ fontSize: '1.25rem', color: '#374151', lineHeight: 1.6, maxWidth: '800px', margin: '0 auto' }}>
                            We transform strategic intent into verifiable social progress using the proven Theory of Change (TOC) model.
                        </p>
                    </div>
                </section>

                <section className="responsive-container" style={{ padding: '5rem 2rem', background: '#fff' }}>
                    <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
                        <div className="how-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '3rem' }}>
                            <div className="how-card responsive-container" style={{ padding: '4rem 3rem', border: '1px solid #f1f5f9', borderRadius: '2.5rem', background: '#f5f1f0', position: 'relative', overflow: 'hidden' }}>
                                <div className="step-number" style={{ position: 'absolute', top: '-1.5rem', right: '-1rem', fontSize: '8rem', fontWeight: 900, color: '#f1f5f9', lineHeight: 1, zIndex: 0, userSelect: 'none' }}>01</div>
                                <div style={{ position: 'relative', zIndex: 1 }}>
                                    <h3 style={{ fontSize: '1.8rem', marginBottom: '1rem', color: '#111827' }}>Strategic Discovery</h3>
                                    <p style={{ color: '#475569', fontSize: '1.1rem', lineHeight: 1.6 }}>We help you define clear problem statements and identify the essential resources required for sustainable long-term success.</p>
                                </div>
                            </div>
                            <div className="how-card responsive-container" style={{ padding: '4rem 3rem', border: '1px solid #f1f5f9', borderRadius: '2.5rem', background: '#f5f1f0', position: 'relative', overflow: 'hidden' }}>
                                <div className="step-number" style={{ position: 'absolute', top: '-1.5rem', right: '-1rem', fontSize: '8rem', fontWeight: 900, color: '#f1f5f9', lineHeight: 1, zIndex: 0, userSelect: 'none' }}>02</div>
                                <div style={{ position: 'relative', zIndex: 1 }}>
                                    <h3 style={{ fontSize: '1.8rem', marginBottom: '1rem', color: '#111827' }}>Impact Mapping</h3>
                                    <p style={{ color: '#475569', fontSize: '1.1rem', lineHeight: 1.6 }}>Quantify your desired social outcomes and create actionable roadmaps to meet and exceed your targets.</p>
                                </div>
                            </div>
                            <div className="how-card responsive-container" style={{ padding: '4rem 3rem', border: '1px solid #f1f5f9', borderRadius: '2.5rem', background: '#f5f1f0', position: 'relative', overflow: 'hidden' }}>
                                <div className="step-number" style={{ position: 'absolute', top: '-1.5rem', right: '-1rem', fontSize: '8rem', fontWeight: 900, color: '#f1f5f9', lineHeight: 1, zIndex: 0, userSelect: 'none' }}>03</div>
                                <div style={{ position: 'relative', zIndex: 1 }}>
                                    <h3 style={{ fontSize: '1.8rem', marginBottom: '1rem', color: '#111827' }}>Execution & Evidence</h3>
                                    <p style={{ color: '#475569', fontSize: '1.1rem', lineHeight: 1.6 }}>Implement programs in a planned, orderly manner with real-time tracking to maximize results and minimize risk.</p>
                                </div>
                            </div>
                        </div>

                        <div className="bg-dark-green responsive-container" style={{ marginTop: '6rem', position: 'relative', overflow: 'hidden', padding: '5rem 4rem', borderRadius: '3rem', border: '1px solid rgba(255,255,255,0.05)' }}>
                            <div style={{ position: 'relative', zIndex: 2 }}>
                                <div style={{ display: 'flex', gap: '5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                                    <div style={{ flex: 1 }}>
                                        <div style={{ display: 'inline-block', padding: '0.5rem 1.25rem', background: 'rgba(16, 185, 129, 0.2)', color: '#10b981', borderRadius: '999px', fontSize: '0.85rem', fontWeight: 700, letterSpacing: '1px', marginBottom: '1.5rem', textTransform: 'uppercase' }}>Analytic Framework</div>
                                        <h2 style={{ fontSize: '3rem', marginBottom: '2rem', color: '#fff', lineHeight: 1.1 }}>The TBL Lensâ„¢ <br />Impact Framework</h2>
                                        <p style={{ fontSize: '1.15rem', color: '#d1fae5', lineHeight: 1.7, opacity: 0.9, marginBottom: '2.5rem' }}>
                                            Our proprietary methodology evaluates projects across **8 critical sustainability parameters** to ensure holistic social impact.
                                        </p>
                                        <button className="btn btn-primary" onClick={() => navigate('/calculator')}>Try CSR Calculator</button>
                                    </div>
                                    <div className="responsive-container" style={{ flex: 1.2, background: 'rgba(255,255,255,0.03)', padding: '3rem', borderRadius: '2.5rem', border: '1px solid rgba(255,255,255,0.06)' }}>
                                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: '1.5rem' }}>
                                            {[
                                                { label: 'Environment', icon: '🌱' },
                                                { label: 'Community', icon: '🤝' },
                                                { label: 'Governance', icon: '⚖️' },
                                                { label: 'Ethics', icon: '💎' },
                                                { label: 'Inclusion', icon: '♿' },
                                                { label: 'Diversity', icon: '🌈' },
                                                { label: 'Innovation', icon: '💡' },
                                                { label: 'Transparency', icon: '🔍' }
                                            ].map((p, i) => (
                                                <div key={i} style={{
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    gap: '1rem',
                                                    padding: '1rem 1.25rem',
                                                    background: 'rgba(255,255,255,0.04)',
                                                    borderRadius: '1rem',
                                                    border: '1px solid rgba(255,255,255,0.08)',
                                                    transition: 'all 0.3s ease'
                                                }}>
                                                    <span style={{ fontSize: '1.5rem' }}>{p.icon}</span>
                                                    <span style={{ fontSize: '1rem', fontWeight: 500, color: '#f5f1f0' }}>{p.label}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <div style={{ position: 'absolute', top: '-10%', right: '-10%', width: '500px', height: '500px', background: 'rgba(16, 185, 129, 0.15)', borderRadius: '50%', filter: 'blur(120px)', pointerEvents: 'none' }}></div>
                            <div style={{ position: 'absolute', bottom: '-15%', left: '-5%', width: '300px', height: '300px', background: 'rgba(59, 130, 246, 0.1)', borderRadius: '50%', filter: 'blur(100px)', pointerEvents: 'none' }}></div>
                        </div>
                    </div>
                </section>

                <section className="cta-section">
                    <h2>See the impact in action</h2>
                    <p style={{ color: 'rgba(255,255,255,0.8)', fontSize: '1.1rem', marginBottom: '3rem' }}>Join the organizations leading the way in sustainable philanthropy.</p>
                    <div style={{ display: 'flex', gap: '1.5rem', justifyContent: 'center' }}>
                        <button className="btn btn-primary" onClick={() => navigate('/login')}>Get Started Now</button>
                        <button className="btn btn-outline-white" onClick={() => navigate('/contact-us')}>Request a Demo</button>
                    </div>
                </section>
            </main>

            <footer className="main-footer">
                <div style={{ maxWidth: '1200px', margin: '0 auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div className="footer-left" style={{ textAlign: 'left' }}>
                        <img src={logoImage} alt="TBL Impact Anchor" style={{ height: '40px', objectFit: 'contain', marginBottom: '0.5rem', filter: 'brightness(0) invert(1)' }} />
                        <p style={{ fontSize: '0.8rem', opacity: 0.6 }}>Â© 2026 TBL Services. Crafted for real social impact.</p>
                    </div>
                    <div className="footer-right">
                        <div className="social-links" style={{ display: 'flex', gap: '1.25rem' }}>
                            <a href="https://www.linkedin.com/company/tblconsultancy/" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn">
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"></path><rect x="2" y="9" width="4" height="12"></rect><circle cx="4" cy="4" r="2"></circle></svg>
                            </a>
                            <a href="https://www.facebook.com/tblconsultancy/" target="_blank" rel="noopener noreferrer" aria-label="Facebook">
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"></path></svg>
                            </a>
                            <a href="https://www.instagram.com/tbl_consultancy_services" target="_blank" rel="noopener noreferrer" aria-label="Instagram">
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="2" width="20" height="20" rx="5" ry="5"></rect><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"></path><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"></line></svg>
                            </a>
                            <a href="https://www.youtube.com/@tblservices" target="_blank" rel="noopener noreferrer" aria-label="YouTube">
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33 2.78 2.78 0 0 0 1.94 2C5.12 20 12 20 12 20s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.33 2.78 2.78 0 0 0-.46-5.33z"></path><polygon points="9.75 15.02 15.45 11.75 9.75 8.48 9.75 15.02"></polygon></svg>
                            </a>
                        </div>
                    </div>
                </div>
            </footer>
        </div>
    );
};

export default How;

