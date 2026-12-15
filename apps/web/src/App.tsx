import React, { useState, useEffect } from 'react';
import {
  Routes,
  Route,
  Navigate,
  NavLink,
  Link,
  Outlet,
  useNavigate,
  useParams,
  useSearchParams,
  useMatch,
} from 'react-router-dom';
import { motion, useMotionTemplate, useMotionValue, AnimatePresence } from 'framer-motion';
import {
  Layers,
  Workflow,
  LogOut,
  Building2,
  Settings,
  LayoutDashboard,
  CheckSquare,
  Search,
  Menu,
  X,
  ArrowRight,
  Users,
  AlertCircle,
  CheckCircle2,
  Gauge,
  ShieldCheck,
} from 'lucide-react';
import type { HealthCheckData } from '@taskflow/shared';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LoginPage } from './components/auth/LoginPage';
import { RegisterPage } from './components/auth/RegisterPage';
import { SettingsLayout, SettingsTab } from './components/settings/SettingsLayout';
import { ProjectsList } from './components/projects/ProjectsList';
import { ProjectDetailShell } from './components/projects/ProjectDetailShell';
import { NotificationCenter } from './components/notifications/NotificationCenter';
import { MyWorkView } from './components/work/MyWorkView';
import { GlobalSearchModal } from './components/search/GlobalSearchModal';
import { ProjectSwitcher } from './components/navigation/ProjectSwitcher';
import { getPlatformCommandKey } from './components/command/commandRegistry';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { CinematicLoader } from './components/common/CinematicLoader';
import { LandingPage } from './components/landing/LandingPage';
import { Select } from './components/ui/Select';
import { ProtectedRoute } from './routes/ProtectedRoute';
import { PublicOnlyRoute } from './routes/PublicOnlyRoute';
import { NotFoundPage } from './components/common/NotFoundPage';

const VALID_SETTINGS_TABS: ReadonlyArray<SettingsTab> = [
  'profile',
  'security',
  'workspace',
  'members',
  'notifications',
  'audit',
  'usage',
];

interface SidebarNavProps {
  mobile?: boolean;
  healthStatus: 'loading' | 'healthy' | 'error';
  onCloseMobile: () => void;
  onLogout: () => void;
}

