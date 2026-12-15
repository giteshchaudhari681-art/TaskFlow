import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { AppRoutes } from '../App';
import { createQueryClient } from '../lib/queryClient';

const mockUseAuth = vi.fn();

vi.mock('../context/AuthContext', () => ({
  AuthProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useAuth: () => mockUseAuth(),
}));

vi.mock('../components/landing/LandingPage', () => ({
  LandingPage: ({ onSignIn, onGetStarted }: { onSignIn: () => void; onGetStarted: () => void }) => (
    <div>
      <h1>Landing Page</h1>
      <button onClick={onSignIn}>Sign in</button>
      <button onClick={onGetStarted}>Get started</button>
    </div>
  ),
}));

vi.mock('../components/auth/LoginPage', () => ({
  LoginPage: ({ onSwitchToRegister }: { onSwitchToRegister: () => void }) => (
    <div>
      <h1>Login Page</h1>
      <button onClick={onSwitchToRegister}>Create workspace</button>
    </div>
  ),
}));

vi.mock('../components/auth/RegisterPage', () => ({
  RegisterPage: ({ onSwitchToLogin }: { onSwitchToLogin: () => void }) => (
    <div>
      <h1>Register Page</h1>
      <button onClick={onSwitchToLogin}>Sign in to existing account</button>
    </div>
  ),
}));

vi.mock('../components/projects/ProjectsList', () => ({
  ProjectsList: ({ onSelectProject }: { onSelectProject: (id: string) => void }) => (
    <div>
      <h1>Projects List</h1>
      <button onClick={() => onSelectProject('proj-uuid-123')}>Open Alpha Project</button>
    </div>
  ),
}));

vi.mock('../components/projects/ProjectDetailShell', () => ({
  ProjectDetailShell: ({
    projectId,
    initialTaskId,
    onBack,
  }: {
    projectId: string;
    initialTaskId?: string | null;
    onBack: () => void;
  }) => (
    <div>
      <h1>Project Detail: {projectId}</h1>
      {initialTaskId && <p data-testid="deep-link-task">Task: {initialTaskId}</p>}
      <button onClick={onBack}>Back to Projects</button>
    </div>
  ),
}));

vi.mock('../components/work/MyWorkView', () => ({
  MyWorkView: ({ onOpenTask }: { onOpenTask: (projectId: string, taskId: string) => void }) => (
    <div>
      <h1>My Work View</h1>
      <button onClick={() => onOpenTask('proj-uuid-123', 'task-uuid-456')}>Open My Task</button>
    </div>
  ),
}));

vi.mock('../components/settings/SettingsLayout', () => ({
  SettingsLayout: ({ initialTab }: { initialTab?: string }) => (
    <div>
      <h1>Settings: {initialTab}</h1>
    </div>
  ),
}));

vi.mock('../components/notifications/NotificationCenter', () => ({
  NotificationCenter: () => <div>Notifications</div>,
}));

vi.mock('../components/navigation/ProjectSwitcher', () => ({
  ProjectSwitcher: ({ selectedProjectId }: { selectedProjectId: string | null }) => (
    <div data-testid="project-switcher">{selectedProjectId || 'none'}</div>
  ),
}));

vi.mock('../components/search/GlobalSearchModal', () => ({
  GlobalSearchModal: () => null,
}));

const LocationDisplay: React.FC = () => {
  const location = useLocation();
  return <div data-testid="location-display">{location.pathname}</div>;
};

const renderWithRouter = (initialEntries: string[]) => {
  const testQueryClient = createQueryClient({
    queries: {
      retry: false,
    },
  });
  return render(
    <QueryClientProvider client={testQueryClient}>
      <MemoryRouter initialEntries={initialEntries}>
        <LocationDisplay />
        <AppRoutes skipLoader />
      </MemoryRouter>
    </QueryClientProvider>
  );
};

