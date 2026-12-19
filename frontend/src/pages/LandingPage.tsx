import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Building2,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Cpu,
  Layers,
  MapPinned,
  Menu,
  Recycle,
  ShieldCheck,
  Sparkles,
  Truck,
  Users,
  X,
} from 'lucide-react';
import { Logo } from '../components/ui/Logo';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { HeroVisual } from '../components/landing/HeroVisual';
import { useAuth } from '../context/AuthContext';
import { getDashboardPathForRole } from '../utils/auth';

const navLinks = [
  { label: 'Home', href: '#home' },
  { label: 'Features', href: '#features' },
  { label: 'How It Works', href: '#how-it-works' },
  { label: 'Solutions', href: '#solutions' },
  { label: 'About', href: '#about' },
];

const demoStats = [
  { label: 'Total Reports', value: '12,480+' },
  { label: 'Resolved Complaints', value: '94.2%' },
  { label: 'Connected Wards', value: '38 Wards' },
  { label: 'Waste Categories', value: '6 Streams' },
];

const workflowSteps = [
  {
    step: '01',
    icon: Camera,
    title: 'Citizen reports waste',
    description:
      'Residents capture a waste issue, pinpoint the location, and submit a structured report in under a minute.',
  },
  {
    step: '02',
    icon: Cpu,
    title: 'AI analyzes waste',
    description:
      'Intelligent classification identifies waste type, severity, and recycling potential for accurate routing.',
  },
  {
    step: '03',
    icon: Building2,
    title: 'Municipality assigns the task',
    description:
      'Municipal administrators review ward queues, prioritize hotspots, and dispatch nearby sanitation teams.',
  },
  {
    step: '04',
    icon: CheckCircle2,
    title: 'Sanitation staff resolve the problem',
    description:
      'Field crews complete collection, upload resolution evidence, and close the loop transparently.',
  },
];

const features = [
  {
    icon: Sparkles,
    title: 'AI Waste Detection',
    description:
      'Automated classification across organic, plastic, e-waste, construction, and hazardous streams.',
  },
  {
    icon: ClipboardCheck,
    title: 'Smart Complaint Management',
    description:
      'End-to-end ticket lifecycle with deduplication, SLA tracking, and real-time citizen status updates.',
  },
  {
    icon: Layers,
    title: 'Municipal Dashboard',
    description:
      'Unified command center for city leaders to oversee active complaints, crews, and response times.',
  },
  {
    icon: BarChart3,
    title: 'Ward-Level Analytics',
    description:
      'Granular ward performance trends to allocate resources where overflow and dumping occur most.',
  },
  {
    icon: Truck,
    title: 'Waste Collection Monitoring',
    description:
      'Track assignment progress and resolution verification across every municipal sanitation team.',
  },
  {
    icon: MapPinned,
    title: 'Recycling Center Directory',
    description:
      'Connect citizens and crews to verified local Material Recovery Facilities and recycling drop-offs.',
  },
];

const solutions = [
  {
    icon: Users,
    role: 'Citizen',
    headline: 'Report garbage and track complaints.',
    points: [
      'Submit geo-tagged waste reports in seconds',
      'Receive AI-guided segregation recommendations',
      'Track resolution status from submission to cleanup',
    ],
  },
  {
    icon: Building2,
    role: 'Municipality',
    headline: 'Monitor waste complaints and improve operational efficiency.',
    points: [
      'Centralized ward-by-ward complaint visibility',
      'Role-based team governance and staff approval',
      'Data-driven dispatch and SLA accountability',
    ],
  },
  {
    icon: Truck,
    role: 'Sanitation Teams',
    headline: 'Manage assignments and submit resolution evidence.',
    points: [
      'Clear daily task queues prioritized by severity',
      'Structured field status updates on the go',
      'Proof-of-cleanup evidence for verified closure',
    ],
  },
];

