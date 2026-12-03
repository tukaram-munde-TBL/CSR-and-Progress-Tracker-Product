/* eslint-disable jsx-a11y/anchor-is-valid */
import React from 'react';
import { useNavigate } from 'react-router-dom';
// @ts-ignore
import logoImage from '../tbl_logo.png';

const StakeholderCard = ({ title, description, benefits, icon }: { title: string, description: string, benefits: string[], icon: string }) => (
    <div style={{ background: '#fff', padding: '3rem', borderRadius: '2rem', boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.05)', border: '1px solid #f1f5f9' }}>
        <div style={{ fontSize: '3rem', marginBottom: '1.5rem' }}>{icon}</div>
        <h3 style={{ fontSize: '1.8rem', marginBottom: '1rem', color: '#111827' }}>{title}</h3>
        <p style={{ color: '#4b5563', marginBottom: '1.5rem', lineHeight: 1.6 }}>{description}</p>
        <ul style={{ paddingLeft: '1.25rem', color: '#047857', fontWeight: 500, lineHeight: 1.8 }}>
            {benefits.map((b, i) => <li key={i}>{b}</li>)}
        </ul>
    </div>
);

const Who: React.FC = () => {
    const navigate = useNavigate();

    return (
        <div className="who-page standalone-page">
            <header className="main-navigation-header">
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
                    <nav className="header-nav-tabs">
                        <a onClick={() => navigate('/')} className="nav-link" style={{ cursor: 'pointer' }}>Home</a>
                        <a onClick={() => navigate('/why')} className="nav-link" style={{ cursor: 'pointer' }}>Why</a>
                        <a onClick={() => navigate('/what')} className="nav-link" style={{ cursor: 'pointer' }}>What</a>
                        <a onClick={() => navigate('/how')} className="nav-link" style={{ cursor: 'pointer' }}>How</a>
                        <a onClick={() => navigate('/who')} className="nav-link active" style={{ cursor: 'pointer' }}>Who</a>
                    </nav>
                </div>

                <div className="header-right">
                    <div className="social-links">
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
                    <button className="btn btn-contact-us" onClick={() => navigate('/contact-us')}>
                        CONTACT US
                    </button>
                    <button className="btn btn-login-compact" onClick={() => navigate('/login')}>
                        Login
                    </button>
                </div>
            </header>

            <main>
                <section className="hero-section" style={{ background: 'linear-gradient(135deg, #f0fdf4 0%, #ffffff 100%)', padding: '6rem 2rem' }}>
                    <div style={{ maxWidth: '1000px', margin: '0 auto', textAlign: 'center' }}>
                        <h1 style={{ fontSize: '3.5rem', fontWeight: 900, marginBottom: '1.5rem', color: '#064e3b' }}>Who We Serve</h1>
                        <p style={{ fontSize: '1.25rem', color: '#374151', lineHeight: 1.6, maxWidth: '800px', margin: '0 auto' }}>
                            TBL Impact Anchor is an inclusive ecosystem designed for every stakeholder in the social impact journey.
                        </p>
                    </div>
                </section>

                <section style={{ padding: '5rem 2rem', background: '#f9fafb' }}>
                    <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(350px, 1fr))', gap: '3rem' }}>
                            <StakeholderCard
                                icon="🏢"
                                title="Corporates & Companies"
                                description="Transform your CSR from a statutory obligation into a strategic advantage."
                                benefits={[
                                    "Unified portfolio tracking",
                                    "Automated compliance verification",
                                    "Real-time impact scorecards",
                                    "Boardroom-ready reporting"
                                ]}
                            />
                            <StakeholderCard
                                icon="🤝"
                                title="NGO Partners"
                                description="Focus on your mission while we handle the administrative complexity."
                                benefits={[
                                    "Digital fund request management",
                                    "Simplified outcome reporting",
                                    "Verified compliance vault",
                                    "Enhanced donor transparency"
                                ]}
                            />
                            <StakeholderCard
                                icon="🏛️"
                                title="Companies & Corporate Units"
                                description="Enable large-scale philanthropy with granular control and visibility."
                                benefits={[
                                    "Multi-partner project oversight",
                                    "Granular fund utilisation audits",
                                    "Cross-sector impact analytics",
                                    "Scalable framework support"
                                ]}
                            />
                        </div>

                        <div style={{ marginTop: '5rem', backgroundColor: '#fff', borderRadius: '24px', padding: '4rem', textAlign: 'center', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)' }}>
                            <h2 style={{ fontSize: '2.5rem', color: '#111827', marginBottom: '1.5rem' }}>Trusted by Industry Leaders</h2>
                            <p style={{ fontSize: '1.1rem', color: '#4b5563', lineHeight: 1.7, maxWidth: '800px', margin: '0 auto 3rem' }}>
                                We empower organizations of all sizes to make a meaningful difference. Whether you're a Fortune 500 company or a growing NGO, TBL Impact Anchor scales with your ambition.
                            </p>
                            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '4rem', opacity: 0.6 }}>
                                <div style={{ fontSize: '1.5rem', fontWeight: 800 }}>CORPORATE HOUSES</div>
                                <div style={{ fontSize: '1.5rem', fontWeight: 800 }}>NGO NETWORKS</div>
                                <div style={{ fontSize: '1.5rem', fontWeight: 800 }}>CORPORATE CSR UNITS</div>
                                <div style={{ fontSize: '1.5rem', fontWeight: 800 }}>GOVERNMENT BODIES</div>
                            </div>
                        </div>
                    </div>
                </section>

                <section style={{ padding: '6rem 2rem', textAlign: 'center', background: '#064e3b', color: '#fff' }}>
                    <h2 style={{ fontSize: '2.5rem', marginBottom: '2rem' }}>Ready to join the ecosystem?</h2>
                    <div style={{ display: 'flex', gap: '1.5rem', justifyContent: 'center' }}>
                        <button className="btn btn-primary" style={{ background: '#fff', color: '#064e3b' }} onClick={() => navigate('/login')}>Get Started</button>
                        <button className="btn" style={{ border: '1px solid #fff', color: '#fff' }} onClick={() => navigate('/contact-us')}>Contact Our Team</button>
                    </div>
                </section>
            </main>
        </div>
    );
};

export default Who;
