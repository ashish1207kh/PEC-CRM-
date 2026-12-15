import { EnquiryRecord, FacultyRecord, FeeInvoiceRecord, StudentRecord, SubjectRecord, TimetableSlot } from './types';

export const COLLEGE_SETTINGS = {
  name: 'Prathyusha Engineering College',
  subtitle: 'An Autonomous Institution, Estd. 2001',
  affiliation: 'Approved by AICTE, affiliated to Anna University, NBA accredited programmes',
  logoPath: '/pec-logo.png',
  monogram: 'PEC',
  address: 'Poonamallee-Tiruvallur Road, Aranvayal Kuppam Village, Aranvayal Post, Tiruvallur 602025',
  phone: '044 2762 0331',
  email: 'info@prathyusha.edu.in',
  regulation: 'Anna University Regulation 2021 (example, to be confirmed)',
  academicYear: '2026-27',
  semesters: [1, 2, 3, 4, 5, 6, 7, 8],
  departments: [
    'AI and Data Science',
    'AI and Machine Learning',
    'Computer Science and Engineering',
    'Computer Science and Business Systems',
    'Electronics and Communication',
    'Electrical and Electronics',
    'Mechanical',
    'Information Technology',
    'Bio Technology',
    'CyberSecurity',
    'Sciences and Humanities',
    'MBA (PG)',
    'M.Tech Biotechnology (PG)',
  ],
  rules: {
    attendanceMinPct: '75% (Example, to be confirmed)',
    condonationRange: '65% - 74% (Example, to be confirmed)',
    gradingScale: 'Anna Univ R2021 10-point O to U (Example, to be confirmed)',
    promotionRule: 'Configurable credit/arrear threshold (Example, to be confirmed)',
    lateFeeRule: 'Configurable per due date (Example, to be confirmed)',
  },
};

const FIRST_NAMES = [
  'Aarav Krishnan', 'Divya Ramesh', 'Karthik Subramanian', 'Sneha Murugan', 'Vikramaditya R',
  'Ananya Balasubramanian', 'Pranav Venkat', 'Meera Natarajan', 'Harishankar S', 'Keerthana V',
  'Abhishek Sundar', 'Nandini Moorthy', 'Surya Prakash', 'Lakshmi Narayanan', 'Gayathri K',
  'Rohan Deshmukh', 'Shruthi Raman', 'Adithya Srinivasan', 'Deepika Selvam', 'Nikhil Raj',
  'Varsha Arvind', 'Siddharth Iyer', 'Pavithra Chandran', 'Yashwanth Kumar', 'Harini Mohan',
  'Sanjay Raghavan', 'Aishwarya Mani', 'Gokulnath P', 'Kavya Shankar', 'Praveen Rajendran',
  'Swetha Gopal', 'Tharun Balaji', 'Monisha Devi', 'Dinesh Karthik', 'Janani Vasudevan',
  'Vigneshwaran T', 'Priyanka Anand', 'Kishore Babu', 'Roshni Venkatesh', 'Arjun Prakash',
  'Nivedita S', 'Madhan Kumar', 'Sadhana R', 'Bala Murugan', 'Keerthi Suresh',
  'Rahul Dravidian', 'Akshaya V', 'Saravanan K', 'Divyadharshini M', 'Naveen Kumar',
  'Bhavani S', 'Lokeshwari N', 'Kavin Raj', 'Anitha Priya', 'Mithun Chakravarthy',
  'Sangeetha P', 'Vishnu Vardhan', 'Pooja S', 'Sathish Kumar', 'Nithya Sri',
];

// 60 consistent students (first 40 core + 20 extra for <1-min 60-student roll call demo)
export const STUDENTS_DATA: StudentRecord[] = FIRST_NAMES.map((name, idx) => {
  const depts = ['CSE', 'AI and Data Science', 'ECE'];
  const dept = idx < 40 ? depts[idx % 3] : 'CSE';
  return {
    id: `stu-${idx + 1}`,
    registerNumber: `111423104${String(idx + 1).padStart(3, '0')}`,
    name,
    department: dept,
    semester: 4,
    section: idx < 40 ? `${dept === 'CSE' ? 'CSE-A' : dept === 'ECE' ? 'ECE-A' : 'AIDS-A'}` : 'CSE-A',
    email: `${name.split(' ')[0].toLowerCase()}${idx + 1}@pec.edu.example`,
    parentName: `Parent of ${name.split(' ')[0]}`,
    parentId: `par-${idx + 1}`,
    attendancePct: (idx + 1) % 8 === 0 ? 68 : (idx + 1) % 5 === 0 ? 74 : 88,
    cgpa: Number((7.4 + ((idx * 17) % 24) / 10).toFixed(2)),
    arrears: idx % 9 === 0 ? 1 : 0,
    feeDueInr: idx % 3 === 0 ? 3500 : 0,
    cia1: 66 + (idx % 31),
    cia2: 70 + ((idx * 3) % 28),
  };
});