describe('React Router Integration', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ success: true, data: { status: 'healthy' } }),
      })
    );
  });

  describe('Public & Auth Routes', () => {
    beforeEach(() => {
      mockUseAuth.mockReturnValue({
        user: null,
        activeOrg: null,
        organizations: [],
        setActiveOrg: vi.fn(),
        isAuthenticated: false,
        isLoading: false,
        logout: vi.fn(),
      });
    });

    it('renders LandingPage at / and navigates to /login and /register', () => {
      renderWithRouter(['/']);
      expect(screen.getByText('Landing Page')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
      expect(screen.getByText('Login Page')).toBeInTheDocument();
      expect(screen.getByTestId('location-display')).toHaveTextContent('/login');

      fireEvent.click(screen.getByRole('button', { name: 'Create workspace' }));
      expect(screen.getByText('Register Page')).toBeInTheDocument();
      expect(screen.getByTestId('location-display')).toHaveTextContent('/register');
    });

    it('renders NotFoundPage on unknown routes', () => {
      renderWithRouter(['/non-existent-route']);
      expect(screen.getByText('Page not found')).toBeInTheDocument();
    });
  });

  describe('Protected Routes & Auth Initialization', () => {
    it('does not redirect while auth is initializing (isLoading: true)', () => {
      mockUseAuth.mockReturnValue({
        user: null,
        activeOrg: null,
        organizations: [],
        setActiveOrg: vi.fn(),
        isAuthenticated: false,
        isLoading: true,
        logout: vi.fn(),
      });

      renderWithRouter(['/projects/proj-123']);
      expect(screen.getByTestId('auth-loading')).toBeInTheDocument();
      expect(screen.queryByText('Login Page')).not.toBeInTheDocument();
      expect(screen.getByTestId('location-display')).toHaveTextContent('/projects/proj-123');
    });

    it('redirects unauthenticated user from protected route to /login', () => {
      mockUseAuth.mockReturnValue({
        user: null,
        activeOrg: null,
        organizations: [],
        setActiveOrg: vi.fn(),
        isAuthenticated: false,
        isLoading: false,
        logout: vi.fn(),
      });

      renderWithRouter(['/projects/proj-123']);
      expect(screen.getByText('Login Page')).toBeInTheDocument();
      expect(screen.getByTestId('location-display')).toHaveTextContent('/login');
    });

    it('redirects authenticated user away from /login to /dashboard', () => {
      mockUseAuth.mockReturnValue({
        user: { id: 'u1', name: 'Alex Chen', email: 'alex@taskflow.dev' },
        activeOrg: { organizationId: 'org-1', organizationName: 'TaskFlow HQ', role: 'OWNER' },
        organizations: [
          { organizationId: 'org-1', organizationName: 'TaskFlow HQ', role: 'OWNER' },
        ],
        setActiveOrg: vi.fn(),
        isAuthenticated: true,
        isLoading: false,
        logout: vi.fn(),
      });

      renderWithRouter(['/login']);
      expect(screen.getByTestId('location-display')).toHaveTextContent('/dashboard');
    });
  });

  describe('Authenticated Navigation, Deep Linking & Logout', () => {
    const logoutMock = vi.fn().mockResolvedValue(undefined);

    beforeEach(() => {
      logoutMock.mockClear();
      mockUseAuth.mockReturnValue({
        user: { id: 'u1', name: 'Alex Chen', email: 'alex@taskflow.dev' },
        activeOrg: { organizationId: 'org-1', organizationName: 'TaskFlow HQ', role: 'OWNER' },
        organizations: [
          { organizationId: 'org-1', organizationName: 'TaskFlow HQ', role: 'OWNER' },
        ],
        setActiveOrg: vi.fn(),
        isAuthenticated: true,
        isLoading: false,
        logout: logoutMock,
      });
    });

    it('supports sidebar navigation and project/task deep links', () => {
      renderWithRouter(['/dashboard']);
      expect(screen.getByTestId('location-display')).toHaveTextContent('/dashboard');

      fireEvent.click(screen.getByRole('link', { name: 'Projects' }));
      expect(screen.getByText('Projects List')).toBeInTheDocument();
      expect(screen.getByTestId('location-display')).toHaveTextContent('/projects');

      fireEvent.click(screen.getByRole('button', { name: 'Open Alpha Project' }));
      expect(screen.getByText('Project Detail: proj-uuid-123')).toBeInTheDocument();
      expect(screen.getByTestId('location-display')).toHaveTextContent('/projects/proj-uuid-123');
      expect(screen.getByTestId('project-switcher')).toHaveTextContent('proj-uuid-123');
    });

    it('renders deep-linked task route /projects/:projectId/tasks/:taskId', () => {
      renderWithRouter(['/projects/proj-uuid-123/tasks/task-uuid-456']);
      expect(screen.getByText('Project Detail: proj-uuid-123')).toBeInTheDocument();
      expect(screen.getByTestId('deep-link-task')).toHaveTextContent('Task: task-uuid-456');
    });

    it('renders NotFoundPage for invalid settings tab', () => {
      renderWithRouter(['/settings/invalid-tab']);
      expect(screen.getByText('Page not found')).toBeInTheDocument();
    });

    it('calls logout and navigates to /login on Sign Out', async () => {
      renderWithRouter(['/dashboard']);
      fireEvent.click(screen.getByRole('button', { name: 'Sign Out' }));
      await waitFor(() => {
        expect(logoutMock).toHaveBeenCalledTimes(1);
        expect(screen.getByTestId('location-display')).toHaveTextContent('/login');
      });
    });
  });
});
