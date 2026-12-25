// src/config/menuConfig.ts

export interface MenuItem {
  key: string;
  label: string;
  path?: string;
  roles: string[]; // Access control list
  children?: MenuItem[];
}

export const menuConfiguration: MenuItem[] = [
  {
    key: 'player-management',
    label: 'Player Management',
    roles: ['ROLE_ADMIN', 'ROLE_DIRECTOR', 'ROLE_COACH'],
    children: [
      { key: '/players/register', label: 'Register Player', path: '/players/register', roles: ['ROLE_ADMIN'] },
      { key: '/players/view', label: 'View Players', path: '/players/view', roles: ['ROLE_ADMIN', 'ROLE_DIRECTOR', 'ROLE_COACH'] },
      { key: '/players/assessments', label: 'Record Assessment Scores', path: '/players/assessments', roles: ['ROLE_COACH', 'ROLE_ADMIN', 'ROLE_DIRECTOR'] },
      { key: '/players/physical-development', label: 'Physical Development', path: '/players/physical-development', roles: ['ROLE_COACH', 'ROLE_ADMIN', 'ROLE_DIRECTOR'] },
      { key: '/players/cv-builder', label: 'Player CV Builder', path: '/players/cv-builder', roles: ['ROLE_ADMIN'] }
    ]
  },
  {
    key: 'parent-management',
    label: 'Parent Management',
    roles: ['ROLE_ADMIN', 'ROLE_DIRECTOR'],
    children: [
      { key: '/dashboard/parents/register', label: 'Add Guardian', path: '/dashboard/parents/register', roles: ['ROLE_ADMIN'] },
      { key: '/dashboard/parents', label: 'View Guardians', path: '/dashboard/parents', roles: ['ROLE_ADMIN', 'ROLE_DIRECTOR'] },
      { key: '/dashboard/parents/consent-forms', label: 'Consent Forms', path: '/dashboard/parents/consent-forms', roles: ['ROLE_ADMIN', 'ROLE_DIRECTOR'] }
    ]
  },
  {
    key: 'match-management',
    label: 'Match Center',
    roles: ['ROLE_ADMIN', 'ROLE_DIRECTOR', 'ROLE_COACH'],
    children: [
      { key: '/matches/dashboard', label: 'Manage Matches', path: '/matches/dashboard', roles: ['ROLE_ADMIN', 'ROLE_COACH', 'ROLE_DIRECTOR'] },
      { key: '/matches/performance', label: 'Team Performance', path: '/matches/performance', roles: ['ROLE_ADMIN', 'ROLE_DIRECTOR'] },
      { key: '/rankings', label: 'Termly Rankings', path: '/rankings', roles: ['ROLE_ADMIN', 'ROLE_COACH', 'ROLE_DIRECTOR'] }
    ]
  },
  {
    key: 'training-management',
    label: 'Training Center',
    roles: ['ROLE_ADMIN', 'ROLE_COACH', 'ROLE_DIRECTOR'],
    children: [
      { key: '/trainings/dashboard', label: 'Manage Sessions', path: '/trainings/dashboard', roles: ['ROLE_ADMIN', 'ROLE_COACH', 'ROLE_DIRECTOR'] }
    ]
  },
  {
    key: 'finance-management',
    label: 'Finance Management',
    roles: ['ROLE_ADMIN', 'ROLE_DIRECTOR'],
    children: [
      { key: '/finance/ledger', label: 'Accounts Ledger', path: '/finance/ledger', roles: ['ROLE_ADMIN', 'ROLE_DIRECTOR'] },
      { key: 'finance-invoices', label: 'Invoices', path: '/finance/invoices', roles: ['ROLE_ADMIN', 'ROLE_DIRECTOR'] }
    ]
  },
  {
    key: 'information-management',
    label: 'Information Management',
    roles: ['ROLE_ADMIN', 'ROLE_DIRECTOR'],
    children: [
      { key: '/info/news', label: 'News', path: '/info/news', roles: ['ROLE_ADMIN', 'ROLE_DIRECTOR'] },
      { key: '/info/carousel', label: 'Website Carousel', path: '/info/carousel', roles: ['ROLE_ADMIN', 'ROLE_DIRECTOR'] },
      { key: '/info/testimonials', label: 'Parent Testimonials', path: '/info/testimonials', roles: ['ROLE_ADMIN', 'ROLE_DIRECTOR'] }
    ]
  },
  {
    key: 'staff-management',
    label: 'Staff Management',
    roles: ['ROLE_ADMIN'],
    children: [
      { key: '/staff/register', label: 'Register Staff', path: '/staff/register', roles: ['ROLE_ADMIN'] },
      { key: '/staff/view', label: 'Staff Directory', path: '/staff/view', roles: ['ROLE_ADMIN'] }
    ]
  },
  {
    key: 'system-settings',
    label: 'System Configurations',
    roles: ['ROLE_ADMIN', 'ROLE_DIRECTOR'],
    children: [
      { key: '/settings/calendar', label: 'Academic Calendar', path: '/settings/calendar', roles: ['ROLE_ADMIN'] },
      { key: '/settings/centres', label: 'Academy Centres', path: '/settings/centres', roles: ['ROLE_ADMIN', 'ROLE_DIRECTOR'] },
      { key: '/settings/analytics', label: 'Usage Analytics', path: '/settings/analytics', roles: ['ROLE_ADMIN'] },
      { key: '/settings/audit-logs', label: 'Audit Logs', path: '/settings/audit-logs', roles: ['ROLE_ADMIN'] }
    ]
  }
];