export function LandingPage() {
  const { isAuthenticated, user } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeModal, setActiveModal] = useState<'contact' | 'privacy' | 'terms' | null>(null);

  const reportWasteTarget =
    isAuthenticated && user ? getDashboardPathForRole(user.role) : '/signup';

  return (
    <div className="min-h-screen bg-white text-slate-900 flex flex-col">
      {/* Sticky Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Logo />

          <nav className="hidden md:flex items-center gap-7" aria-label="Primary">
            {navLinks.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="text-sm font-medium text-slate-600 hover:text-emerald-700 transition-colors"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="hidden md:flex items-center gap-3">
            {isAuthenticated && user ? (
              <Link to={getDashboardPathForRole(user.role)}>
                <Button size="sm">Go to Dashboard</Button>
              </Link>
            ) : (
              <>
                <Link to="/login">
                  <Button variant="ghost" size="sm">
                    Login
                  </Button>
                </Link>
                <Link to="/signup">
                  <Button size="sm">Get Started</Button>
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            className="md:hidden p-2 rounded-lg text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-100 bg-white px-4 py-4 space-y-3">
            <div className="flex flex-col space-y-2">
              {navLinks.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-emerald-50 hover:text-emerald-700"
                >
                  {item.label}
                </a>
              ))}
            </div>
            <div className="pt-3 border-t border-slate-100 flex flex-col gap-2">
              {isAuthenticated && user ? (
                <Link
                  to={getDashboardPathForRole(user.role)}
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <Button className="w-full">Go to Dashboard</Button>
                </Link>
              ) : (
                <>
                  <Link to="/login" onClick={() => setMobileMenuOpen(false)}>
                    <Button variant="outline" className="w-full">
                      Login
                    </Button>
                  </Link>
                  <Link to="/signup" onClick={() => setMobileMenuOpen(false)}>
                    <Button className="w-full">Get Started</Button>
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section
          id="home"
          className="relative overflow-hidden bg-slate-50/70 border-b border-slate-100"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 grid lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-6 space-y-6 animate-fade-up">
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-semibold text-emerald-800">
                <Recycle className="h-3.5 w-3.5 text-emerald-600" />
                Turning Waste Into a Smarter, Cleaner Future.
              </div>

              <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-900 leading-[1.12]">
                Smarter Waste Management.{' '}
                <span className="text-emerald-600">Cleaner Communities.</span>
              </h1>

              <p className="text-lg text-slate-600 leading-relaxed max-w-xl">
                Transform waste management with AI-powered reporting, intelligent waste
                classification, and real-time municipal operations.
              </p>

              <div className="flex flex-wrap items-center gap-3.5 pt-2">
                <Link to={reportWasteTarget}>
                  <Button size="lg">
                    Report Waste
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <a href="#features">
                  <Button variant="outline" size="lg">
                    Explore Platform
                  </Button>
                </a>
              </div>

              <div className="pt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  Role-Based Municipal Security
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  Web-First — Zero Hardware Required
                </span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <HeroVisual />
            </div>
          </div>
        </section>

        {/* Stats Section */}
        <section className="py-12 bg-white border-b border-slate-100">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
              {demoStats.map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-2xl border border-slate-200/80 bg-slate-50/50 p-5 text-center sm:text-left"
                >
                  <p className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                    {stat.value}
                  </p>
                  <p className="text-sm font-medium text-slate-600 mt-1">{stat.label}</p>
                </div>
              ))}
            </div>
            <p className="text-center text-xs text-slate-500 mt-4">
              Illustrative demo data shown for platform preview. Live municipal metrics
              appear in authenticated dashboards as operations are recorded.
            </p>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="py-20 bg-slate-50/70">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mx-auto text-center mb-14">
              <p className="text-xs font-bold uppercase tracking-widest text-emerald-600">
                Workflow
              </p>
              <h2 className="text-3xl sm:text-4xl font-bold text-slate-900 mt-2">
                How EcoSort AI Works
              </h2>
              <p className="text-slate-600 mt-3">
                A closed-loop civic workflow connecting residents, municipal planners, and
                sanitation teams.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {workflowSteps.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.step}
                    className="rounded-2xl bg-white border border-slate-200/80 p-6 shadow-xs hover:shadow-md transition-shadow"
                  >
                    <div className="flex items-center justify-between mb-5">
                      <div className="h-11 w-11 rounded-xl bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center">
                        <Icon className="h-5 w-5" />
                      </div>
                      <span className="text-xs font-bold text-slate-400">
                        STEP {item.step}
                      </span>
                    </div>
                    <h3 className="text-lg font-bold text-slate-900">{item.title}</h3>
                    <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="py-20 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mx-auto text-center mb-14">
              <p className="text-xs font-bold uppercase tracking-widest text-emerald-600">
                Capabilities
              </p>
              <h2 className="text-3xl sm:text-4xl font-bold text-slate-900 mt-2">
                Built for Modern Municipal Operations
              </h2>
              <p className="text-slate-600 mt-3">
                Everything needed to modernize civic waste reporting, classification, and
                ward-level accountability.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {features.map((feature) => {
                const Icon = feature.icon;
                return (
                  <div
                    key={feature.title}
                    className="rounded-2xl border border-slate-200/80 bg-white p-6 hover:border-emerald-200 hover:shadow-md transition-all"
                  >
                    <div className="h-11 w-11 rounded-xl bg-emerald-600/10 text-emerald-700 flex items-center justify-center mb-4">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="text-lg font-bold text-slate-900">{feature.title}</h3>
                    <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                      {feature.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Solutions */}
        <section id="solutions" className="py-20 bg-slate-900 text-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mx-auto text-center mb-14">
              <p className="text-xs font-bold uppercase tracking-widest text-emerald-400">
                Role-Based Solutions
              </p>
              <h2 className="text-3xl sm:text-4xl font-bold mt-2">
                Tailored for Every Stakeholder
              </h2>
              <p className="text-slate-300 mt-3">
                Dedicated, access-controlled workspaces designed for citizens, municipal
                administrators, and sanitation teams.
              </p>
            </div>

            <div className="grid md:grid-cols-3 gap-6">
              {solutions.map((sol) => {
                const Icon = sol.icon;
                return (
                  <div
                    key={sol.role}
                    className="rounded-2xl border border-slate-800 bg-slate-800/60 p-7 flex flex-col justify-between"
                  >
                    <div>
                      <div className="inline-flex items-center gap-2.5 text-emerald-400 font-semibold text-sm mb-4">
                        <Icon className="h-5 w-5" />
                        {sol.role}
                      </div>
                      <h3 className="text-xl font-bold text-white leading-snug">
                        {sol.headline}
                      </h3>
                      <ul className="mt-5 space-y-2.5 text-sm text-slate-300">
                        {sol.points.map((pt) => (
                          <li key={pt} className="flex items-start gap-2">
                            <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                            <span>{pt}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="mt-7 pt-5 border-t border-slate-700/70">
                      <Link
                        to="/signup"
                        className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-400 hover:text-emerald-300"
                      >
                        Get started as {sol.role}
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* About / Mission */}
        <section id="about" className="py-20 bg-white">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="rounded-3xl border border-emerald-100 bg-emerald-50/50 p-8 sm:p-12 text-center space-y-5">
              <p className="text-xs font-bold uppercase tracking-widest text-emerald-700">
                Our Mission
              </p>
              <h2 className="text-3xl sm:text-4xl font-bold text-slate-900">
                Building Cleaner, Smarter, Accountable Cities
              </h2>
              <p className="text-slate-600 max-w-3xl mx-auto leading-relaxed">
                Urban waste challenges are rarely caused by a lack of effort—they stem from
                disconnected reporting, manual triage, and limited visibility across wards.
                EcoSort AI bridges the gap between citizens and municipal operations with
                intelligent classification, transparent complaint tracking, and streamlined
                field coordination—all through a fast, accessible web platform.
              </p>
              <div className="pt-2 flex flex-wrap justify-center gap-3">
                <Link to="/signup">
                  <Button size="lg">Join EcoSort AI</Button>
                </Link>
                <Link to="/login">
                  <Button variant="outline" size="lg">
                    Sign In to Portal
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-slate-50 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="flex flex-col sm:flex-row items-center gap-4">
            <Logo size="sm" />
            <span className="text-xs text-slate-500">
              Turning Waste Into a Smarter, Cleaner Future.
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-6 text-sm text-slate-600">
            <a href="#about" className="hover:text-emerald-700 transition-colors">
              About
            </a>
            <a href="#features" className="hover:text-emerald-700 transition-colors">
              Features
            </a>
            <a href="#solutions" className="hover:text-emerald-700 transition-colors">
              Solutions
            </a>
            <button
              type="button"
              onClick={() => setActiveModal('contact')}
              className="hover:text-emerald-700 transition-colors cursor-pointer"
            >
              Contact
            </button>
            <button
              type="button"
              onClick={() => setActiveModal('privacy')}
              className="hover:text-emerald-700 transition-colors cursor-pointer"
            >
              Privacy
            </button>
            <button
              type="button"
              onClick={() => setActiveModal('terms')}
              className="hover:text-emerald-700 transition-colors cursor-pointer"
            >
              Terms
            </button>
          </div>
        </div>
      </footer>

      {/* Footer Info Modals */}
      <Modal
        open={activeModal === 'contact'}
        onClose={() => setActiveModal(null)}
        title="Contact EcoSort AI"
      >
        <p>
          Interested in deploying EcoSort AI for your municipality or ward operations?
        </p>
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-1.5 text-slate-700">
          <p>
            <strong>Municipal Partnerships:</strong> partnerships@ecosort.ai
          </p>
          <p>
            <strong>Citizen Support:</strong> support@ecosort.ai
          </p>
        </div>
      </Modal>

      <Modal
        open={activeModal === 'privacy'}
        onClose={() => setActiveModal(null)}
        title="Privacy Policy"
      >
        <p>
          EcoSort AI collects only the account details required to authenticate users and
          coordinate municipal waste management operations.
        </p>
        <p>
          Passwords are cryptographically hashed using Argon2id and never stored in
          plain text. Role-based access controls ensure citizen, staff, and municipal
          administrator data remain strictly segmented.
        </p>
      </Modal>

      <Modal
        open={activeModal === 'terms'}
        onClose={() => setActiveModal(null)}
        title="Terms of Service"
      >
        <p>
          By accessing EcoSort AI, users agree to submit accurate municipal waste reports
          and respect role-based platform permissions.
        </p>
        <p>
          Sanitation staff and municipal administrator accounts are subject to
          organizational verification before elevated access is granted.
        </p>
      </Modal>
    </div>
  );
}
