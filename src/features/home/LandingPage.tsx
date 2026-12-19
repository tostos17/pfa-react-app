import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Modal, Tag } from 'antd';
import {
  TrophyOutlined,
  EnvironmentOutlined,
  PhoneOutlined,
  MailOutlined,
  CheckCircleOutlined,
  CalendarOutlined,
  TeamOutlined,
  SafetyCertificateOutlined,
  RightOutlined,
  MenuOutlined,
  CloseOutlined,
  LoginOutlined,
  KeyOutlined,
  DashboardOutlined,
  CompassOutlined,
} from '@ant-design/icons';
import pfaLogo from '../../assets/pfa-logo.jpg';
import { normalizeRoles } from '../../utils/authRoles';
import { PublicMatchCenter } from './PublicMatchCenter';
import './LandingPage.scss';

interface PublicAnnouncement {
  id: number;
  title: string;
  summary: string | null;
  content: string;
  infoType: 'UPCOMING_MATCH' | 'RESUMPTION' | 'SUMMER_CAMP' | 'GENERAL_NOTICE' | string;
  coverImageUrl: string | null;
  publishAt: string;
  attributes?: Record<string, any>;
}

const publicApi = axios.create({
  baseURL: (import.meta as any).env?.VITE_API_BASE_URL || 'http://localhost:8080/api/v1',
  timeout: 8000,
});

const FALLBACK_NEWS: PublicAnnouncement[] = [
  {
    id: -1,
    title: 'Agbede Centre Now Open for New Registrations',
    summary:
      'Pioneers Football Academy has officially launched our second training branch at Agbede Centre alongside our flagship Owutu Centre.',
    content:
      'We are proud to welcome young athletes and families to Agbede Centre! With structured coaching across U10, U13, and U15 squads, affordable term tuition at ₦20,000, and full parent portal access, more players can now experience the Pioneers standard closer to home.',
    infoType: 'GENERAL_NOTICE',
    coverImageUrl: null,
    publishAt: '2026-10-01T09:00:00Z',
  },
  {
    id: -2,
    title: 'Inter-Centre Special Training & Seasonal Camp',
    summary:
      'Bringing together athletes from Owutu Centre and Agbede Centre for joint tactical drills, friendly showcases, and holistic camp development.',
    content:
      'Throughout each academic session, Pioneers Football Academy hosts joint all-centre training sessions and seasonal training camps. Players from both Owutu and Agbede train side-by-side under our licensed coaching staff to test their skills and build brotherhood across the academy.',
    infoType: 'SUMMER_CAMP',
    coverImageUrl: null,
    publishAt: '2026-10-10T09:00:00Z',
  },
  {
    id: -3,
    title: 'Digital Parent Portal & Seamless Onboarding Live',
    summary:
      'Parents can now complete registration online with an access key, view attendance, track match fixtures, and download official receipts.',
    content:
      'Our digital Parent Portal gives families full transparency into their child’s football journey—from upcoming training schedules and matchday lineups to termly invoices and instant printable payment receipts.',
    infoType: 'RESUMPTION',
    coverImageUrl: null,
    publishAt: '2026-10-15T09:00:00Z',
  },
];

const PROGRAMS = [
  {
    code: 'U10',
    title: 'Foundation Phase',
    ages: 'Ages 6 – 10',
    accent: 'navy',
    summary: 'Building love for the game through ball mastery, balance, agility, and core passing fundamentals.',
    highlights: [
      'First-touch control & dribbling confidence',
      'Coordination, spatial awareness & teamwork',
      'Small-sided games designed for maximum ball touches',
    ],
  },
  {
    code: 'U13',
    title: 'Development Phase',
    ages: 'Ages 11 – 13',
    accent: 'crimson',
    summary: 'Transitioning raw ability into tactical awareness, positional discipline, and competitive team play.',
    highlights: [
      'Positional understanding & team shape',
      'Speed, endurance & age-appropriate conditioning',
      'Regular inter-academy friendly matches & performance reviews',
    ],
  },
  {
    code: 'U15',
    title: 'Competitive Phase',
    ages: 'Ages 14 – 15+',
    accent: 'gold',
    summary: 'Preparing committed athletes for high-level youth competitions, showcase tournaments, and next-step pathways.',
    highlights: [
      'Advanced game tactics, transitions & set-piece execution',
      'Tracked biometric metrics, caps, goals & video highlights',
      'League, cup & scouting tournament exposure',
    ],
  },
];

