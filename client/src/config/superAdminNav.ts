import {
  Briefcase,
  Building2,
  Flag,
  LayoutDashboard,
  ScrollText,
  Settings,
  Tags,
  UserCog,
  type LucideIcon,
} from "lucide-react";

export interface SuperAdminNavItem {
  key: string;
  to: string;
  label: string;
  icon: LucideIcon;
  /** false → rendered as an "In Progress" placeholder page */
  ready: boolean;
  description: string;
  planned: string[];
  /** Note shown on placeholder pages about what the backend offers */
  backend: string;
}

export const superAdminNav: SuperAdminNavItem[] = [
  {
    key: "overview",
    to: "/super-admin",
    label: "Overview",
    icon: LayoutDashboard,
    ready: true,
    description: "Live platform analytics and items that need attention.",
    planned: [],
    backend: "",
  },
  {
    key: "users",
    to: "/super-admin/users",
    label: "Users & Roles",
    icon: UserCog,
    ready: true,
    description: "Manage accounts, admins, access status and permissions.",
    planned: [],
    backend: "",
  },
  {
    key: "employers",
    to: "/super-admin/employers",
    label: "Employers",
    icon: Building2,
    ready: true,
    description: "Verify, suspend or remove employer organizations.",
    planned: [],
    backend: "",
  },
  {
    key: "jobs",
    to: "/super-admin/jobs",
    label: "Job Moderation",
    icon: Briefcase,
    ready: false,
    description: "Review, publish, reject and close job listings.",
    planned: [
      "Queue of jobs waiting for review",
      "Publish, reject and close actions with a reason",
      "Filter by status, employer and category",
    ],
    backend:
      "Publish / reject / close exist at PATCH /admin/jobs/:id/* and now accept super admins. GET /jobs/status is shadowed by GET /jobs/:id, so jobs can't be listed by status yet.",
  },
  {
    key: "categories",
    to: "/super-admin/categories",
    label: "Categories",
    icon: Tags,
    ready: true,
    description: "Create, edit, deactivate and remove job categories.",
    planned: [],
    backend: "",
  },
  {
    key: "reports",
    to: "/super-admin/reports",
    label: "Reports",
    icon: Flag,
    ready: true,
    description: "Review, resolve and dismiss reports from users.",
    planned: [],
    backend: "",
  },
  {
    key: "audit-logs",
    to: "/super-admin/audit-logs",
    label: "Audit Logs",
    icon: ScrollText,
    ready: true,
    description: "Track every administrative action on the platform.",
    planned: [],
    backend: "",
  },
  {
    key: "settings",
    to: "/super-admin/settings",
    label: "System Settings",
    icon: Settings,
    ready: true,
    description: "Maintenance mode, registrations and feature switches.",
    planned: [],
    backend: "",
  },
];
