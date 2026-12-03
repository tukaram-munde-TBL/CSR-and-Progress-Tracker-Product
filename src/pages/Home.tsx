import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
// @ts-ignore
import logoImage from '../tbl_logo.png';

const Home: React.FC = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const [isMobileMenuOpen, setIsMobileMenuOpen] = React.useState(false);

    return (
        <div className="home-page standalone-page">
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
                        {/* eslint-disable-next-line jsx-a11y/anchor-is-valid */}
                        <a onClick={() => navigate('/')} className={`nav-link ${location.pathname === '/' ? 'active' : ''}`} style={{ cursor: 'pointer' }}>Home</a>
                        {/* eslint-disable-next-line jsx-a11y/anchor-is-valid */}
                        <a onClick={() => navigate('/why')} className={`nav-link ${location.pathname === '/why' ? 'active' : ''}`} style={{ cursor: 'pointer' }}>Why</a>
                        {/* eslint-disable-next-line jsx-a11y/anchor-is-valid */}
                        <a onClick={() => navigate('/what')} className={`nav-link ${location.pathname === '/what' ? 'active' : ''}`} style={{ cursor: 'pointer' }}>What</a>
                        {/* eslint-disable-next-line jsx-a11y/anchor-is-valid */}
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
                {/* Hero Section */}
                <section className="hero-section" style={{ position: 'relative', overflow: 'hidden', padding: '7rem 2rem 5rem', textAlign: 'center' }}>
                    {/* Centered Subtle Background Image */}
                    <div style={{
                        position: 'absolute',
                        top: '50%',
                        left: '50%',
                        transform: 'translate(-50%, -50%)',
                        width: '100%',
                        maxWidth: '600px',
                        opacity: 0.35, // Increased visibility
                        zIndex: 0,
                        pointerEvents: 'none'
                    }}>
                        <img
                            src="/Climate Change Goals GIF.gif"
                            alt="Climate Change Goals"
                            style={{ width: '100%', height: 'auto' }} // Colors restored
                        />
                    </div>

                    <div style={{ position: 'relative', zIndex: 1, maxWidth: '900px', margin: '0 auto' }}>
                        <div className="hero-content">
                            <div style={{ display: 'inline-block', padding: '0.5rem 1rem', background: 'rgba(16, 185, 129, 0.1)', color: '#10b981', borderRadius: '999px', fontSize: '0.75rem', fontWeight: 700, marginBottom: '1.5rem', textTransform: 'uppercase', letterSpacing: '1px' }}>Impact Anchor Beta</div>
                            <h1 style={{ fontSize: 'clamp(3rem, 5vw, 4.5rem)', color: '#064e3b', lineHeight: 1.05, marginBottom: '2rem' }}>Crafting Legacies through Professional CSR</h1>
                            <p style={{ fontSize: '1.25rem', color: '#4b5563', lineHeight: 1.7, marginBottom: '3rem', maxWidth: '750px', margin: '0 auto 3rem' }}>
                                The unified operating system for companies and NGOs to plan, fund, and track social impact with radical transparency. Catalyse People, Planet, and Profits at scale.
                            </p>
                            <div className="cta-buttons" style={{ justifyContent: 'center' }}>
                                <button className="btn btn-success" onClick={() => navigate('/login')} style={{ padding: '1rem 2.8rem', fontSize: '1rem' }}>
                                    Get Started
                                </button>
                                <button className="btn btn-accent" onClick={() => navigate('/contact-us')} style={{ padding: '1rem 2.8rem', fontSize: '1rem', background: 'transparent', color: '#0f172a', border: '1px solid #cbd5e1' }}>
                                    Talk to us
                                </button>
                            </div>
                        </div>
                    </div>
                </section>

                {/* Triple Bottom Line Concept Section */}
                <section className="section bg-light-gray" style={{ padding: '6rem 2rem' }}>
                    <div style={{ maxWidth: '1200px', margin: '0 auto', textAlign: 'center' }}>
                        <div style={{ display: 'inline-block', padding: '0.4rem 1rem', background: 'rgba(16, 185, 129, 0.1)', color: '#10b981', borderRadius: '10px', fontSize: '0.8rem', fontWeight: 700, marginBottom: '1rem' }}>Our North Star</div>
                        <h2 className="section-title">The Triple Bottom Line Framework</h2>
                        <div className="features-grid" style={{
                            marginTop: '4rem',
                            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))',
                            justifyContent: 'center',
                            display: 'grid',
                            gap: '2.5rem'
                        }}>
                            <div className="feature-card" style={{ textAlign: 'center', background: '#fff', padding: '3rem 2rem' }}>
                                <div className="icon" style={{ fontSize: '3rem', marginBottom: '1.5rem' }}>👥</div>
                                <h3 style={{ color: '#064e3b', fontSize: '1.4rem' }}>People</h3>
                                <p style={{ color: '#64748b' }}><strong>Empowering Lives</strong>. Uplifting marginalized communities through targeted interventions and radical social inclusion.</p>
                            </div>
                            <div className="feature-card" style={{ textAlign: 'center', background: '#fff', padding: '3rem 2rem' }}>
                                <div className="icon" style={{ fontSize: '3rem', marginBottom: '1.5rem' }}>🌍</div>
                                <h3 style={{ color: '#064e3b', fontSize: '1.4rem' }}>Planet</h3>
                                <p style={{ color: '#64748b' }}><strong>Restoring Nature</strong>. Driving climate-resilient strategies to protect resource-constrained ecosystems.</p>
                            </div>
                            <div className="feature-card" style={{ textAlign: 'center', background: '#fff', padding: '3rem 2rem' }}>
                                <div className="icon" style={{ fontSize: '3rem', marginBottom: '1.5rem' }}>📈</div>
                                <h3 style={{ color: '#064e3b', fontSize: '1.4rem' }}>Profit</h3>
                                <p style={{ color: '#64748b' }}><strong>Optimizing Impact</strong>. Ensuring professional financial governance to maximize every rupee of social investment.</p>
                            </div>
                        </div>
                    </div>
                </section>

                {/* Core Product Solutions */}
                <section className="section" style={{ padding: '8rem 2rem' }}>
                    <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
                        <div style={{ textAlign: 'center', marginBottom: '5rem' }}>
                            <h2 style={{ fontSize: '2.8rem', color: '#0f172a', fontWeight: 900 }}>Professional Tools for Professional Impact</h2>
                            <p style={{ fontSize: '1.1rem', color: '#64748b', maxWidth: '700px', margin: '1rem auto' }}>
                                Impact Anchor provides a comprehensive suite of tools designed to transform strategic intent into verifiable social progress.
                            </p>
                        </div>
                        <div className="features-grid">
                            <div className="feature-card" onClick={() => navigate('/what')} style={{ cursor: 'pointer' }}>
                                <div className="icon" style={{ fontSize: '2.5rem' }}>🏢</div>
                                <h3>Unified CSR Workspace</h3>
                                <p>A single source of truth for both Companies and NGOs to collaborate, track project lifecycles, and managed funds in one place.</p>
                                <span style={{ color: 'var(--primary)', fontWeight: 600 }}>Explore Platform →</span>
                            </div>
                            <div className="feature-card" onClick={() => navigate('/what')} style={{ cursor: 'pointer' }}>
                                <div className="icon" style={{ fontSize: '2.5rem' }}>📜</div>
                                <h3>Smart Compliance Vault</h3>
                                <p>Automate the management of essential certificates like 12A, 80G, and CSR-1 with proactive alerts and statutory document storage.</p>
                                <span style={{ color: 'var(--primary)', fontWeight: 600 }}>Manage Compliance →</span>
                            </div>
                            <div className="feature-card" onClick={() => navigate('/how')} style={{ cursor: 'pointer' }}>
                                <div className="icon" style={{ fontSize: '2.5rem' }}>📊</div>
                                <h3>Impact Analytics</h3>
                                <p>Measure success with automated scorecards and dynamic outcome-based tracking using the proprietary TBL Lens™ framework.</p>
                                <span style={{ color: 'var(--primary)', fontWeight: 600 }}>View Framework →</span>
                            </div>
                            <div className="feature-card" onClick={() => navigate('/what')} style={{ cursor: 'pointer' }}>
                                <div className="icon" style={{ fontSize: '2.5rem' }}>📄</div>
                                <h3>Boardroom-Ready Reports</h3>
                                <p>Generate professional, high-fidelity PDF reports instantly to showcase your social impact to leadership and stakeholders.</p>
                                <span style={{ color: 'var(--primary)', fontWeight: 600 }}>Generate Reports →</span>
                            </div>
                        </div>
                    </div>
                </section>

                {/* Calculator Promo Section */}
                <section className="calculator-promo-section responsive-container" style={{ padding: '4rem 2rem', background: 'linear-gradient(135deg, #f0fdf4 0%, #ffffff 100%)', borderRadius: '3rem', margin: '0 auto 5rem', maxWidth: '1250px', border: '1px solid #dcfce7', boxShadow: '0 40px 100px -20px rgba(16, 185, 129, 0.1)', width: 'calc(100% - 3rem)' }}>
                    <div style={{ maxWidth: '1100px', margin: '0 auto', display: 'flex', alignItems: 'center', gap: '4rem', flexWrap: 'wrap' }}>
                        <div style={{ flex: 1.2, minWidth: '320px' }}>
                            <div style={{ display: 'inline-block', padding: '0.4rem 1.1rem', background: '#dcfce7', color: '#166534', borderRadius: '999px', fontSize: '0.75rem', fontWeight: 700, marginBottom: '1.25rem', textTransform: 'uppercase', letterSpacing: '1px' }}>Free Compliance Tool</div>
                            <h2 style={{ fontSize: '2.8rem', fontWeight: 900, color: '#111827', marginBottom: '1.25rem', lineHeight: 1.1 }}>Measure Your <span style={{ color: '#059669' }}>CSR Potential</span></h2>
                            <p style={{ fontSize: '1.1rem', color: '#4b5563', lineHeight: 1.6, marginBottom: '2rem' }}>
                                Not sure if your company is CSR-mandated? Find out in 2 minutes with our Free Applicability Calculator.
                                Get instant compliance clarity for every financial year today.
                            </p>
                            <button className="btn btn-primary" onClick={() => navigate('/calculator')} style={{ padding: '1rem 2.5rem', fontSize: '1.05rem', borderRadius: '999px', boxShadow: '0 10px 25px rgba(16, 185, 129, 0.3)' }}>Calculate Now — It's Free</button>
                        </div>
                        <div style={{ flex: 1, position: 'relative', minWidth: '320px' }}>
                            <div style={{ background: '#fff', padding: '3rem', borderRadius: '2rem', boxShadow: '0 30px 60px -12px rgba(0, 0, 0, 0.1)', border: '1px solid #f0fdf4', position: 'relative', zIndex: 1, transform: 'rotate(2deg)' }}>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                                        <div style={{ fontSize: '0.7rem', fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '1.5px' }}>Compliance Status</div>
                                        <div style={{ fontSize: '0.7rem', fontWeight: 800, color: '#059669', padding: '5px 12px', background: '#f0fdf4', borderRadius: '8px', border: '1px solid #dcfce7' }}>ESTABLISHED ✅</div>
                                    </div>
                                    <div style={{ height: '2px', width: '100%', background: '#f1f5f9', marginBottom: '0.5rem' }}></div>
                                    <div style={{ fontSize: '1.1rem', fontWeight: 800, color: '#1e293b', marginBottom: '0.25rem' }}>CSR Applicability Report</div>
                                    <div style={{ height: '10px', width: '90%', background: '#f5f1f0', borderRadius: '5px', border: '1px solid #f1f5f9' }}></div>
                                    <div style={{ height: '10px', width: '70%', background: '#f5f1f0', borderRadius: '5px', border: '1px solid #f1f5f9' }}></div>
                                    <div style={{ height: '10px', width: '50%', background: '#f5f1f0', borderRadius: '5px', border: '1px solid #f1f5f9' }}></div>

                                    <div style={{ marginTop: '2rem', padding: '1.5rem', background: '#f0fdf4', borderRadius: '20px', border: '2px dashed #10b981', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#047857', fontSize: '0.9rem', fontWeight: 700 }}>
                                        <span style={{ marginRight: '1rem', fontSize: '1.5rem' }}>📥</span> Download Board-Ready PDF
                                    </div>
                                </div>
                            </div>
                            <div style={{ position: 'absolute', top: '-15%', right: '-10%', width: '100%', height: '100%', background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.1) 0%, rgba(59, 130, 246, 0.05) 100%)', borderRadius: '3rem', zIndex: 0, transform: 'rotate(-5deg)' }}></div>
                        </div>
                    </div>
                </section>

                {/* Why Section Highlight */}
                <section className="section bg-dark-green responsive-container" style={{ padding: '4rem 2rem', color: '#fff', borderRadius: '3rem', margin: '0 auto 5rem', maxWidth: '1250px', width: 'calc(100% - 3rem)' }}>
                    <div style={{ maxWidth: '900px', margin: '0 auto', textAlign: 'center' }}>
                        <h2 style={{ fontSize: '2.25rem', color: '#fff', marginBottom: '1.5rem' }}>Why Organizations Trust Impact Anchor</h2>
                        <p style={{ fontSize: '1.1rem', color: 'rgba(255,255,255,0.85)', lineHeight: 1.8, marginBottom: '3rem' }}>
                            We bridge the gap between strategic intent and verifiable social progress. Our platform ensures that every rupee account for real, measurable change in the communities you serve.
                        </p>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 200px), 1fr))', gap: '2rem' }}>
                            <div>
                                <div style={{ fontSize: '2.5rem', fontWeight: 900, marginBottom: '0.35rem' }}>100%</div>
                                <div style={{ fontSize: '0.8rem', color: 'rgba(255,255,255,0.7)', textTransform: 'uppercase', letterSpacing: '1px' }}>Audit Ready Data</div>
                            </div>
                            <div>
                                <div style={{ fontSize: '2.5rem', fontWeight: 900, marginBottom: '0.35rem' }}>2.5x</div>
                                <div style={{ fontSize: '0.8rem', color: 'rgba(255,255,255,0.7)', textTransform: 'uppercase', letterSpacing: '1px' }}>Greater Reporting Efficiency</div>
                            </div>
                            <div>
                                <div style={{ fontSize: '2.5rem', fontWeight: 900, marginBottom: '0.35rem' }}>Real-time</div>
                                <div style={{ fontSize: '0.8rem', color: 'rgba(255,255,255,0.7)', textTransform: 'uppercase', letterSpacing: '1px' }}>Outcome Monitoring</div>
                            </div>
                        </div>
                    </div>
                </section>

                <section className="cta-section">
                    <h2>Ready to start your legacy?</h2>
                    <p style={{ color: 'rgba(255,255,255,0.8)', fontSize: '1.2rem', marginBottom: '3rem', maxWidth: '600px', margin: '0 auto 3rem' }}>Join the forward-thinking organizations using Impact Anchor to power their CSR initiatives.</p>
                    <div style={{ display: 'flex', gap: '1.5rem', justifyContent: 'center', flexWrap: 'wrap' }}>
                        <button className="btn btn-primary" onClick={() => navigate('/login')}>Get Started Now</button>
                        <button className="btn btn-outline-white" onClick={() => navigate('/contact-us')}>Schedule a Demo</button>
                    </div>
                </section>
            </main>

            <footer className="main-footer">
                <div style={{ maxWidth: '1200px', margin: '0 auto', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '2rem' }}>
                    <div className="footer-left" style={{ textAlign: 'left' }}>
                        <img src={logoImage} alt="TBL Impact Anchor" style={{ height: '40px', objectFit: 'contain', marginBottom: '0.5rem', filter: 'brightness(0) invert(1)' }} />
                        <p style={{ fontSize: '0.8rem', opacity: 0.6 }}>© 2026 TBL Impact Anchor. Crafted for real social impact.</p>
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

export default Home;