const CENTRES = [
  {
    badge: 'Flagship Branch',
    code: 'OWU',
    name: 'Owutu Centre',
    tuition: '₦35,000',
    period: 'per academic term',
    description:
      'Our founding academy hub delivering full technical curriculum, structured match fixtures, and athlete biometric profiling.',
    features: [
      'U10, U13 & U15 development squads',
      'Licensed technical & goalkeeping coaches',
      'Live attendance & match stats tracking',
      'Parent Portal & digital payment receipts',
    ],
  },
  {
    badge: 'New Branch',
    code: 'AGB',
    name: 'Agbede Centre',
    tuition: '₦20,000',
    period: 'per academic term',
    description:
      'Our newly opened branch expanding the Pioneers Football Academy standard and pathway to families in and around Agbede.',
    features: [
      'Same structured PFA coaching methodology',
      'Dedicated centre coaches & weekly sessions',
      'Full participation in all-centre camps & special sessions',
      'Parent Portal & digital payment receipts',
    ],
  },
];

const PILLARS = [
  {
    title: 'Technical Mastery',
    description: 'Progressive ball control, passing accuracy, weak-foot development, and finishing drills tailored to every age group.',
  },
  {
    title: 'Tactical Intelligence',
    description: 'Game-realistic scenarios that teach players to read space, press as a unit, and make sharp decisions under pressure.',
  },
  {
    title: 'Physical & Biometric Tracking',
    description: 'Ongoing monitoring of athlete growth, fitness readiness, attendance consistency, and match performance statistics.',
  },
  {
    title: 'Character & Discipline',
    description: 'Living our motto — Dedication and Loyalty — by instilling respect, accountability, teamwork, and academic balance.',
  },
];