export const FACULTY_DATA: FacultyRecord[] = [
  { id: 'fac-1', empCode: 'PEC-F01', name: 'Dr. Meenakshi S', department: 'CSE', designation: 'Professor & HOD', workloadHours: 14, subjects: ['CS3451'], hasDualRole: true },
  { id: 'fac-2', empCode: 'PEC-F02', name: 'Prof. Arvind Kumar', department: 'CSE', designation: 'Assistant Professor', workloadHours: 18, subjects: ['CS3451', 'CS3491'] },
  { id: 'fac-3', empCode: 'PEC-F03', name: 'Dr. Revathi K', department: 'CSE', designation: 'Associate Professor', workloadHours: 16, subjects: ['CS3401'] },
  { id: 'fac-4', empCode: 'PEC-F04', name: 'Prof. Senthil Nathan', department: 'CSE', designation: 'Assistant Professor', workloadHours: 18, subjects: ['CS3492'] },
  { id: 'fac-5', empCode: 'PEC-F05', name: 'Dr. Padma Priya', department: 'AI and Data Science', designation: 'Professor & HOD', workloadHours: 12, subjects: ['AD3491'], hasDualRole: true },
  { id: 'fac-6', empCode: 'PEC-F06', name: 'Prof. Karthikeyan V', department: 'AI and Data Science', designation: 'Assistant Professor', workloadHours: 16, subjects: ['AD3491'] },
  { id: 'fac-7', empCode: 'PEC-F07', name: 'Dr. Muruganandam R', department: 'ECE', designation: 'Professor & HOD', workloadHours: 14, subjects: ['EC3401'], hasDualRole: true },
  { id: 'fac-8', empCode: 'PEC-F08', name: 'Prof. Vidya Lakshmi', department: 'ECE', designation: 'Associate Professor', workloadHours: 16, subjects: ['EC3401'] },
  { id: 'fac-9', empCode: 'PEC-F09', name: 'Prof. Rajeshwari M', department: 'Science and Humanities', designation: 'Assistant Professor', workloadHours: 20, subjects: ['MA3354'] },
  { id: 'fac-10', empCode: 'PEC-F10', name: 'Prof. Saravanan B', department: 'CSE', designation: 'Assistant Professor', workloadHours: 16, subjects: ['CS3451'] },
  { id: 'fac-11', empCode: 'PEC-F11', name: 'Prof. Deepa Rani', department: 'AI and Data Science', designation: 'Assistant Professor', workloadHours: 16, subjects: ['AD3491'] },
  { id: 'fac-12', empCode: 'PEC-F12', name: 'Prof. Mohanraj T', department: 'ECE', designation: 'Assistant Professor', workloadHours: 18, subjects: ['EC3401'] },
];

export const SUBJECTS_DATA: SubjectRecord[] = [
  { id: 'sub-1', code: 'CS3451', title: 'Introduction to Operating Systems', department: 'CSE', semester: 4, credits: 4, facultyId: 'fac-2' },
  { id: 'sub-2', code: 'CS3491', title: 'Artificial Intelligence & ML', department: 'CSE', semester: 4, credits: 4, facultyId: 'fac-2' },
  { id: 'sub-3', code: 'CS3401', title: 'Algorithms', department: 'CSE', semester: 4, credits: 4, facultyId: 'fac-3' },
  { id: 'sub-4', code: 'CS3492', title: 'Database Management Systems', department: 'CSE', semester: 4, credits: 3, facultyId: 'fac-4' },
  { id: 'sub-5', code: 'AD3491', title: 'Fundamentals of Data Science', department: 'AI and Data Science', semester: 4, credits: 3, facultyId: 'fac-6' },
  { id: 'sub-6', code: 'EC3401', title: 'Networks and Security', department: 'ECE', semester: 4, credits: 3, facultyId: 'fac-8' },
];

