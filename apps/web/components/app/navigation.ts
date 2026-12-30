import {
  ArrowLeftRight,
  ChartNoAxesColumn,
  FileText,
  Gauge,
  GitBranch,
  MessageCircleQuestion,
  Milestone,
  Newspaper,
  Settings,
  Upload,
} from 'lucide-react';

export const PAGES = [
  { href: '/dashboard', name: 'Overview', icon: Gauge },
  { href: '/ask', name: 'Ask', icon: MessageCircleQuestion },
  { href: '/transactions', name: 'Transactions', icon: ArrowLeftRight },
  { href: '/cash-flow', name: 'Cash flow', icon: ChartNoAxesColumn },
  { href: '/pl', name: 'Profit and loss', icon: FileText },
  { href: '/scenarios', name: 'Scenarios', icon: GitBranch },
  { href: '/decisions', name: 'Decisions', icon: Milestone },
  { href: '/brief', name: 'Weekly brief', icon: Newspaper },
  { href: '/import', name: 'Import', icon: Upload },
  { href: '/settings', name: 'Settings', icon: Settings },
] as const;