const getInfoTypeBadge = (infoType: string) => {
  switch (infoType) {
    case 'UPCOMING_MATCH':
      return { label: 'Upcoming Match', color: 'volcano' };
    case 'SUMMER_CAMP':
      return { label: 'Academy Camp', color: 'purple' };
    case 'RESUMPTION':
      return { label: 'Resumption', color: 'blue' };
    default:
      return { label: 'Academy News', color: 'geekblue' };
  }
};

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [newsFeed, setNewsFeed] = useState<PublicAnnouncement[]>(FALLBACK_NEWS);
  const [selectedArticle, setSelectedArticle] = useState<PublicAnnouncement | null>(null);
  const [liveMatchCount, setLiveMatchCount] = useState<number>(0);

  const authDestination = useMemo(() => {
    const token = localStorage.getItem('pfa_token');
    const userRaw = localStorage.getItem('pfa_user');
    if (!token || !userRaw) return null;
    try {
      const user = JSON.parse(userRaw);
      const roles = normalizeRoles(user?.roles);
      if (roles.includes('ROLE_PLAYER')) return { path: '/portal/player', label: 'Player Portal' };
      if (roles.includes('ROLE_PARENT')) return { path: '/portal/parent', label: 'Parent Portal' };
      if (roles.includes('ROLE_ADMIN') || roles.includes('ROLE_DIRECTOR') || roles.includes('ROLE_COACH')) {
        return { path: '/dashboard', label: 'Staff Dashboard' };
      }
    } catch {
      return null;
    }
    return null;
  }, []);

  useEffect(() => {
    let active = true;
    publicApi
      .get('/public/information-hub/feed', { params: { page: 0, size: 3 } })
      .then((res) => {
        if (!active) return;
        const items = res.data?.body?.content || res.data?.content || [];
        if (Array.isArray(items) && items.length > 0) {
          setNewsFeed(items);
        }
      })
      .catch(() => {
        // Keep curated fallback news cleanly if backend is offline or unreachable
      });

    return () => {
      active = false;
    };
  }, []);

  const scrollToSection = (id: string) => {
    setMobileMenuOpen(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const formatNewsDate = (dateStr?: string) => {
    if (!dateStr) return '';
    try {
      return new Date(dateStr).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      return '';
    }
  };

  return (
    <div className="pfa-website">
      {/* ─── TOP STICKY NAVIGATION ─── */}
      <header className="pfa-navbar">
        <div className="pfa-container navbar-inner">
          <a
            href="#top"
            className="navbar-brand"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          >
            <div className="brand-crest-ring">
              <img src={pfaLogo} alt="Pioneers Football Academy Crest" className="brand-crest-img" />
            </div>
            <div className="brand-text">
              <span className="brand-name">PIONEERS</span>
              <span className="brand-sub">FOOTBALL ACADEMY</span>
            </div>
          </a>

          <nav className="navbar-links" aria-label="Primary Navigation">
            <button type="button" onClick={() => scrollToSection('matches')} className="nav-matches-btn">
              {liveMatchCount > 0 && <span className="nav-live-dot" aria-label="Live match in progress" />}
              Matches
            </button>
            <button type="button" onClick={() => scrollToSection('about')}>About</button>
            <button type="button" onClick={() => scrollToSection('programs')}>Programs</button>
            <button type="button" onClick={() => scrollToSection('centres')}>Centres</button>
            <button type="button" onClick={() => scrollToSection('news')}>News</button>
            <button type="button" onClick={() => scrollToSection('enroll')}>Enroll</button>
            <button type="button" onClick={() => scrollToSection('contact')}>Contact</button>
          </nav>

          <div className="navbar-actions">
            {authDestination ? (
              <button
                type="button"
                className="pfa-btn pfa-btn-crimson"
                onClick={() => navigate(authDestination.path)}
              >
                <DashboardOutlined /> {authDestination.label}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="pfa-btn pfa-btn-ghost"
                  onClick={() => navigate('/onboarding/parent')}
                >
                  <KeyOutlined /> Parent Onboarding
                </button>
                <button
                  type="button"
                  className="pfa-btn pfa-btn-crimson"
                  onClick={() => navigate('/login')}
                >
                  <LoginOutlined /> Portal Login
                </button>
              </>
            )}

            <button
              type="button"
              className="mobile-menu-toggle"
              aria-label="Toggle navigation menu"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
            >
              {mobileMenuOpen ? <CloseOutlined /> : <MenuOutlined />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Navigation */}
        {mobileMenuOpen && (
          <div className="mobile-nav-drawer">
            <button type="button" onClick={() => scrollToSection('matches')}>
              {liveMatchCount > 0 ? `🔴 Match Center (${liveMatchCount} Live)` : 'Match Center & Live Scores'}
            </button>
            <button type="button" onClick={() => scrollToSection('about')}>About the Academy</button>
            <button type="button" onClick={() => scrollToSection('programs')}>Youth Programs</button>
            <button type="button" onClick={() => scrollToSection('centres')}>Our Centres</button>
            <button type="button" onClick={() => scrollToSection('news')}>News & Announcements</button>
            <button type="button" onClick={() => scrollToSection('enroll')}>How to Enroll</button>
            <button type="button" onClick={() => scrollToSection('contact')}>Contact Us</button>
            <div className="mobile-nav-actions">
              {authDestination ? (
                <button
                  type="button"
                  className="pfa-btn pfa-btn-crimson full"
                  onClick={() => navigate(authDestination.path)}
                >
                  <DashboardOutlined /> {authDestination.label}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    className="pfa-btn pfa-btn-outline-light full"
                    onClick={() => navigate('/onboarding/parent')}
                  >
                    <KeyOutlined /> Parent Onboarding
                  </button>
                  <button
                    type="button"
                    className="pfa-btn pfa-btn-crimson full"
                    onClick={() => navigate('/login')}
                  >
                    <LoginOutlined /> Member Portal Login
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      {/* ─── HERO SECTION ─── */}
      <section id="top" className="pfa-hero">
        <div className="hero-pitch-lines" aria-hidden="true" />
        <div className="pfa-container hero-grid">
          <div className="hero-copy">
            <div className="motto-pill">
              <span className="motto-dot" />
              DEDICATION AND LOYALTY
            </div>
            <h1>
              Developing Tomorrow&apos;s <span>Football Leaders.</span>
            </h1>
            <p className="hero-lead">
              Pioneers Football Academy nurtures disciplined, technically gifted young athletes through structured
              coaching, competitive matchplay, and transparent parent engagement across our{' '}
              <strong>Owutu Centre</strong> and <strong>Agbede Centre</strong>.
            </p>

            <div className="hero-cta-row">
              <button
                type="button"
                className="pfa-btn pfa-btn-crimson pfa-btn-lg"
                onClick={() => scrollToSection('enroll')}
              >
                Enroll Your Child <RightOutlined />
              </button>
              <button
                type="button"
                className="pfa-btn pfa-btn-outline-light pfa-btn-lg"
                onClick={() => navigate(authDestination ? authDestination.path : '/login')}
              >
                {authDestination ? `Open ${authDestination.label}` : 'Access Member Portal'}
              </button>
            </div>

            <div className="hero-quick-facts">
              <div className="fact-item">
                <CheckCircleOutlined /> U10, U13 &amp; U15 Pathways
              </div>
              <div className="fact-item">
                <CheckCircleOutlined /> Owutu &amp; Agbede Centres
              </div>
              <div className="fact-item">
                <CheckCircleOutlined /> Digital Parent &amp; Player Portals
              </div>
            </div>
          </div>

          <div className="hero-visual">
            <div className="crest-showcase-card">
              <div className="crest-glow" aria-hidden="true" />
              <div className="crest-medallion">
                <img src={pfaLogo} alt="Pioneers Football Academy Official Crest" />
              </div>
              <div className="showcase-caption">
                <h3>PIONEERS FOOTBALL ACADEMY</h3>
                <p>Dedication &amp; Loyalty</p>
              </div>
              <div className="showcase-badges">
                <div className="mini-stat">
                  <strong>2</strong>
                  <span>Training Centres</span>
                </div>
                <div className="mini-stat">
                  <strong>3</strong>
                  <span>Age Squads</span>
                </div>
                <div className="mini-stat">
                  <strong>365</strong>
                  <span>Portal Access</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── IMPACT STRIP ─── */}
      <section className="pfa-impact-strip">
        <div className="pfa-container impact-grid">
          <div className="impact-item">
            <div className="impact-icon"><EnvironmentOutlined /></div>
            <div>
              <strong>2 Active Centres</strong>
              <span>Owutu Centre &amp; Agbede Centre</span>
            </div>
          </div>
          <div className="impact-item">
            <div className="impact-icon"><TrophyOutlined /></div>
            <div>
              <strong>Structured Pathway</strong>
              <span>U10, U13 &amp; U15 competitive squads</span>
            </div>
          </div>
          <div className="impact-item">
            <div className="impact-icon"><SafetyCertificateOutlined /></div>
            <div>
              <strong>Licensed Coaching</strong>
              <span>Dedicated centre &amp; specialist coaches</span>
            </div>
          </div>
          <div className="impact-item">
            <div className="impact-icon"><TeamOutlined /></div>
            <div>
              <strong>Joint Camps &amp; Matches</strong>
              <span>Inter-centre sessions &amp; tournaments</span>
            </div>
          </div>
        </div>
      </section>

      {/* ─── MATCHDAY CENTER & LIVE SCORES ─── */}
      <PublicMatchCenter onLiveCountChange={setLiveMatchCount} />

      {/* ─── ABOUT SECTION ─── */}
      <section id="about" className="pfa-section pfa-about">
        <div className="pfa-container about-grid">
          <div className="about-story">
            <span className="section-eyebrow">ABOUT THE ACADEMY</span>
            <h2>More Than Football — Building Character, Skill &amp; Ambition.</h2>
            <p>
              At Pioneers Football Academy, we believe great footballers are forged through consistent daily habits,
              structured technical training, and strong personal values. Guided by our core motto —{' '}
              <strong>Dedication and Loyalty</strong> — we partner closely with parents to support every athlete&apos;s
              growth on and off the pitch.
            </p>
            <p>
              Every registered athlete receives a dedicated digital profile tracking biometrics, attendance history,
              match appearances, and goals scored, while parents enjoy clear termly statements, digital receipts, and
              real-time schedule updates.
            </p>

            <div className="about-highlight-box">
              <div className="highlight-bar" />
              <p>
                &ldquo;We develop complete young footballers — technically sharp, tactically aware, physically
                prepared, and grounded in discipline.&rdquo;
              </p>
            </div>
          </div>

          <div className="pillars-grid">
            {PILLARS.map((pillar, idx) => (
              <div key={pillar.title} className="pillar-card">
                <div className="pillar-index">0{idx + 1}</div>
                <h3>{pillar.title}</h3>
                <p>{pillar.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── PROGRAMS SECTION ─── */}
      <section id="programs" className="pfa-section pfa-section-alt">
        <div className="pfa-container">
          <div className="section-header centered">
            <span className="section-eyebrow">PLAYER PATHWAYS</span>
            <h2>Structured Youth Development Programs</h2>
            <p>
              Age-specific squads designed to match each player&apos;s physical and tactical stage of development.
            </p>
          </div>

          <div className="programs-grid">
            {PROGRAMS.map((prog) => (
              <div key={prog.code} className={`program-card accent-${prog.accent}`}>
                <div className="program-top">
                  <span className="program-badge">{prog.code}</span>
                  <span className="program-ages">{prog.ages}</span>
                </div>
                <h3>{prog.title}</h3>
                <p className="program-summary">{prog.summary}</p>
                <ul className="program-list">
                  {prog.highlights.map((item) => (
                    <li key={item}>
                      <CheckCircleOutlined /> <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          {/* Special Programs & Camping Banner */}
          <div className="special-program-banner">
            <div className="special-banner-content">
              <div className="special-tag">
                <CompassOutlined /> SPECIAL ACADEMY PROGRAMS
              </div>
              <h3>Seasonal Training Camps &amp; All-Centres Special Sessions</h3>
              <p>
                Beyond regular centre training, Pioneers Football Academy organises holiday camps, inter-centre
                showcases, and joint training sessions hosted at one of our centres or neutral match venues — uniting
                all athletes from Owutu and Agbede into one academy family.
              </p>
            </div>
            <button
              type="button"
              className="pfa-btn pfa-btn-crimson"
              onClick={() => scrollToSection('contact')}
            >
              Inquire About Next Camp <RightOutlined />
            </button>
          </div>
        </div>
      </section>

      {/* ─── TRAINING CENTRES SECTION ─── */}
      <section id="centres" className="pfa-section pfa-centres">
        <div className="pfa-container">
          <div className="section-header centered">
            <span className="section-eyebrow">OUR LOCATIONS</span>
            <h2>Two Dedicated Training Centres</h2>
            <p>
              Choose the Pioneers Football Academy centre closest to your family — both powered by the same coaching
              excellence and parent portal.
            </p>
          </div>

          <div className="centres-grid">
            {CENTRES.map((centre) => (
              <div key={centre.code} className={`centre-card ${centre.code === 'AGB' ? 'is-new' : ''}`}>
                <div className="centre-header">
                  <div>
                    <span className={`centre-pill ${centre.code === 'AGB' ? 'pill-green' : 'pill-navy'}`}>
                      {centre.badge}
                    </span>
                    <h3>{centre.name}</h3>
                  </div>
                  <div className="centre-fee">
                    <strong>{centre.tuition}</strong>
                    <span>{centre.period}</span>
                  </div>
                </div>

                <p className="centre-desc">{centre.description}</p>

                <ul className="centre-features">
                  {centre.features.map((feat) => (
                    <li key={feat}>
                      <CheckCircleOutlined /> <span>{feat}</span>
                    </li>
                  ))}
                </ul>

                <div className="centre-footer">
                  <button
                    type="button"
                    className="pfa-btn pfa-btn-navy full"
                    onClick={() => scrollToSection('enroll')}
                  >
                    Register for {centre.name} <RightOutlined />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── LIVE NEWS & ANNOUNCEMENTS ─── */}
      <section id="news" className="pfa-section pfa-section-alt">
        <div className="pfa-container">
          <div className="section-header centered">
            <span className="section-eyebrow">INFORMATION HUB</span>
            <h2>Latest News &amp; Announcements</h2>
            <p>Stay up to date with match fixtures, term resumptions, camps, and official academy notices.</p>
          </div>

          <div className="news-grid">
            {newsFeed.slice(0, 3).map((item) => {
              const badge = getInfoTypeBadge(item.infoType);
              return (
                <article
                  key={item.id}
                  className="news-card"
                  onClick={() => setSelectedArticle(item)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') setSelectedArticle(item);
                  }}
                >
                  {item.coverImageUrl && (
                    <div className="news-cover">
                      <img src={item.coverImageUrl} alt={item.title} />
                    </div>
                  )}
                  <div className="news-body">
                    <div className="news-meta">
                      <Tag color={badge.color} style={{ margin: 0, fontWeight: 600 }}>
                        {badge.label}
                      </Tag>
                      <span className="news-date">
                        <CalendarOutlined /> {formatNewsDate(item.publishAt)}
                      </span>
                    </div>
                    <h3>{item.title}</h3>
                    <p>{item.summary || item.content.slice(0, 140) + '...'}</p>
                    <span className="news-read-more">
                      Read Full Notice <RightOutlined />
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* ─── HOW ENROLLMENT WORKS ─── */}
      <section id="enroll" className="pfa-section pfa-enroll">
        <div className="pfa-container">
          <div className="section-header centered light">
            <span className="section-eyebrow light">JOIN THE ACADEMY</span>
            <h2>Simple 3-Step Parent &amp; Player Enrollment</h2>
            <p>Getting your child started at Owutu Centre or Agbede Centre takes just minutes.</p>
          </div>

          <div className="steps-grid">
            <div className="step-card">
              <div className="step-number">1</div>
              <h3>Request an Access Key</h3>
              <p>
                Contact our Director or Admin with your phone number to receive your secure, one-time Parent Onboarding
                Access Key.
              </p>
            </div>
            <div className="step-card">
              <div className="step-number">2</div>
              <h3>Create Your Parent Account</h3>
              <p>
                Visit the Parent Onboarding portal, verify your phone number and access key, and set up your personal
                guardian account.
              </p>
            </div>
            <div className="step-card">
              <div className="step-number">3</div>
              <h3>Register Your Child &amp; Pick a Centre</h3>
              <p>
                Log in to your Parent Portal, register your child into Owutu Centre or Agbede Centre, and track
                schedules and receipts anytime.
              </p>
            </div>
          </div>

          <div className="enroll-cta-bar">
            <button
              type="button"
              className="pfa-btn pfa-btn-crimson pfa-btn-lg"
              onClick={() => navigate('/onboarding/parent')}
            >
              <KeyOutlined /> I Have an Access Key — Start Onboarding
            </button>
            <button
              type="button"
              className="pfa-btn pfa-btn-outline-light pfa-btn-lg"
              onClick={() => navigate(authDestination ? authDestination.path : '/login')}
            >
              <LoginOutlined /> {authDestination ? `Go to ${authDestination.label}` : 'Existing Member Login'}
            </button>
          </div>
        </div>
      </section>

      {/* ─── CONTACT & FOOTER ─── */}
      <footer id="contact" className="pfa-footer">
        <div className="pfa-container footer-grid">
          <div className="footer-brand-col">
            <div className="footer-logo-row">
              <div className="brand-crest-ring large">
                <img src={pfaLogo} alt="Pioneers Football Academy Crest" className="brand-crest-img" />
              </div>
              <div>
                <h3>PIONEERS FOOTBALL ACADEMY</h3>
                <span className="footer-motto">Dedication and Loyalty</span>
              </div>
            </div>
            <p className="footer-about-text">
              Developing disciplined, high-performing youth athletes through structured coaching, competitive football,
              and modern academy management across Owutu and Agbede Centres.
            </p>
          </div>

          <div className="footer-links-col">
            <h4>Quick Links</h4>
            <ul>
              <li><button type="button" onClick={() => scrollToSection('matches')}>Match Center &amp; Live Scores</button></li>
              <li><button type="button" onClick={() => scrollToSection('about')}>About Pioneers</button></li>
              <li><button type="button" onClick={() => scrollToSection('programs')}>Youth Pathways</button></li>
              <li><button type="button" onClick={() => scrollToSection('centres')}>Owutu &amp; Agbede Centres</button></li>
              <li><button type="button" onClick={() => scrollToSection('news')}>News &amp; Announcements</button></li>
              <li><button type="button" onClick={() => navigate('/onboarding/parent')}>Parent Onboarding</button></li>
              <li><button type="button" onClick={() => navigate('/login')}>Member Portal Login</button></li>
            </ul>
          </div>

          <div className="footer-contact-col">
            <h4>Contact Academy Office</h4>
            <div className="contact-line">
              <PhoneOutlined />
              <a href="tel:+2348037629350">+234 (0) 803 762 9350</a>
            </div>
            <div className="contact-line">
              <MailOutlined />
              <a href="mailto:info@pioneersfootballacademy.com">info@pioneersfootballacademy.com</a>
            </div>
            <div className="contact-line">
              <EnvironmentOutlined />
              <span>Owutu Centre &amp; Agbede Centre, Ikorodu, Lagos</span>
            </div>
          </div>
        </div>

        <div className="footer-bottom">
          <div className="pfa-container footer-bottom-inner">
            <span>© {new Date().getFullYear()} Pioneers Football Academy. All rights reserved.</span>
            <span>Dedication and Loyalty</span>
          </div>
        </div>
      </footer>

      {/* ─── FULL ANNOUNCEMENT MODAL ─── */}
      <Modal
        open={Boolean(selectedArticle)}
        onCancel={() => setSelectedArticle(null)}
        footer={null}
        width={640}
        destroyOnClose
        title={
          selectedArticle ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Tag color={getInfoTypeBadge(selectedArticle.infoType).color}>
                  {getInfoTypeBadge(selectedArticle.infoType).label}
                </Tag>
                <span style={{ fontSize: 12, color: '#64748b', fontWeight: 400 }}>
                  {formatNewsDate(selectedArticle.publishAt)}
                </span>
              </div>
              <span>{selectedArticle.title}</span>
            </div>
          ) : null
        }
      >
        {selectedArticle && (
          <div style={{ paddingTop: 8 }}>
            {selectedArticle.coverImageUrl && (
              <img
                src={selectedArticle.coverImageUrl}
                alt={selectedArticle.title}
                style={{ width: '100%', maxHeight: 280, objectFit: 'cover', borderRadius: 10, marginBottom: 16 }}
              />
            )}
            <p style={{ fontSize: 15, lineHeight: 1.75, color: '#334155', whiteSpace: 'pre-line', margin: 0 }}>
              {selectedArticle.content}
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
};