export const ENQUIRIES_DATA: EnquiryRecord[] = [
  { id: 'enq-1', applicantName: 'Roshni Venkatesh', phone: '98400 11221', email: 'roshni@example.com', department: 'CSE', source: 'TNEA Counselling', stage: 'New', counsellor: 'Priya Nair', followUpDate: '14 Dec 2026', followUpStatus: 'Today', notes: ['Interested in CSE Cyber Security / CSE'] },
  { id: 'enq-2', applicantName: 'Arjun Prakash', phone: '98400 11222', email: 'arjun@example.com', department: 'AI and Data Science', source: 'Walk-in', stage: 'Contacted', counsellor: 'Priya Nair', followUpDate: '12 Dec 2026', followUpStatus: 'Overdue', notes: ['Called parent; requested fee structure'] },
  { id: 'enq-3', applicantName: 'Nivedita S', phone: '98400 11223', email: 'nivedita@example.com', department: 'ECE', source: 'School Outreach', stage: 'Visit', counsellor: 'K. Ramesh', followUpDate: '16 Dec 2026', followUpStatus: 'Upcoming', notes: ['Campus lab tour scheduled'] },
  { id: 'enq-4', applicantName: 'Sanjay Narayanan', phone: '98400 11224', email: 'sanjay@example.com', department: 'CSE', source: 'Referral', stage: 'Applied', counsellor: 'Priya Nair', followUpDate: '14 Dec 2026', followUpStatus: 'Today', notes: ['Documents verified'] },
  { id: 'enq-5', applicantName: 'Pavithra K', phone: '98400 11225', email: 'pavithra@example.com', department: 'CSE', source: 'TNEA Counselling', stage: 'Admitted', counsellor: 'K. Ramesh', followUpDate: '10 Dec 2026', followUpStatus: 'Upcoming', notes: ['Converted to student 111423104023'] },
  { id: 'enq-6', applicantName: 'Bala Subramanian', phone: '98400 11226', email: 'bala@example.com', department: 'Mechanical', source: 'Walk-in', stage: 'Lost', counsellor: 'K. Ramesh', followUpDate: '09 Dec 2026', followUpStatus: 'Upcoming', lostReason: 'Joined another city college', notes: ['Closed cleanly'] },
];

export const INITIAL_TIMETABLE: TimetableSlot[] = [
  { id: 'tt-1', day: 'Mon', period: 1, subjectCode: 'CS3451', facultyId: 'fac-2', room: 'LH-201', section: 'CSE-A' },
  { id: 'tt-2', day: 'Mon', period: 2, subjectCode: 'CS3401', facultyId: 'fac-3', room: 'LH-201', section: 'CSE-A' },
  { id: 'tt-3', day: 'Tue', period: 1, subjectCode: 'CS3492', facultyId: 'fac-4', room: 'LH-202', section: 'CSE-A' },
  { id: 'tt-4', day: 'Wed', period: 2, subjectCode: 'CS3491', facultyId: 'fac-2', room: 'Lab-1', section: 'CSE-A' },
  { id: 'tt-5', day: 'Thu', period: 1, subjectCode: 'EC3401', facultyId: 'fac-8', room: 'LH-301', section: 'ECE-A' },
  { id: 'tt-6', day: 'Fri', period: 3, subjectCode: 'AD3491', facultyId: 'fac-6', room: 'LH-104', section: 'AIDS-A' },
];

export const INVOICES_DATA: FeeInvoiceRecord[] = [
  { id: 'inv-1', studentId: 'stu-1', studentName: 'Aarav Krishnan', registerNumber: '111423104001', head: 'Semester IV Tuition Fee (Example)', amountInr: 45000, status: 'Paid', receiptNo: 'PEC-2026-0041', paidDate: '04 Dec 2026', mode: 'DD' },
  { id: 'inv-2', studentId: 'stu-1', studentName: 'Aarav Krishnan', registerNumber: '111423104001', head: 'Exam & Lab Fee (Example)', amountInr: 3500, status: 'Pending' },
  { id: 'inv-3', studentId: 'stu-2', studentName: 'Divya Ramesh', registerNumber: '111423104002', head: 'Semester IV Tuition Fee (Example)', amountInr: 45000, status: 'Paid', receiptNo: 'PEC-2026-0042', paidDate: '05 Dec 2026', mode: 'Cash' },
  { id: 'inv-4', studentId: 'stu-4', studentName: 'Sneha Murugan', registerNumber: '111423104004', head: 'Exam & Lab Fee (Example)', amountInr: 3500, status: 'Pending' },
];

/* Typed Repository Interfaces (Stage B swaps implementation for live NestJS API) */
export const StudentRepo = {
  list: (dept?: string) => (dept ? STUDENTS_DATA.filter((s) => s.department === dept) : STUDENTS_DATA),
  getById: (id: string) => STUDENTS_DATA.find((s) => s.id === id) ?? STUDENTS_DATA[0],
  getByParent: () => [STUDENTS_DATA[0], STUDENTS_DATA[1]],
};

export const FacultyRepo = {
  list: (dept?: string) => (dept ? FACULTY_DATA.filter((f) => f.department === dept) : FACULTY_DATA),
};

export const CollegeRepo = {
  settings: COLLEGE_SETTINGS,
  subjects: SUBJECTS_DATA,
};

export const AdmissionsRepo = {
  list: () => ENQUIRIES_DATA,
};

export const TimetableRepo = {
  list: () => INITIAL_TIMETABLE,
};

export const FeesRepo = {
  list: () => INVOICES_DATA,
};
