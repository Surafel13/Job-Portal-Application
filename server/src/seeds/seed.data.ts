import type { CreateEmployerInput } from "../modules/employer/employer.validation.js";
import type { UserRole, UserStatus } from "../modules/user/user.interface.js";
import type { SeedCredentials } from "./seed.config.js";

export interface SeedCategoryInput {
  name: string;
  slug: string;
  description: string;
  isActive: boolean;
}

export interface SeedSkillInput {
  name: string;
  slug: string;
  description: string;
  isActive: boolean;
}

export interface SeedWorkerProfileInput {
  professionalSummary: string;
  skillSlugs: Array<{
    slug: string;
    level: "beginner" | "intermediate" | "advanced" | "expert";
  }>;
  categorySlugs: string[];
  education: Array<{
    institution: string;
    degree: string;
    fieldOfStudy: string;
    startDate: Date;
    endDate: Date;
    description: string;
  }>;
  experience: Array<{
    company: string;
    jobTitle: string;
    location: string;
    startDate: Date;
    endDate?: Date;
    isCurrent: boolean;
    description: string;
  }>;
  location: string;
  preferredJobTypes: Array<"full-time" | "part-time" | "contract" | "internship" | "freelance">;
  preferredLocations: string[];
  preferredWorkTypes: Array<"onsite" | "remote" | "hybrid">;
  minimumSalary: number;
  maximumSalary: number;
}

export interface SeedUserInput {
  fullName: string;
  email: string;
  password: string;
  phone?: string;
  bio?: string;
  location?: string;
  role: UserRole;
  status: UserStatus;
  workerProfile?: SeedWorkerProfileInput;
  companyProfile?: CreateEmployerInput;
}

export interface SeedJobInput {
  companyName: string;
  categorySlug: string;
  skillSlugs: string[];
  title: string;
  description: string;
  requirements: string[];
  responsibilities: string[];
  location: string;
  employmentType: "full-time" | "part-time" | "contract" | "internship" | "freelance";
  salary: {
    minimum: number;
    maximum: number;
    currency: string;
  };
  experienceLevel: "entry" | "junior" | "mid" | "senior" | "lead";
  educationLevel: "high-school" | "certificate" | "diploma" | "bachelor" | "master" | "phd";
  status: "published";
  deadlineDaysFromNow: number;
}

export const SEED_CATEGORIES: readonly SeedCategoryInput[] = [
  {
    name: "Software & Web Development",
    slug: "software-web-development",
    description: "Full-stack, frontend, backend, and mobile software engineering roles.",
    isActive: true,
  },
  {
    name: "Data & AI Engineering",
    slug: "data-ai-engineering",
    description: "Data engineering, analytics, machine learning, and applied AI roles.",
    isActive: true,
  },
  {
    name: "Product & UI/UX Design",
    slug: "product-ui-ux-design",
    description: "Product design, user research, interaction design, and design systems.",
    isActive: true,
  },
  {
    name: "Cloud & DevOps Engineering",
    slug: "cloud-devops-engineering",
    description: "Cloud architecture, CI/CD automation, site reliability, and security.",
    isActive: true,
  },
  {
    name: "Digital Marketing & Growth",
    slug: "digital-marketing-growth",
    description: "SEO, content strategy, performance marketing, and growth analytics.",
    isActive: true,
  },
];

export const SEED_SKILLS: readonly SeedSkillInput[] = [
  {
    name: "TypeScript",
    slug: "typescript",
    description: "Typed JavaScript for scalable frontend and backend applications.",
    isActive: true,
  },
  {
    name: "React",
    slug: "react",
    description: "Component-based UI development for modern web applications.",
    isActive: true,
  },
  {
    name: "Node.js",
    slug: "nodejs",
    description: "Server-side JavaScript runtime for APIs and real-time services.",
    isActive: true,
  },
  {
    name: "MongoDB",
    slug: "mongodb",
    description: "Document-oriented NoSQL database design, indexing, and aggregation.",
    isActive: true,
  },
  {
    name: "Python",
    slug: "python",
    description: "General-purpose programming for backend services, data, and AI.",
    isActive: true,
  },
  {
    name: "PostgreSQL",
    slug: "postgresql",
    description: "Relational database modeling, SQL optimization, and migrations.",
    isActive: true,
  },
  {
    name: "Docker",
    slug: "docker",
    description: "Containerization for reproducible builds and deployments.",
    isActive: true,
  },
  {
    name: "AWS",
    slug: "aws",
    description: "Cloud infrastructure, serverless compute, storage, and networking.",
    isActive: true,
  },
  {
    name: "Figma",
    slug: "figma",
    description: "Collaborative interface design, prototyping, and design systems.",
    isActive: true,
  },
  {
    name: "SEO & Analytics",
    slug: "seo-analytics",
    description: "Search engine optimization, conversion tracking, and funnel analysis.",
    isActive: true,
  },
];

