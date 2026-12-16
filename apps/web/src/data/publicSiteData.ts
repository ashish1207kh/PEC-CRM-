export interface PublicDeptInfo {
  code: string;
  name: string;
  level: 'UG' | 'PG' | 'FOUNDATION';
  description: string;
}

export const PEC_PUBLIC = {
  name: 'Prathyusha Engineering College',
  badge: 'An Autonomous Institution • Estd. 2001',
  affiliation: 'Affiliated to Anna University, Chennai • Approved by AICTE, New Delhi • NBA Accredited Programmes',
  tneaCode: '1110',
  address: 'Poonamallee-Tiruvallur Road, Aranvayal Kuppam Village, Aranvayal Post, Tiruvallur 602025, Tamil Nadu',
  phone: '044 2762 0331',
  email: 'info@prathyusha.edu.in',
  website: 'https://prathyusha.edu.in/',
};

export const PEC_DEPARTMENTS: PublicDeptInfo[] = [
  { code: 'CSE', name: 'Computer Science and Engineering', level: 'UG', description: 'Systems engineering, algorithms, operating systems, distributed computing, and full-stack software architecture.' },
  { code: 'AIDS', name: 'Artificial Intelligence and Data Science', level: 'UG', description: 'Statistical learning, neural architectures, data engineering, and applied machine intelligence.' },
  { code: 'AIML', name: 'CSE (Artificial Intelligence & Machine Learning)', level: 'UG', description: 'Core computer science foundation specialized in deep learning, computer vision, and NLP.' },
  { code: 'CSBS', name: 'Computer Science and Business Systems', level: 'UG', description: 'Enterprise software systems blended with analytics, operations research, and business fundamentals.' },
  { code: 'CSCS', name: 'CSE (Cyber Security)', level: 'UG', description: 'Cryptography, network defense, application security, digital forensics, and secure engineering.' },
  { code: 'ECE', name: 'Electronics and Communication Engineering', level: 'UG', description: 'VLSI design, embedded systems, signal processing, RF communications, and IoT hardware.' },
  { code: 'EEE', name: 'Electrical and Electronics Engineering', level: 'UG', description: 'Power systems, power electronics, electric drives, industrial automation, and smart grids.' },
  { code: 'IT', name: 'Information Technology', level: 'UG', description: 'Enterprise computing, web & cloud architectures, database engineering, and network systems.' },
  { code: 'MECH', name: 'Mechanical Engineering', level: 'UG', description: 'CAD/CAM, robotics & mechatronics, thermal systems, and modern manufacturing technologies.' },
  { code: 'BT', name: 'Bio Technology', level: 'UG', description: 'Bioprocess engineering, molecular biology, bioinformatics, and pharmaceutical technology.' },
  { code: 'SH', name: 'Sciences & Humanities', level: 'FOUNDATION', description: 'Mathematics, Applied Physics, Engineering Chemistry, and Professional Communication foundation for first-year students.' },
  { code: 'MBA', name: 'Master of Business Administration (MBA)', level: 'PG', description: 'Postgraduate management programme covering finance, analytics, operations, HR, and marketing.' },
  { code: 'MTECH-BT', name: 'M.Tech. Biotechnology', level: 'PG', description: 'Advanced postgraduate research and specialized laboratory training in modern biotechnology.' },
];

export const CENTRES_OF_EXCELLENCE = [
  { name: 'AICTE IDEA Lab', area: 'Interdisciplinary Innovation & Prototyping' },
  { name: 'AR / VR Lab', area: 'Immersive Visualization & Simulation' },
  { name: 'Dassault Systemes Robotics Lab', area: '3D Design, PLM & Industrial Automation' },
  { name: 'VLSI Centres of Excellence', area: 'Semiconductor Design & Verification' },
  { name: 'Bioinformatics Laboratory with AI Facility', area: 'Computational Genomics & Applied AI' },
  { name: 'Drone Academy & ITIS Academy', area: 'Autonomous Systems & IT Infrastructure' },
];

export const STATUTORY_COMMITTEES = [
  'Governing Council',
  'Academic Council',
  'Board of Studies',
  'Board of Advisors',
  'NBA Accreditation Committee',
  'Discipline & Welfare Committee',
  'Women Empowerment Committee',
  'Equal Opportunity Committee',
  'Internal Complaints Committee (ICC)',
  'SC / ST Cell',
  'Anti-Ragging Committee',
];

export const R2024_HIGHLIGHTS = [
  { label: 'Minimum Attendance Required', value: '75% Overall per Course (No On-Duty Waiver; 25% covers co-curricular events)' },
  { label: 'Condonation Range', value: '65% – 74% (10% relaxation only for genuine medical/sports/NCC/NSS with DCC & HoI prior approval)' },
  { label: 'Theory Assessment Weightage', value: '40% CAM (UT1, IT1, UT2, IT2, Assignments) + 60% End-Semester Exam (ESE)' },
  { label: 'Integrated / Practical Split', value: 'Integrated: 50% CAM + 50% ESE • Practical / Project: 60% CAM + 40% ESE' },
  { label: 'Passing Requirement (UG R2024)', value: 'Minimum 45% in ESE AND Minimum 50% Overall Total (CAM valid for 3 attempts)' },
  { label: 'Grading Scale', value: 'Box-Cox relative grading for cohorts > 30; fixed scale (O: 91–100 to U: <50) for <= 30' },
];

export const ANNOUNCEMENTS_LIST = [
  {
    id: 'ANN-01',
    date: 'Academic Year 2026–27',
    tag: 'Admissions',
    title: 'B.E. / B.Tech. & MBA Admissions Open — TNEA Counselling Code 1110',
    summary: 'Applications and counselling guidance are open for UG and PG programmes through TNEA Code 1110, TANCET / CEETA-PG, and Shri Sivaramayya Merit Scholarships.',
    href: '/admissions',
  },
  {
    id: 'ANN-02',
    date: 'UG R2024 V2.0',
    tag: 'Academics',
    title: 'Autonomous Regulation 2024 (R2024 V2.0) Eligibility & Grading Guidelines',
    summary: 'Students and faculty should review Clause 10 (75% attendance requirement without OD), Clause 14 (40/60 assessment splits), and Clause 15 passing thresholds.',
    href: '/regulations',
  },
  {
    id: 'ANN-03',
    date: 'Campus ERP',
    tag: 'CampusOne',
    title: 'CampusOne Unified Student, Parent & Faculty ERP Access Notice',
    summary: 'Students, parents, faculty, and department officers can sign in securely using CampusOne ERP at /login for attendance, published results, fees, and tickets.',
    href: '/login',
  },
];

export const EVENTS_LIST = [
  {
    title: 'AICTE IDEA Lab Prototyping & Innovation Showcase',
    category: 'Research & Innovation',
    date: 'Schedule Confirmed per Academic Calendar',
    details: 'Inter-departmental hardware and software prototyping demonstrations at campus Centres of Excellence.',
  },
  {
    title: 'First-Year Induction & Autonomous R2024 Orientation',
    category: 'Academic Induction',
    date: 'Before Odd Semester Commencement',
    details: 'Mandatory orientation covering R2024 attendance rules, campus laboratories, library, and Anti-Ragging Cell guidelines.',
  },
  {
    title: 'Placement Readiness & Technical Assessment Series',
    category: 'Training & Placement',
    date: 'Semester VI – VII',
    details: 'Aptitude, coding practice, domain workshops, and campus recruitment coordination.',
  },
];