const SidebarNav: React.FC<SidebarNavProps> = ({
  mobile = false,
  healthStatus,
  onCloseMobile,
  onLogout,
}) => {
  const { user, activeOrg, organizations, setActiveOrg, isAuthenticated } = useAuth();
  const projectsMatch = useMatch('/projects/*');
  const indicatorLayoutId = mobile ? 'mobile-nav-active-indicator' : 'nav-active-indicator';

  const navItems = [
    { id: 'dashboard', label: 'Home', icon: LayoutDashboard, to: '/dashboard' },
    { id: 'projects', label: 'Projects', icon: Layers, to: '/projects' },
    { id: 'my-work', label: 'My Work', icon: CheckSquare, to: '/my-work' },
  ];

  const adminItems: { id: SettingsTab; label: string; icon: React.FC<{ className?: string }> }[] = [
    { id: 'members', label: 'Members', icon: Users },
    { id: 'usage', label: 'Usage', icon: Gauge },
    { id: 'audit', label: 'Audit', icon: ShieldCheck },
    { id: 'workspace', label: 'Settings', icon: Settings },
  ];

  return (
    <div className="flex flex-col h-full">
      <Link
        to={isAuthenticated ? '/dashboard' : '/'}
        onClick={onCloseMobile}
        className="flex items-center gap-2.5 px-5 h-14 border-b border-[#2e2924] shrink-0 text-left"
      >
        <span className="w-7 h-7 rounded-[4px] bg-[#c45c26] text-white flex items-center justify-center relative">
          <Workflow className="w-3.5 h-3.5" />
          <span
            className={`absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full border border-[#141210] ${
              healthStatus === 'healthy'
                ? 'bg-[#3d8b6e]'
                : healthStatus === 'loading'
                  ? 'bg-[#c4843a]'
                  : 'bg-[#c44a4a]'
            }`}
            title={
              healthStatus === 'healthy'
                ? 'All systems operational'
                : healthStatus === 'loading'
                  ? 'Connecting…'
                  : 'Backend offline'
            }
          />
        </span>
        <span className="font-display text-[1.05rem] text-[#f3ede4]">TaskFlow</span>
      </Link>

      {isAuthenticated && (
        <nav className="flex-1 py-4">
          <div className="px-5 mb-2 tf-kicker">Workspace</div>
          {navItems.map(({ id, label, icon: Icon, to }) => (
            <NavLink
              key={id}
              to={to}
              id={mobile ? `mobile-nav-${id}` : `nav-${id}`}
              onClick={onCloseMobile}
              className={({ isActive }) => {
                const active = isActive || (id === 'projects' && Boolean(projectsMatch));
                return `tf-nav-item relative ${active ? 'tf-nav-item-active' : ''}`;
              }}
            >
              {({ isActive }) => {
                const active = isActive || (id === 'projects' && Boolean(projectsMatch));
                return (
                  <>
                    {active && (
                      <motion.div
                        layoutId={indicatorLayoutId}
                        className="absolute left-0 top-1.5 bottom-1.5 w-0.5 bg-[#c45c26]"
                        initial={false}
                        transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                      />
                    )}
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    {label}
                  </>
                );
              }}
            </NavLink>
          ))}

          <div className="mx-5 my-5 tf-rule" />

          <div className="px-5 mb-2 tf-kicker">Admin</div>
          {adminItems.map(({ id, label, icon: Icon }) => (
            <NavLink
              key={id}
              to={`/settings/${id}`}
              id={mobile ? `mobile-nav-settings-${id}` : undefined}
              onClick={onCloseMobile}
              className={({ isActive }) =>
                `tf-nav-item relative ${isActive ? 'tf-nav-item-active' : ''}`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.div
                      layoutId={indicatorLayoutId}
                      className="absolute left-0 top-1.5 bottom-1.5 w-0.5 bg-[#c45c26]"
                      initial={false}
                      transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                    />
                  )}
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  {label}
                </>
              )}
            </NavLink>
          ))}
        </nav>
      )}

      {isAuthenticated && user && (
        <div className="border-t border-[#2e2924] p-4 space-y-3">
          {organizations.length > 0 && activeOrg && (
            <div className="flex items-center gap-2 text-xs text-[#9c948a]">
              <Building2 className="w-3.5 h-3.5 shrink-0" />
              {organizations.length > 1 ? (
                <Select
                  value={activeOrg.organizationId}
                  onChange={e => {
                    const found = organizations.find(o => o.organizationId === e.target.value);
                    if (found) setActiveOrg(found);
                  }}
                  className="bg-transparent text-[#f3ede4] font-medium focus:outline-none cursor-pointer truncate w-full text-xs"
                >
                  {organizations.map(org => (
                    <option
                      key={org.organizationId}
                      value={org.organizationId}
                      className="bg-[#211e1a] text-[#f3ede4]"
                    >
                      {org.organizationName}
                    </option>
                  ))}
                </Select>
              ) : (
                <span className="text-[#f3ede4] font-medium truncate w-full text-xs cursor-default">
                  {activeOrg.organizationName}
                </span>
              )}
            </div>
          )}
          <div className="flex items-center justify-between gap-2">
            <Link
              to="/settings/profile"
              onClick={onCloseMobile}
              className="flex items-center gap-2 min-w-0 text-left"
            >
              <span className="w-7 h-7 rounded-[4px] bg-[#c45c26] flex items-center justify-center text-[11px] font-semibold text-white overflow-hidden shrink-0">
                {user.avatarUrl ? (
                  <img src={user.avatarUrl} alt="" className="w-full h-full object-cover" />
                ) : (
                  user.name.charAt(0).toUpperCase()
                )}
              </span>
              <span className="truncate text-xs text-[#f3ede4]">{user.name}</span>
            </Link>
            <button
              type="button"
              onClick={onLogout}
              title="Sign out"
              aria-label="Sign Out"
              className="p-1.5 text-[#9c948a] hover:text-[#f3ede4]"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

interface AuthenticatedLayoutProps {
  healthStatus: 'loading' | 'healthy' | 'error';
}

const AuthenticatedLayout: React.FC<AuthenticatedLayoutProps> = ({ healthStatus }) => {
  const { user, activeOrg, logout } = useAuth();
  const navigate = useNavigate();
  const projectMatch = useMatch('/projects/:projectId/*');
  const selectedProjectId = projectMatch?.params.projectId ?? null;

  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen(prev => !prev);
      } else if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        setIsSearchOpen(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const platformKey = getPlatformCommandKey();

  const handleOpenTask = (projectId: string, taskId: string) => {
    navigate(`/projects/${projectId}/tasks/${taskId}`);
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: 'easeOut' }}
      className="h-screen w-full bg-[#070707] text-[#F5F5F5] flex selection:bg-[#FF6A21]/30 overflow-hidden"
    >
      <aside className="hidden lg:flex w-[232px] shrink-0 border-r border-[#2e2924] bg-[#161310] flex-col h-full">
        <SidebarNav
          healthStatus={healthStatus}
          onCloseMobile={() => setIsMobileMenuOpen(false)}
          onLogout={handleLogout}
        />
      </aside>

      <div className="flex-1 min-w-0 flex flex-col h-full">
        <header className="shrink-0 z-50 bg-[#141210]/95 border-b border-[#2e2924]">
          <div className="h-14 px-4 sm:px-6 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              {activeOrg && (
                <div className="hidden sm:block min-w-0">
                  <ProjectSwitcher
                    organizationId={activeOrg.organizationId}
                    selectedProjectId={selectedProjectId}
                    onSelectProject={id => navigate(`/projects/${id}`)}
                    onViewAllProjects={() => navigate('/projects')}
                  />
                </div>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {user && (
                <>
                  {activeOrg && (
                    <button
                      type="button"
                      id="global-search-trigger"
                      onClick={() => setIsSearchOpen(true)}
                      className="flex items-center gap-2 px-2.5 py-1.5 text-xs text-[#9c948a] hover:text-[#f3ede4] hover:bg-[#1c1916] rounded-[4px] transition-colors"
                      title={`Search (${platformKey}K)`}
                    >
                      <Search className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Search</span>
                      <kbd className="hidden md:inline px-1 py-0.5 text-[10px] font-mono text-[#7d756c] border border-[#3a342c] rounded-[3px]">
                        {platformKey}K
                      </kbd>
                    </button>
                  )}
                  <NotificationCenter onOpenTask={handleOpenTask} />
                  <button
                    type="button"
                    id="user-avatar-btn"
                    onClick={() => navigate('/settings/profile')}
                    title="Profile settings"
                    className="w-7 h-7 rounded-[4px] bg-[#c45c26] flex items-center justify-center text-[11px] font-semibold text-white overflow-hidden"
                  >
                    {user.avatarUrl ? (
                      <img src={user.avatarUrl} alt="" className="w-full h-full object-cover" />
                    ) : (
                      user.name.charAt(0).toUpperCase()
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/settings/profile')}
                    title="Settings"
                    className="p-1.5 text-[#9c948a] hover:text-[#f3ede4] rounded-[4px] hover:bg-[#1c1916]"
                  >
                    <Settings className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    id="mobile-menu-toggle"
                    onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                    aria-label="Toggle Navigation"
                    className="lg:hidden p-1.5 text-[#9c948a] hover:text-[#f3ede4]"
                  >
                    {isMobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
                  </button>
                </>
              )}
            </div>
          </div>

          {isMobileMenuOpen && (
            <div className="lg:hidden border-t border-[#2e2924] bg-[#161310] max-h-[80vh] overflow-y-auto">
              <SidebarNav
                mobile
                healthStatus={healthStatus}
                onCloseMobile={() => setIsMobileMenuOpen(false)}
                onLogout={handleLogout}
              />
            </div>
          )}
        </header>

        <main className="flex-1 w-full overflow-y-auto">
          <Outlet />
        </main>
      </div>

      {activeOrg && (
        <GlobalSearchModal
          isOpen={isSearchOpen}
          onClose={() => setIsSearchOpen(false)}
          organizationId={activeOrg.organizationId}
          onSelectTask={handleOpenTask}
          onSelectProject={id => navigate(`/projects/${id}`)}
          goToDashboard={() => navigate('/dashboard')}
          goToProjects={() => navigate('/projects')}
          goToMyWork={() => navigate('/my-work')}
          openNotifications={() => {}}
          openSettings={(tab = 'profile') => navigate(`/settings/${tab}`)}
        />
      )}
    </motion.div>
  );
};

const ProjectsListRoute: React.FC = () => {
  const { activeOrg } = useAuth();
  const navigate = useNavigate();

  if (!activeOrg) {
    return (
      <div className="px-4 sm:px-8 lg:px-10 py-8 text-sm text-[#9c948a]">
        No active workspace selected.
      </div>
    );
  }

  return (
    <div className="px-4 sm:px-8 lg:px-10 py-8 w-full">
      <ProjectsList
        organizationId={activeOrg.organizationId}
        organizationName={activeOrg.organizationName}
        onSelectProject={id => navigate(`/projects/${id}`)}
      />
    </div>
  );
};

const ProjectDetailRoute: React.FC = () => {
  const { activeOrg } = useAuth();
  const { projectId, taskId } = useParams<{ projectId: string; taskId?: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  if (!activeOrg || !projectId) {
    return <NotFoundPage />;
  }

  const initialTaskId = taskId ?? searchParams.get('taskId');

  return (
    <div className="px-4 sm:px-8 lg:px-10 py-8 w-full">
      <ProjectDetailShell
        organizationId={activeOrg.organizationId}
        projectId={projectId}
        initialTaskId={initialTaskId}
        onBack={() => navigate('/projects')}
      />
    </div>
  );
};

const MyWorkRoute: React.FC = () => {
  const navigate = useNavigate();
  return (
    <div className="px-4 sm:px-8 lg:px-10 py-8 w-full">
      <MyWorkView
        onOpenTask={(projectId, taskId) => navigate(`/projects/${projectId}/tasks/${taskId}`)}
      />
    </div>
  );
};

const SettingsRoute: React.FC = () => {
  const { tab } = useParams<{ tab?: string }>();
  const navigate = useNavigate();

  if (tab && !VALID_SETTINGS_TABS.includes(tab as SettingsTab)) {
    return <NotFoundPage />;
  }

  return (
    <div className="px-4 sm:px-8 lg:px-10 py-8 w-full">
      <SettingsLayout
        initialTab={(tab as SettingsTab) || 'profile'}
        onBackToDashboard={() => navigate('/dashboard')}
        onTabChange={nextTab => navigate(`/settings/${nextTab}`)}
      />
    </div>
  );
};

interface AppRoutesProps {
  skipLoader?: boolean;
}

export const AppRoutes: React.FC<AppRoutesProps> = ({ skipLoader = false }) => {
  const { user, activeOrg, isLoading } = useAuth();
  const navigate = useNavigate();
  const [health, setHealth] = useState<HealthCheckData | null>(null);
  const [healthLoading, setHealthLoading] = useState<boolean>(true);
  const [healthError, setHealthError] = useState<string | null>(null);
  const [isLoaderDone, setIsLoaderDone] = useState(skipLoader);

  const fetchHealth = async () => {
    setHealthLoading(true);
    setHealthError(null);
    try {
      const res = await fetch('/api/v1/health');
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`);
      const json = await res.json();
      if (json.success && json.data) {
        setHealth(json.data);
      } else {
        throw new Error(json.error?.message || 'Unexpected response format');
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to connect to API server';
      setHealthError(msg);
      setHealth(null);
    } finally {
      setHealthLoading(false);
    }
  };

  useEffect(() => {
    fetchHealth();
  }, []);

  const healthStatus: 'loading' | 'healthy' | 'error' = healthLoading
    ? 'loading'
    : healthError
      ? 'error'
      : health?.status === 'healthy'
        ? 'healthy'
        : 'error';

  return (
    <>
      {!skipLoader && (
        <AnimatePresence>
          {!isLoaderDone && (
            <CinematicLoader isLoading={isLoading} onComplete={() => setIsLoaderDone(true)} />
          )}
        </AnimatePresence>
      )}
      {isLoaderDone && (
        <Routes>
          <Route element={<PublicOnlyRoute />}>
            <Route
              path="/"
              element={
                <div className="min-h-screen w-full bg-[#070707] text-[#F5F5F5] selection:bg-[#FF6A21]/30">
                  <LandingPage
                    onSignIn={() => navigate('/login')}
                    onGetStarted={() => navigate('/register')}
                  />
                </div>
              }
            />
            <Route
              path="/login"
              element={
                <div className="min-h-screen w-full bg-[#070707] text-[#F5F5F5] selection:bg-[#FF6A21]/30">
                  <LoginPage
                    onSwitchToRegister={() => navigate('/register')}
                    onBackToTaskFlow={() => navigate('/')}
                  />
                </div>
              }
            />
            <Route
              path="/register"
              element={
                <div className="min-h-screen w-full bg-[#070707] text-[#F5F5F5] selection:bg-[#FF6A21]/30">
                  <RegisterPage
                    onSwitchToLogin={() => navigate('/login')}
                    onBackToTaskFlow={() => navigate('/')}
                  />
                </div>
              }
            />
          </Route>

          <Route element={<ProtectedRoute />}>
            <Route element={<AuthenticatedLayout healthStatus={healthStatus} />}>
              <Route
                path="/dashboard"
                element={
                  <DashboardView
                    user={user}
                    activeOrg={activeOrg}
                    health={health}
                    healthError={healthError}
                    onGoToProjects={() => navigate('/projects')}
                    onGoToMyWork={() => navigate('/my-work')}
                    onOpenSettings={(tab = 'profile') => navigate(`/settings/${tab}`)}
                  />
                }
              />
              <Route path="/projects" element={<ProjectsListRoute />} />
              <Route path="/projects/:projectId" element={<ProjectDetailRoute />} />
              <Route path="/projects/:projectId/tasks/:taskId" element={<ProjectDetailRoute />} />
              <Route path="/my-work" element={<MyWorkRoute />} />
              <Route path="/settings" element={<Navigate to="/settings/profile" replace />} />
              <Route path="/settings/:tab" element={<SettingsRoute />} />
            </Route>
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      )}
    </>
  );
};

interface DashboardViewProps {
  user: { name: string; avatarUrl?: string | null } | null;
  activeOrg: { organizationId: string; organizationName: string; role: string } | null;
  health: HealthCheckData | null;
  healthError: string | null;
  onGoToProjects: () => void;
  onGoToMyWork: () => void;
  onOpenSettings: (tab?: SettingsTab) => void;
}

const DashboardView: React.FC<DashboardViewProps> = ({
  user,
  activeOrg,
  health,
  healthError,
  onGoToProjects,
  onGoToMyWork,
  onOpenSettings,
}) => {
  const firstName = user?.name?.split(' ')[0] ?? 'there';
  const [projects, setProjects] = React.useState<any[]>([]);
  const [myWork, setMyWork] = React.useState<any>(null);
  const [loadingData, setLoadingData] = React.useState(true);

  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  function handleMouseMove({ currentTarget, clientX, clientY }: React.MouseEvent) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const { left, top } = currentTarget.getBoundingClientRect();
    mouseX.set(clientX - left);
    mouseY.set(clientY - top);
  }

  React.useEffect(() => {
    if (!activeOrg) {
      setLoadingData(false);
      return;
    }
    let cancelled = false;
    const loadData = async () => {
      setLoadingData(true);
      try {
        const { projectApi, workApi } = await import('./lib/api');
        const [projRes, workRes] = await Promise.all([
          projectApi
            .listProjects(activeOrg.organizationId)
            .then(data => ({ success: true, data }))
            .catch(() => ({ success: false, data: [] })),
          workApi
            .getMyWork()
            .then(data => ({ success: true, data }))
            .catch(() => ({ success: false, data: null })),
        ]);
        if (!cancelled) {
          if (projRes.success) setProjects(projRes.data);
          if (workRes.success) setMyWork(workRes.data);
        }
      } catch (error) {
        console.error('Failed to load dashboard data', error);
      } finally {
        if (!cancelled) setLoadingData(false);
      }
    };
    loadData();
    return () => {
      cancelled = true;
    };
  }, [activeOrg]);

  const containerVariants: any = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: { staggerChildren: 0.05 },
    },
  };

  const itemVariants: any = {
    hidden: { opacity: 0, y: 10 },
    show: { opacity: 1, y: 0, transition: { duration: 0.25 } },
  };

  return (
    <motion.div
      className="px-4 sm:px-8 lg:px-10 py-10 w-full relative group"
      onMouseMove={handleMouseMove}
      variants={containerVariants}
      initial="hidden"
      animate="show"
    >
      {/* Pointer Spotlight */}
      <motion.div
        className="pointer-events-none absolute -inset-px rounded-xl opacity-0 transition duration-500 group-hover:opacity-100 hidden sm:block"
        style={{
          background: useMotionTemplate`
      radial-gradient(
       400px circle at ${mouseX}px ${mouseY}px,
       rgba(196, 92, 38, 0.04),
       transparent 80%
      )
     `,
        }}
      />

      <motion.p variants={itemVariants} className="tf-kicker mb-3 relative z-10">
        {activeOrg ? `${activeOrg.organizationName} · Workspace Home` : 'Workspace'}
      </motion.p>
      <motion.h1 variants={itemVariants} className="tf-page-title mb-8 relative z-10">
        Good to see you, <span className="italic text-[#c45c26]">{firstName}</span>
      </motion.h1>

      {/* Primary Actions */}
      <motion.div
        variants={itemVariants}
        className="flex flex-wrap items-center gap-2 mb-10 relative z-10"
      >
        <button
          type="button"
          onClick={onGoToProjects}
          className="btn-interactive inline-flex items-center gap-2 px-4 py-2 rounded-[4px] bg-[#c45c26] text-white text-sm font-semibold hover:bg-[#a84d20] shadow-[0_4px_12px_rgba(196,92,38,0.2)] hover:shadow-[0_6px_16px_rgba(196,92,38,0.3)] hover:-translate-y-0.5 active:scale-[0.98] active:translate-y-0"
        >
          View projects
          <ArrowRight className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onGoToMyWork}
          className="btn-interactive inline-flex items-center gap-2 px-4 py-2 rounded-[4px] border border-[#3a342c] text-sm text-[#f3ede4] hover:bg-[#1c1916] hover:-translate-y-0.5 active:scale-[0.98] active:translate-y-0"
        >
          My work
        </button>
      </motion.div>

      {/* Dashboard Content */}
      <motion.div
        variants={itemVariants}
        className="grid grid-cols-1 md:grid-cols-2 gap-10 mb-12 relative z-10"
      >
        {/* Your Work Section */}
        <div className="space-y-4">
          <h2 className="text-sm font-semibold text-[#f3ede4] border-b border-[#2e2924] pb-2">
            Your Work
          </h2>
          {loadingData ? (
            <div className="animate-pulse flex flex-col gap-3">
              <div className="h-10 bg-[#1c1916] rounded-[4px]" />
              <div className="h-10 bg-[#1c1916] rounded-[4px]" />
            </div>
          ) : myWork && myWork.tasks && myWork.tasks.length > 0 ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between p-3 bg-[#161310] border border-[#2e2924] rounded-[4px] card-interactive hover:bg-[#1c1916]">
                <span className="text-sm text-[#f3ede4]">{myWork.tasks.length} active tasks</span>
                <button onClick={onGoToMyWork} className="text-xs text-[#c45c26] hover:underline">
                  View all
                </button>
              </div>
            </div>
          ) : (
            <div className="p-4 border border-[#2e2924] rounded-[4px] text-sm text-[#9c948a] bg-[#161310]">
              You have no assigned tasks.
            </div>
          )}
        </div>

        {/* Projects Section */}
        <div className="space-y-4">
          <h2 className="text-sm font-semibold text-[#f3ede4] border-b border-[#2e2924] pb-2">
            Projects
          </h2>
          {loadingData ? (
            <div className="animate-pulse flex flex-col gap-3">
              <div className="h-10 bg-[#1c1916] rounded-[4px]" />
              <div className="h-10 bg-[#1c1916] rounded-[4px]" />
            </div>
          ) : projects.length > 0 ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between p-3 bg-[#161310] border border-[#2e2924] rounded-[4px] card-interactive hover:bg-[#1c1916]">
                <span className="text-sm text-[#f3ede4]">{projects.length} active projects</span>
                <button onClick={onGoToProjects} className="text-xs text-[#c45c26] hover:underline">
                  View all
                </button>
              </div>
            </div>
          ) : (
            <div className="p-4 border border-[#2e2924] rounded-[4px] text-sm text-[#9c948a] bg-[#161310]">
              No active projects.
            </div>
          )}
        </div>
      </motion.div>

      {/* System Status (Contextual) */}
      <motion.div
        variants={itemVariants}
        className="mt-12 pt-6 border-t border-[#2e2924] flex flex-wrap items-center justify-between gap-3 text-xs text-[#7d756c] relative z-10"
      >
        <span>TaskFlow · Workspace operations</span>
        <div className="flex items-center gap-4">
          {health && (
            <span className="flex items-center gap-1.5">
              {healthError ? (
                <AlertCircle className="w-3 h-3 text-[#c44a4a]" />
              ) : (
                <CheckCircle2 className="w-3 h-3 text-[#3d8b6e]" />
              )}
              {healthError ? 'Offline' : 'Online'}
            </span>
          )}
          <button
            onClick={() => onOpenSettings('members')}
            className="hover:text-[#f3ede4] transition-colors"
          >
            Manage Members
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
};

export const App: React.FC = () => (
  <ErrorBoundary>
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  </ErrorBoundary>
);