export const buildSeedUsers = (credentials: SeedCredentials): SeedUserInput[] => [
  {
    fullName: "Abebe Bikila",
    email: "abebe.bikila@jobverse.et",
    password: credentials.userPassword,
    phone: "+251911234567",
    bio: "Full-stack software engineer focused on TypeScript, React, and scalable Node.js APIs.",
    location: "Addis Ababa, Ethiopia",
    role: "worker",
    status: "active",
    workerProfile: {
      professionalSummary:
        "Experienced full-stack developer building reliable web platforms with TypeScript, React, Node.js, and MongoDB.",
      skillSlugs: [
        { slug: "typescript", level: "advanced" },
        { slug: "react", level: "advanced" },
        { slug: "nodejs", level: "advanced" },
        { slug: "mongodb", level: "intermediate" },
      ],
      categorySlugs: ["software-web-development", "cloud-devops-engineering"],
      education: [
        {
          institution: "Addis Ababa University",
          degree: "BSc in Computer Science",
          fieldOfStudy: "Software Engineering",
          startDate: new Date("2017-09-01"),
          endDate: new Date("2021-07-15"),
          description: "Focused on distributed systems, databases, and web engineering.",
        },
      ],
      experience: [
        {
          company: "Selam Digital Labs",
          jobTitle: "Full-Stack Developer",
          location: "Addis Ababa, Ethiopia",
          startDate: new Date("2021-09-01"),
          isCurrent: true,
          description: "Built REST APIs and React dashboards serving thousands of daily users.",
        },
      ],
      location: "Addis Ababa, Ethiopia",
      preferredJobTypes: ["full-time", "contract"],
      preferredLocations: ["Addis Ababa", "Remote"],
      preferredWorkTypes: ["hybrid", "remote"],
      minimumSalary: 35000,
      maximumSalary: 75000,
    },
  },
  {
    fullName: "Sara Tadesse",
    email: "sara.tadesse@jobverse.et",
    password: credentials.userPassword,
    phone: "+251922345678",
    bio: "Product designer and growth specialist crafting accessible digital experiences.",
    location: "Addis Ababa, Ethiopia",
    role: "worker",
    status: "active",
    workerProfile: {
      professionalSummary:
        "UI/UX designer and digital strategist with strong expertise in Figma, design systems, and user-centered product growth.",
      skillSlugs: [
        { slug: "figma", level: "expert" },
        { slug: "react", level: "intermediate" },
        { slug: "seo-analytics", level: "advanced" },
      ],
      categorySlugs: ["product-ui-ux-design", "digital-marketing-growth"],
      education: [
        {
          institution: "Adama Science and Technology University",
          degree: "BSc in Information Systems",
          fieldOfStudy: "Human-Computer Interaction",
          startDate: new Date("2018-09-01"),
          endDate: new Date("2022-07-10"),
          description: "Studied interaction design, usability testing, and digital product strategy.",
        },
      ],
      experience: [
        {
          company: "Zemen Creative Studio",
          jobTitle: "UI/UX Designer",
          location: "Addis Ababa, Ethiopia",
          startDate: new Date("2022-08-01"),
          isCurrent: true,
          description: "Led design systems and conversion-focused web redesigns for SaaS clients.",
        },
      ],
      location: "Addis Ababa, Ethiopia",
      preferredJobTypes: ["full-time", "freelance"],
      preferredLocations: ["Addis Ababa", "Remote"],
      preferredWorkTypes: ["remote", "hybrid"],
      minimumSalary: 30000,
      maximumSalary: 65000,
    },
  },
  {
    fullName: "Dawit Mekonnen",
    email: "hr@ethiotech.et",
    password: credentials.userPassword,
    phone: "+251933456789",
    bio: "Talent acquisition lead at EthioTech Solutions.",
    location: "Addis Ababa, Ethiopia",
    role: "employer",
    status: "active",
    companyProfile: {
      name: "EthioTech Solutions",
      website: "https://ethiotech.example.com",
      industry: "Information Technology & Software",
      size: "51-200",
      headquarters: "Addis Ababa, Ethiopia",
      description:
        "EthioTech Solutions builds enterprise web, fintech, and data platforms for East African businesses.",
    },
  },
  {
    fullName: "Hanna Girma",
    email: "talent@abyssiniacloud.et",
    password: credentials.userPassword,
    phone: "+251944567890",
    bio: "Engineering and people operations manager at Abyssinia Cloud Systems.",
    location: "Addis Ababa, Ethiopia",
    role: "employer",
    status: "active",
    companyProfile: {
      name: "Abyssinia Cloud Systems",
      website: "https://abyssiniacloud.example.com",
      industry: "Cloud Infrastructure & AI",
      size: "11-50",
      headquarters: "Addis Ababa, Ethiopia",
      description:
        "Abyssinia Cloud Systems delivers cloud-native infrastructure, DevOps automation, and AI analytics.",
    },
  },
  {
    fullName: "Platform Administrator",
    email: credentials.adminEmail,
    password: credentials.adminPassword,
    phone: "+251955678901",
    bio: "Platform moderator and operations administrator.",
    location: "Addis Ababa, Ethiopia",
    role: "admin",
    status: "active",
  },
  {
    fullName: "System Super Administrator",
    email: credentials.superAdminEmail,
    password: credentials.superAdminPassword,
    phone: "+251966789012",
    bio: "Root platform governance and security administrator.",
    location: "Addis Ababa, Ethiopia",
    role: "superAdmin",
    status: "active",
  },
];

export const SEED_JOBS: readonly SeedJobInput[] = [
  // Software & Web Development (3 jobs)
  {
    companyName: "EthioTech Solutions",
    categorySlug: "software-web-development",
    skillSlugs: ["typescript", "react", "nodejs", "mongodb"],
    title: "Senior Full-Stack TypeScript Engineer",
    description:
      "Lead the architecture and delivery of core web applications using TypeScript, React, Node.js, and MongoDB for enterprise customers.",
    requirements: [
      "4+ years of production experience with TypeScript and Node.js",
      "Strong proficiency in React and modern state management",
      "Experience designing MongoDB schemas and aggregation pipelines",
    ],
    responsibilities: [
      "Design and implement scalable REST APIs and frontend features",
      "Mentor junior engineers and conduct thorough code reviews",
      "Collaborate with product and design teams on technical architecture",
    ],
    location: "Addis Ababa (Hybrid)",
    employmentType: "full-time",
    salary: { minimum: 55000, maximum: 85000, currency: "ETB" },
    experienceLevel: "senior",
    educationLevel: "bachelor",
    status: "published",
    deadlineDaysFromNow: 45,
  },
  {
    companyName: "Abyssinia Cloud Systems",
    categorySlug: "software-web-development",
    skillSlugs: ["typescript", "react"],
    title: "Frontend React Developer",
    description:
      "Build responsive, accessible, and high-performance user interfaces for our cloud management console using React and TypeScript.",
    requirements: [
      "2+ years of experience building React applications",
      "Solid understanding of TypeScript, CSS, and web accessibility",
      "Familiarity with REST APIs and client-side caching",
    ],
    responsibilities: [
      "Develop reusable UI components and interactive dashboards",
      "Optimize frontend bundle size and runtime performance",
      "Write unit and integration tests for critical user flows",
    ],
    location: "Remote",
    employmentType: "full-time",
    salary: { minimum: 35000, maximum: 55000, currency: "ETB" },
    experienceLevel: "mid",
    educationLevel: "bachelor",
    status: "published",
    deadlineDaysFromNow: 40,
  },
  {
    companyName: "EthioTech Solutions",
    categorySlug: "software-web-development",
    skillSlugs: ["nodejs", "postgresql", "typescript"],
    title: "Backend Node.js API Engineer",
    description:
      "Architect and maintain secure, high-throughput backend services and integrations powering our B2B fintech platform.",
    requirements: [
      "3+ years building backend services with Node.js and TypeScript",
      "Strong relational database skills with PostgreSQL",
      "Understanding of authentication, rate limiting, and API security",
    ],
    responsibilities: [
      "Build modular backend endpoints with comprehensive validation",
      "Optimize database queries and background job processing",
      "Maintain observability, structured logging, and error handling",
    ],
    location: "Addis Ababa",
    employmentType: "full-time",
    salary: { minimum: 45000, maximum: 70000, currency: "ETB" },
    experienceLevel: "mid",
    educationLevel: "bachelor",
    status: "published",
    deadlineDaysFromNow: 50,
  },

  // Data & AI Engineering (3 jobs)
  {
    companyName: "Abyssinia Cloud Systems",
    categorySlug: "data-ai-engineering",
    skillSlugs: ["python", "postgresql", "aws"],
    title: "Data Engineer",
    description:
      "Design and operate reliable ETL pipelines and analytical data warehouses on AWS using Python and PostgreSQL.",
    requirements: [
      "3+ years of experience in data engineering with Python and SQL",
      "Hands-on experience with PostgreSQL performance tuning",
      "Familiarity with AWS storage and orchestration services",
    ],
    responsibilities: [
      "Build automated data ingestion and transformation workflows",
      "Ensure data quality, lineage, and schema governance",
      "Support analytics and machine learning teams with clean datasets",
    ],
    location: "Addis Ababa (Hybrid)",
    employmentType: "full-time",
    salary: { minimum: 48000, maximum: 76000, currency: "ETB" },
    experienceLevel: "mid",
    educationLevel: "bachelor",
    status: "published",
    deadlineDaysFromNow: 35,
  },
  {
    companyName: "Abyssinia Cloud Systems",
    categorySlug: "data-ai-engineering",
    skillSlugs: ["python", "mongodb", "docker"],
    title: "Applied AI & NLP Engineer",
    description:
      "Develop semantic search, recommendation, and LLM-powered assistant workflows for enterprise knowledge bases.",
    requirements: [
      "2+ years of applied machine learning or NLP experience in Python",
      "Experience with embeddings, vector search, and prompt evaluation",
      "Ability to containerize ML services with Docker",
    ],
    responsibilities: [
      "Prototype and productionize LLM and embedding pipelines",
      "Evaluate retrieval accuracy and latency across real datasets",
      "Collaborate with backend engineers to expose AI APIs safely",
    ],
    location: "Remote",
    employmentType: "full-time",
    salary: { minimum: 55000, maximum: 90000, currency: "ETB" },
    experienceLevel: "senior",
    educationLevel: "master",
    status: "published",
    deadlineDaysFromNow: 60,
  },
  {
    companyName: "EthioTech Solutions",
    categorySlug: "data-ai-engineering",
    skillSlugs: ["python", "postgresql"],
    title: "Junior Data Analyst",
    description:
      "Analyze product usage, marketplace liquidity, and employer hiring metrics to guide data-driven business decisions.",
    requirements: [
      "1+ year of experience writing SQL queries in PostgreSQL",
      "Proficiency with Python for data cleaning and visualization",
      "Strong analytical thinking and communication skills",
    ],
    responsibilities: [
      "Create weekly operational and executive KPI reports",
      "Identify funnel drop-offs and user retention trends",
      "Partner with product managers to define experiment metrics",
    ],
    location: "Addis Ababa",
    employmentType: "full-time",
    salary: { minimum: 22000, maximum: 35000, currency: "ETB" },
    experienceLevel: "junior",
    educationLevel: "bachelor",
    status: "published",
    deadlineDaysFromNow: 30,
  },

  // Product & UI/UX Design (3 jobs)
  {
    companyName: "EthioTech Solutions",
    categorySlug: "product-ui-ux-design",
    skillSlugs: ["figma"],
    title: "Senior Product Designer",
    description:
      "Own end-to-end product design from discovery research to high-fidelity Figma prototypes and design system governance.",
    requirements: [
      "4+ years of product design experience for web and mobile apps",
      "Expert-level proficiency in Figma and component libraries",
      "Strong portfolio demonstrating user research and measurable outcomes",
    ],
    responsibilities: [
      "Lead user interviews, journey mapping, and usability testing",
      "Maintain and evolve our multi-product Figma design system",
      "Partner closely with engineers during implementation handoff",
    ],
    location: "Addis Ababa (Hybrid)",
    employmentType: "full-time",
    salary: { minimum: 45000, maximum: 72000, currency: "ETB" },
    experienceLevel: "senior",
    educationLevel: "bachelor",
    status: "published",
    deadlineDaysFromNow: 45,
  },
  {
    companyName: "Abyssinia Cloud Systems",
    categorySlug: "product-ui-ux-design",
    skillSlugs: ["figma", "react"],
    title: "UI/UX Design Engineer",
    description:
      "Bridge design and frontend engineering by translating Figma specifications into accessible React UI primitives.",
    requirements: [
      "2+ years working with Figma and React component libraries",
      "Deep attention to typography, spacing, and micro-interactions",
      "Understanding of WCAG accessibility standards",
    ],
    responsibilities: [
      "Build and document accessible UI components in React",
      "Audit live interfaces for visual consistency and responsiveness",
      "Prototype interactive workflows for customer validation",
    ],
    location: "Remote",
    employmentType: "contract",
    salary: { minimum: 32000, maximum: 50000, currency: "ETB" },
    experienceLevel: "mid",
    educationLevel: "bachelor",
    status: "published",
    deadlineDaysFromNow: 35,
  },
  {
    companyName: "EthioTech Solutions",
    categorySlug: "product-ui-ux-design",
    skillSlugs: ["figma"],
    title: "UI/UX Design Intern",
    description:
      "Join our product design team to assist with wireframing, user testing notes, and marketing asset creation in Figma.",
    requirements: [
      "Foundational knowledge of Figma and UI design principles",
      "Academic or personal portfolio showcasing design projects",
      "Eagerness to learn user research and iterative design",
    ],
    responsibilities: [
      "Assist senior designers with wireframes and UI polish",
      "Organize usability testing recordings and synthesis notes",
      "Support design QA across staging environments",
    ],
    location: "Addis Ababa",
    employmentType: "internship",
    salary: { minimum: 8000, maximum: 14000, currency: "ETB" },
    experienceLevel: "entry",
    educationLevel: "diploma",
    status: "published",
    deadlineDaysFromNow: 25,
  },

  // Cloud & DevOps Engineering (3 jobs)
  {
    companyName: "Abyssinia Cloud Systems",
    categorySlug: "cloud-devops-engineering",
    skillSlugs: ["docker", "aws", "nodejs"],
    title: "Lead DevOps & Platform Engineer",
    description:
      "Architect resilient multi-environment cloud infrastructure, CI/CD pipelines, and observability stacks on AWS.",
    requirements: [
      "5+ years in DevOps, SRE, or cloud infrastructure roles",
      "Deep experience with Docker, container orchestration, and AWS",
      "Strong scripting and automation mindset",
    ],
    responsibilities: [
      "Design zero-downtime deployment pipelines and rollback strategies",
      "Harden network security, secrets management, and backups",
      "Lead incident response and capacity planning",
    ],
    location: "Addis Ababa (Hybrid)",
    employmentType: "full-time",
    salary: { minimum: 65000, maximum: 100000, currency: "ETB" },
    experienceLevel: "lead",
    educationLevel: "bachelor",
    status: "published",
    deadlineDaysFromNow: 55,
  },
  {
    companyName: "EthioTech Solutions",
    categorySlug: "cloud-devops-engineering",
    skillSlugs: ["docker", "aws", "mongodb"],
    title: "Cloud Infrastructure Specialist",
    description:
      "Manage containerized workloads, database backups, and automated monitoring for high-availability web services.",
    requirements: [
      "2+ years managing Dockerized applications in production",
      "Practical experience with AWS EC2, S3, and IAM",
      "Familiarity with MongoDB and Redis operations",
    ],
    responsibilities: [
      "Automate infrastructure provisioning and environment parity",
      "Monitor system health, latency, and resource utilization",
      "Collaborate with developers to troubleshoot production issues",
    ],
    location: "Addis Ababa",
    employmentType: "full-time",
    salary: { minimum: 42000, maximum: 65000, currency: "ETB" },
    experienceLevel: "mid",
    educationLevel: "bachelor",
    status: "published",
    deadlineDaysFromNow: 40,
  },
  {
    companyName: "Abyssinia Cloud Systems",
    categorySlug: "cloud-devops-engineering",
    skillSlugs: ["docker", "python"],
    title: "Site Reliability Engineering Intern",
    description:
      "Learn production operations, containerization, and automated health checks alongside experienced platform engineers.",
    requirements: [
      "Basic familiarity with Linux, Git, and Docker",
      "Introductory scripting experience in Python or Bash",
      "Strong curiosity for distributed systems reliability",
    ],
    responsibilities: [
      "Write automation scripts for routine operational checks",
      "Assist in maintaining staging environments and CI workflows",
      "Document runbooks and post-incident action items",
    ],
    location: "Addis Ababa",
    employmentType: "internship",
    salary: { minimum: 10000, maximum: 16000, currency: "ETB" },
    experienceLevel: "entry",
    educationLevel: "bachelor",
    status: "published",
    deadlineDaysFromNow: 30,
  },

  // Digital Marketing & Growth (3 jobs)
  {
    companyName: "EthioTech Solutions",
    categorySlug: "digital-marketing-growth",
    skillSlugs: ["seo-analytics"],
    title: "SEO & Growth Marketing Specialist",
    description:
      "Drive organic acquisition and employer signups through technical SEO, content optimization, and funnel experimentation.",
    requirements: [
      "3+ years in SEO, search analytics, and digital growth",
      "Hands-on experience with Google Analytics and Search Console",
      "Data-driven approach to A/B testing landing pages",
    ],
    responsibilities: [
      "Conduct keyword research and technical site audits",
      "Optimize landing pages to improve conversion rates",
      "Report monthly organic traffic and acquisition attribution",
    ],
    location: "Remote",
    employmentType: "full-time",
    salary: { minimum: 28000, maximum: 45000, currency: "ETB" },
    experienceLevel: "mid",
    educationLevel: "bachelor",
    status: "published",
    deadlineDaysFromNow: 45,
  },
  {
    companyName: "Abyssinia Cloud Systems",
    categorySlug: "digital-marketing-growth",
    skillSlugs: ["seo-analytics", "figma"],
    title: "Technical Content & Product Marketer",
    description:
      "Craft compelling product messaging, case studies, and developer-focused content for our cloud platform.",
    requirements: [
      "2+ years writing B2B SaaS or technical marketing content",
      "Understanding of SEO best practices and analytics",
      "Ability to collaborate on visual assets in Figma",
    ],
    responsibilities: [
      "Write product launch announcements, guides, and customer stories",
      "Partner with sales and product teams on positioning",
      "Track content engagement and lead generation impact",
    ],
    location: "Remote",
    employmentType: "part-time",
    salary: { minimum: 20000, maximum: 32000, currency: "ETB" },
    experienceLevel: "mid",
    educationLevel: "bachelor",
    status: "published",
    deadlineDaysFromNow: 35,
  },
  {
    companyName: "EthioTech Solutions",
    categorySlug: "digital-marketing-growth",
    skillSlugs: ["seo-analytics"],
    title: "Freelance Campaign Analytics Consultant",
    description:
      "Audit multi-channel marketing attribution, clean tracking events, and build executive growth dashboards.",
    requirements: [
      "3+ years configuring marketing analytics and attribution models",
      "Experience auditing tag managers and conversion events",
      "Clear written communication for stakeholder recommendations",
    ],
    responsibilities: [
      "Audit existing campaign tracking and UTM governance",
      "Build repeatable attribution reports for paid and organic channels",
      "Recommend budget allocation adjustments based on ROI",
    ],
    location: "Remote",
    employmentType: "freelance",
    salary: { minimum: 25000, maximum: 42000, currency: "ETB" },
    experienceLevel: "senior",
    educationLevel: "bachelor",
    status: "published",
    deadlineDaysFromNow: 28,
  },
];
